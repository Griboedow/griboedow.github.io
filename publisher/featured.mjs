import { execFile } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import { basename, join, resolve } from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { promisify } from 'node:util';

const execute = promisify(execFile);

// The selections point to original reports and their figures. Titles, summaries
// and article bodies are read from the research repositories by the publisher.
export const featured = [
  {
    repo: 'chaos-attractor-lab',
    path: 'results/wow_search_20261122/symmetry/README.md',
    overviewSection: { fragment: 'explore', label: 'Explore proved attractors' },
    studyLabel: 'Two-ring orbit study',
    sourceImage: 'results/wow_search_20261122/symmetry/cyclic-13745.png',
    sourceLicense: 'LICENSE',
    image: '/assets/chaos-two-ring-orbit.webp',
    license: '/assets/chaos-license.txt',
    alt: 'An orbit-density plot with a ring of blue lobes inside a scalloped outer rim.',
  },
  {
    repo: 'chua-gpu-atlas',
    path: 'results/chua-layer-atlas/atlas.html',
    overviewSection: { fragment: 'explore', label: 'Predict a periodic orbit' },
    viewerLink: 'Interactive layer atlas',
    studyLabel: 'Numerical atlas',
    sourceImage: 'docs/assets/chua-readme-layers-poster.png',
    // The left panel shows the 3D layers. Keep its axes in the thumbnail.
    crop: [0.115, 0.185, 0.567, 0.897],
    sourceLicense: 'LICENSE',
    image: '/assets/chua-periodic-orbit-layers.webp',
    license: '/assets/chua-license.txt',
    alt: 'Overlapping colored sheets in the three-parameter atlas of periodic orbits in Chua’s circuit.',
  },
  {
    repo: 'chua-cantor-spectrum',
    path: 'docs/21-delays.md',
    studyLabel: 'Delay theorem',
    sourceImage: 'figures/spectrum.png',
    // Panel A of the manuscript figure, cropped to the marked arc.
    crop: [0.02, 0.22, 0.53, 0.70],
    image: '/assets/chua-cantor-fiber.webp',
    alt: 'Orange points mark the golden-ratio fiber on the transverse curve.',
  },
  {
    repo: 'math-models',
    path: 'yarn/stand-simulator/docs/pitaya-v11.md',
    sourceImage: 'yarn/stand-simulator/results/pitaya_v11_validation/yarn_escape.png',
    sourceLicense: 'yarn/stand-simulator/LICENSE',
    image: '/assets/models-yarn-clearance.webp',
    license: '/assets/models-yarn-clearance-LICENSE.txt',
    alt: 'Two CAD views show the same strand beneath the original and revised yarn-stand leaves.',
  },
  {
    repo: 'seti-on-a-shoestring',
    path: 'ridges/findings.md',
    studyLabel: 'Test a radio signal',
    sourceImage: 'ridges/continuation.png',
    // The aligned spectra in panel B include the three comparison directions.
    crop: [0.594, 0.213, 0.946, 0.511],
    image: '/assets/seti-radio-tracks.webp',
    alt: 'A narrow radio line remains at the predicted frequency as the telescope alternates between stars.',
  },
];

const thumbnail = `
import io, json, sys
from PIL import Image

with Image.open(io.BytesIO(sys.stdin.buffer.read())) as figure:
    limit = int(sys.argv[2])
    crop = json.loads(sys.argv[3])
    if getattr(figure, "is_animated", False):
        figure.seek(figure.n_frames // 2)
    if crop:
        dimensions = (figure.width, figure.height, figure.width, figure.height)
        figure = figure.crop(tuple(round(fraction * size) for fraction, size in zip(crop, dimensions)))
    figure.thumbnail((limit, limit), Image.Resampling.LANCZOS)
    figure.save(sys.argv[1], format="WEBP", quality=88, method=6)
    background = "#%02x%02x%02x" % figure.convert("RGB").getpixel((0, 0))
    print(json.dumps([*figure.size, background]))
`;

export async function readSource(cacheDirectory, project, path) {
  const directory = resolve(cacheDirectory, project.repo + '.git');
  const { stdout } = await execute('git', ['-C', directory, 'cat-file', 'blob', project.sha + ':' + path], {
    windowsHide: true, encoding: 'buffer', maxBuffer: 64 * 1024 * 1024,
    env: { ...process.env, GIT_TERMINAL_PROMPT: '0' },
  });
  return stdout;
}

export async function createThumbnail(project, sourcePath, targetFile, cacheDirectory, limit = 1200, crop = null) {
  const source = await readSource(cacheDirectory, project, sourcePath);
  const conversion = execute(process.env.PYTHON || 'python', ['-c', thumbnail, targetFile, String(limit), JSON.stringify(crop)], { windowsHide: true });
  const [{ stdout }] = await Promise.all([conversion, pipeline(Readable.from([source]), conversion.child.stdin)]);
  const [width, height, background] = JSON.parse(stdout);
  return { width, height, background };
}

export async function createFeaturedImages(projects, distDirectory, cacheDirectory) {
  const directory = join(distDirectory, 'assets');
  await mkdir(directory, { recursive: true });
  const ready = [];
  for (const card of featured) {
    const project = projects.find(item => item.repo === card.repo);
    const entry = project?.entries.get(card.path);
    if (!entry || !project.files.has(card.sourceImage) || (card.sourceLicense && !project.files.has(card.sourceLicense))) {
      console.warn(`Skipping unavailable featured report or figure: ${card.repo}/${card.path}`);
      continue;
    }
    if (card.sourceLicense) {
      const license = await readSource(cacheDirectory, project, card.sourceLicense);
      await writeFile(join(directory, basename(card.license)), license);
    }
    const dimensions = await createThumbnail(project, card.sourceImage, join(directory, basename(card.image)), cacheDirectory, 1200, card.crop);
    const url = entry.url + (card.viewerLink ? '#interactive' : '');
    ready.push({ ...card, ...dimensions, url, title: card.viewerLink || entry.title });
  }
  return ready;
}
