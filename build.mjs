import {mkdir,readFile,writeFile,cp} from 'node:fs/promises';
import {identity,ecosystem,socials,featured} from './src/content.mjs';
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const cards=ecosystem.toSorted((a,b)=>a.order-b.order).map((e,index)=>`<a class="card ${e.status==='available'?'active':''}" href="${esc(e.url)}" aria-labelledby="destination-${index}"><span class="card-icon" aria-hidden="true">${esc(e.icon)}</span><div><h3 id="destination-${index}">${esc(e.name)}</h3><p>${esc(e.description)}</p></div>${e.status==='available'?`<span class="card-link">Visit ${esc(e.name.toLowerCase())}</span>`:'<span class="status">In development</span>'}</a>`).join('');
let html=await readFile('src/index.html','utf8');
html=html.replaceAll('{{CARDS}}',cards).replaceAll('{{YEAR}}',new Date().getFullYear()).replaceAll('{{SOCIALS}}',socials.map(s=>`<a href="${esc(s.url)}">${esc(s.name)}</a>`).join('')).replaceAll('{{DESCRIPTION}}',esc(identity.description)).replaceAll('{{FEATURED}}',featured.length?`<section class="section" id="featured"><h2>Selected work</h2>${featured.map(f=>`<article><h3>${esc(f.name)}</h3><p>${esc(f.description)}</p><a href="${esc(f.url)}">Read about the project</a></article>`).join('')}</section>`:'');
await mkdir('dist',{recursive:true}); await writeFile('dist/index.html',html); await cp('public','dist',{recursive:true});
console.log('Built static site in dist/');
