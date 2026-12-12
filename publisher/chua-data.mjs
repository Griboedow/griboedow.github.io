import { execFile } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { promisify } from 'node:util';
import { prefetchSourceFiles } from './sources.mjs';

const execute = promisify(execFile);
const paths = ['forecast.csv', 'cards.json', 'orbits.json', 'accuracy.json'].map(name => 'results/chua-layer-forecast/' + name);

// Keep the decimal text for narrow windows. The CSV also contains quoted knot
// names with commas. Python's standard library handles both during the build.
const prepareCards = String.raw`
import csv, io, json, sys
from decimal import Decimal, ROUND_CEILING, getcontext

getcontext().prec = 80
getcontext().rounding = ROUND_CEILING

def interval(text):
    center, _, radius = text.strip("[]").partition("+/-")
    center = center.strip() or "0"
    radius = Decimal(radius.strip() or "0")
    if not Decimal(center).is_finite() or not radius.is_finite() or radius < 0:
        raise ValueError(f"Invalid interval {text}")
    return center, radius

def mid(text):
    return interval(text)[0]

def index(rows):
    result = {}
    for row in rows:
        key = row["id"]
        if key.startswith("test_"):
            continue
        if key in result:
            raise ValueError(f"Duplicate Chua layer {key}")
        result[key] = row
    return result

forecast, cards, samples, accurate = json.load(sys.stdin)
rows = index(csv.DictReader(io.StringIO(forecast)))
cards = index(cards)
accurate = index(accurate)
orbits = samples["orbits"]
if len(cards) != 34 or cards.keys() != rows.keys() or cards.keys() != orbits.keys() or cards.keys() != accurate.keys():
    raise ValueError("Chua cards, forecasts and orbits must cover the same 34 layers")
if samples["scale"] != 10000:
    raise ValueError("Unexpected Chua orbit scale")

# The historical atlas displays the inverted member of these four pairs.
inverted = {"A02", "A04", "E02", "E06"}
result = []
for key, card in cards.items():
    row = rows[key]
    sign = -1 if key in inverted else 1
    member, = [m for m in card["members"] if m["sign"] == sign]
    mean = float(mid(member["mean"][0]))
    xmin, xmax = map(lambda value: float(mid(value)), member["x_range"])
    peaks, returns = int(row["peaks"]), int(row["returns"])
    symmetric = int(card["symmetric"])
    if (card["beta"] != row["marker"] or card["period"] != row["period"]
            or peaks != card["peaks"] or peaks != int(row["shift_peaks"])
            or returns != card["section_returns"] or returns != int(row["shift_returns"])
            or int(row["inv"]) != 1 - 2 * symmetric or not xmin < mean < xmax
            or not member["knot"] or int(row["steps"]) < 1):
        raise ValueError(f"Inconsistent Chua data for {key}")
    points = orbits[key]
    if (len(points) < 360 or any(len(p) != 3 or any(type(v) is not int for v in p) for p in points)
            or not points[-1][0] < points[0][0] == 0 < points[1][0] or points[0][1] <= 0
            or abs(sum(p[0] for p in points) / len(points) / samples["scale"] - mean) > 1e-4):
        raise ValueError(f"Invalid or incorrectly oriented orbit for {key}")

    beta, target = mid(row["marker"]), mid(row["shift_marker"])
    lower, upper = mid(row["lower"]), mid(row["upper"])
    shift_lower, shift_upper = mid(row["shift_lower"]), mid(row["shift_upper"])
    prediction = mid(row["predicted_beta"])
    error, radius = interval(row["beta_error_bound"])
    bound = Decimal(error) + radius
    if (not Decimal(lower) < Decimal(beta) < Decimal(upper)
            or not Decimal(shift_lower) < Decimal(target) < Decimal(shift_upper)
            or abs(Decimal(target) - Decimal(prediction)) > bound):
        raise ValueError(f"Invalid Chua window or error bound for {key}")
    verification = accurate[key]
    jets = verification["beta_coefficients"]
    precise = Decimal(verification["predicted_beta"])
    tight = Decimal(verification["beta_error_upper"])
    center, rad = interval(verification["marker_beta"])
    period = Decimal(verification["predicted_period"])
    per_center, per_rad = interval(verification["marker_period"])
    if (verification["offsets"] != ["0.006", "-0.00035", "0.00027"]
            or abs(Decimal(per_center) - period) + per_rad > Decimal(verification["period_error_upper"])
            or not 0 < tight < bound or abs(Decimal(center) - precise) + rad > tight
            or not 0 <= Decimal(verification["fixed_ratio_upper"]) < 1
            or not 0 <= Decimal(verification["marker_ratio_upper"]) < 1
            or verification["peaks"] != peaks or verification["returns"] != returns
            or not jets or len(jets) != verification["steps"]
            or any(len(jet) != verification["order"] + 1 for jet in jets)
            or abs(sum(map(Decimal, jets[-1])) - precise) > Decimal("1e-49")
            or abs(Decimal(target) - precise) > interval(row["shift_marker"])[1] + tight):
        raise ValueError(f"Invalid high-precision prediction for {key}")
    result.append(dict(
        predictedPeriod=str(period), periodError=verification["period_error_upper"],
        precise=str(precise), preciseError=str(tight), jets=jets, order=verification["order"],
        displayError=format(tight, ".2e"), enclosure=verification["marker_beta"],
        id=key, beta=beta, period=mid(card["period"]), peaks=peaks, returns=returns,
        symmetric=symmetric, knot=member["knot"], mean=mean, xmin=xmin, xmax=xmax,
        radius=float(mid(card["full_return"]["radius"])), prediction=prediction,
        target=target, error=format(bound, ".2e"), targetPeriod=mid(row["shift_period"]),
        steps=int(row["steps"]), slopes=[float(row[k]) for k in ("d_alpha", "d_m0", "d_m1")],
        lower=lower, upper=upper, shiftLower=shift_lower, shiftUpper=shift_upper,
    ))
json.dump(result, sys.stdout, allow_nan=False)
`;

export async function chuaData(project, cache, output) {
  await prefetchSourceFiles(cache, project, paths);
  const directory = resolve(cache, project.repo + '.git');
  const [forecast, cards, orbits, accurate] = await Promise.all(paths.map(async path => {
    const { stdout } = await execute('git', ['-C', directory, 'cat-file', 'blob', project.sha + ':' + path], {
      windowsHide: true, encoding: 'buffer', maxBuffer: 8 * 1024 * 1024,
      env: { ...process.env, GIT_TERMINAL_PROMPT: '0' },
    });
    return stdout;
  }));
  const input = JSON.stringify([forecast.toString('utf8'), JSON.parse(cards), JSON.parse(orbits), JSON.parse(accurate)]);
  const conversion = execute(process.env.PYTHON || 'python', ['-c', prepareCards], { windowsHide: true });
  const [{ stdout }] = await Promise.all([conversion, pipeline(Readable.from([input]), conversion.child.stdin)]);
  const result = JSON.parse(stdout);
  await mkdir(join(output, 'assets'), { recursive: true });
  await writeFile(join(output, 'assets', 'chua-orbits.json'), orbits);
  return result;
}
