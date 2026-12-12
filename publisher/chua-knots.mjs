import { execFile } from 'node:child_process';
import { resolve } from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { promisify } from 'node:util';
import { prefetchSourceFiles } from './sources.mjs';

const execute = promisify(execFile);
const source = 'results/chua-knot-atlas/standard-knot-curves.npz';

// Standard embeddings from check_chua_knot_sampling.py, in controls.json order.
// Expected crossing count and writhe refer to this near-planar view.
const render = String.raw`
import ast, io, json, math, struct, sys, zipfile
from bisect import bisect_right
from itertools import accumulate

types = {
    "unknot": (0, 0), "T(2,5)": (5, 5), "T(3,-5)": (10, -10),
    "T(2,-3) # T(2,3)": (6, 0), "T(2,-5) # T(2,5)": (10, 0),
}

def project(data, index):
    # Read only the published NumPy v1 arrays of 1600 little-endian triples.
    magic, size = struct.unpack_from("<8sH", data)
    header = ast.literal_eval(data[10:10+size].decode("ascii"))
    if magic != b"\x93NUMPY\x01\x00" or header != dict(descr="<f8", fortran_order=False, shape=(1600, 3)):
        raise ValueError("Unexpected standard knot array")
    points = list(struct.iter_unpack("<3d", data[10+size:]))
    if len(points) != 1600:
        raise ValueError("Truncated standard knot array")
    # Keep both ends of the two straight bridges in each connected sum.
    indices = set(range(0, 1600, 5 if index else 16))
    if index >= 3:
        indices.update([799, 1599])
    # A small orientation-preserving shear moves crossings off sample vertices.
    p = [(x+.003*z, y+.002*z, z) for x,y,z in (points[i] for i in sorted(indices))]
    def fit(values, span, center):
        a, b = min(values), max(values)
        return [center + (v-(a+b)/2)*span/(b-a) for v in values]
    x, y, z = zip(*p)
    return list(zip(fit(x, 100 if index >= 3 else 90, 55), fit(y, 90, 50), z))

def diagram(points, expected):
    points.append(points[0])
    edges = [(X-x, Y-y, Z-z) for (x,y,z),(X,Y,Z) in zip(points, points[1:])]
    lengths = [math.hypot(u,v) for u,v,w in edges]
    arc = list(accumulate(lengths, initial=0))
    gaps, writhe = [], 0
    for i, (u,v,w) in enumerate(edges):
        x,y,z = points[i]
        for j in range(i+2, len(edges)-(i == 0)):
            a,b,c = edges[j]
            det = u*b - v*a
            if abs(det) < 1e-12:
                continue
            X,Y,Z = points[j]
            s = ((X-x)*b - (Y-y)*a)/det
            t = ((X-x)*v - (Y-y)*u)/det
            if 0 < s < 1 and 0 < t < 1:
                height = z+s*w - (Z+t*c)
                writhe += 1 if det*height > 0 else -1
                k, f = (j,t) if height > 0 else (i,s)
                pos = arc[k] + f*lengths[k]
                half = 3.8 * lengths[i]*lengths[j] / abs(det)
                gaps.append((pos-half, pos+half))
    if (len(gaps), writhe) != expected:
        raise ValueError("Unexpected knot crossings or handedness")

    # Cut the lower strand at exact screen-space distances, including across
    # edge boundaries. Convert upward-positive y to SVG only after projection.
    def point(distance):
        k = min(bisect_right(arc, distance)-1, len(edges)-1)
        f = (distance-arc[k])/lengths[k]
        x,y,_ = points[k]
        u,v,_ = edges[k]
        return f"{x+u*f:.1f} {100-y-v*f:.1f}"
    paths = []
    start = 0
    for end, resume in sorted(gaps) + [(arc[-1], 0)]:
        if not start < end:
            raise ValueError("Overlapping gaps in knot diagram")
        samples = [start] + [d for d in arc if start < d < end] + [end]
        paths.append(list(map(point, samples)))
        start = resume
    if gaps:  # Join the two parts of the strand that crosses the sample seam.
        paths[0] = paths.pop() + paths[0][1:]
    return "".join("M" + "L".join(path) for path in paths)

with zipfile.ZipFile(io.BytesIO(sys.stdin.buffer.read())) as archive:
    print(json.dumps({name: diagram(project(archive.read(f"k{i}.npy"), i), expected)
                      for i, (name, expected) in enumerate(types.items())}))
`;

export async function knotDiagrams(project, cache) {
  await prefetchSourceFiles(cache, project, [source]);
  const directory = resolve(cache, project.repo + '.git');
  const { stdout } = await execute('git', ['-C', directory, 'cat-file', 'blob', project.sha + ':' + source], {
    windowsHide: true, encoding: 'buffer', env: { ...process.env, GIT_TERMINAL_PROMPT: '0' },
  });
  const conversion = execute(process.env.PYTHON || 'python', ['-c', render], { windowsHide: true });
  const [result] = await Promise.all([conversion, pipeline(Readable.from([stdout]), conversion.child.stdin)]);
  return JSON.parse(result.stdout);
}
