import {createHash} from 'node:crypto';
import {mkdir,readFile,writeFile,cp} from 'node:fs/promises';
import {identity,ecosystem,socials,featured} from './src/content.mjs';
// Content versions prevent stale browser/CDN assets after a deployment.
const versions=new Map();
for(const file of ['responsive-review.css','responsive-review.js','appearance.css','appearance.js','style.css','navigation.js','theme.js','orbit.js','world-countries.json','globe-fallback.png','coming-soon.js','vendor/html2canvas.min.js']){
  versions.set(file,createHash('sha256').update(await readFile(`public/${file}`)).digest('hex').slice(0,12));
}
function versionAssets(markup){
  for(const [file,hash]of versions)markup=markup.replaceAll(`"/${file}"`,`"/${file}?v=${hash}"`);
  return markup;
}
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const cards=ecosystem.toSorted((a,b)=>a.order-b.order).map((e,index)=>`<a class="card ${e.status==='available'?'active':''}" href="${esc(e.url)}" aria-labelledby="destination-${index}"><span class="card-icon" aria-hidden="true">${esc(e.icon)}</span><div><h3 id="destination-${index}">${esc(e.name)}</h3><p>${esc(e.description)}</p></div>${e.status==='available'?`<span class="card-link">Visit ${esc(e.name.toLowerCase())}</span>`:'<span class="status">In development</span>'}</a>`).join('');
let html=await readFile('src/index.html','utf8');
html=html.replaceAll('{{CARDS}}',cards).replaceAll('{{YEAR}}',new Date().getFullYear()).replaceAll('{{SOCIALS}}',socials.map(s=>`<a href="${esc(s.url)}">${esc(s.name)}</a>`).join('')).replaceAll('{{DESCRIPTION}}',esc(identity.description)).replaceAll('{{FEATURED}}',featured.length?`<section class="section" id="featured"><h2>Selected work</h2>${featured.map(f=>`<article><h3>${esc(f.name)}</h3><p>${esc(f.description)}</p><a href="${esc(f.url)}">Read about the project</a></article>`).join('')}</section>`:'');
await mkdir('dist',{recursive:true}); await writeFile('dist/index.html',versionAssets(html)); await cp('public','dist',{recursive:true});
const soonTemplate=await readFile('src/coming-soon.html','utf8');
const header=html.match(/<header class="review-header[\s\S]*?<\/header>/)[0].replaceAll(' aria-current="page"','').replace('<span class="review-section">Home</span>','<span class="review-section">{{NAME}}</span>');
const footer=html.match(/<footer[\s\S]*?<\/footer>/)[0].replaceAll(' aria-current="page"','');
const upcoming={
  lab:{name:'Lab',description:'Experiments, research, and new possibilities. A space for curiosity is taking shape.'},
  apps:{name:'Apps',description:'Small tools. Useful ideas. Something new is being built here.'},
  notes:{name:'Notes',description:'Ideas, discoveries, and things worth sharing. The next chapter is on its way.'}
};
for(const [slug,page]of Object.entries(upcoming)){
  const output=soonTemplate.replaceAll('{{HEADER}}',header).replaceAll('{{FOOTER}}',footer)
    .replaceAll('{{NAME}}',esc(page.name)).replaceAll('{{SLUG}}',slug).replaceAll('{{DESCRIPTION}}',esc(page.description));
  await mkdir(`dist/${slug}`,{recursive:true});
  await writeFile(`dist/${slug}/index.html`,versionAssets(output));
}
console.log('Built homepage and three coming-soon pages in dist/');
