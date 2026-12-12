import { readSource } from './featured.mjs';
import { prefetchSourceFiles } from './sources.mjs';

const tools = {design:'index.json', genealogy:'graph.json', signal:null};

export async function embedInverse(html, path, project, cache) {
  const name = /^results\/chua-(design|genealogy|signal)\/README\.md$/.exec(path)?.[1];
  if (!name) return html;
  let markup = '<div id="' + name + '"></div>';
  if (tools[name]) {
    const file = path.replace('README.md',tools[name]);
    await prefetchSourceFiles(cache,project,[file]);
    const data = JSON.parse((await readSource(cache,project,file)).toString('utf8'));
    if (name==='design' && (data.length!==538 || new Set(data.map(r=>r.id)).size!==data.length))
      throw new Error('Incomplete Chua inverse design index');
    markup += '<script type="application/json" id="' + name + '-data">' +
      JSON.stringify(data).replaceAll('<','\\u003c') + '</script>';
  }
  if (!html.includes('</p>')) throw new Error('Missing lead paragraph in ' + path);
  return html.replace('</p>', () => '</p>' + markup);
}

// Cite the very same revision that supplied the page, including its data.
const distributions = {
  design:['Chua circuit settings by peak count, symmetry and knot','index.json'],
  width:['Stability windows for 115 Chua periodic orbits','verified.json','markers.json','peaks.json','word-checks.json'],
  contrast:['Two 75-peak Chua orbits and their bifurcations','contrast.json','fox75.json','birth.json','k10.json'],
  genealogy:['Chua orbit families and voltage extrema','graph.json'],
  signal:['Single-channel Chua parameter estimation benchmark','benchmark.csv'],
  census:['Interval exclusion of stable one- and two-peak Chua cycles','cover.csv'],
  robust:['Certified tolerance boxes for Chua periodic orbits','boxes.json','more.json'],
  lab:['Calibration test of published Chua voltage plots','record.json','columns.csv']
};

export function dataDescription(project,path,description) {
  const match=/^results\/chua-([a-z]+)\/README\.md$/.exec(path);
  if (project.repo!=='chua-gpu-atlas' || !match || !Object.hasOwn(distributions,match[1])) return;
  const [name,...files]=distributions[match[1]];
  return {
    '@type':'Dataset', name, description, version:project.sha, isAccessibleForFree:true,
    creator:{'@type':'Person',name:'Nikolai Kochkin'},
    distribution:files.map(file=>{
      const key=path.replace('README.md',file);
      if (!project.files.has(key)) throw new Error('Missing dataset file ' + key);
      return {'@type':'DataDownload',name:file,encodingFormat:file.endsWith('.csv')?'text/csv':'application/json',
        contentUrl:'https://raw.githubusercontent.com/Griboedow/'+project.repo+'/'+project.sha+'/'+key};
    })
  };
}
