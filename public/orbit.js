// Three rotations (yaw, pitch, roll) plus horizontal/vertical translation.
const orbit=document.querySelector('#orbit');
const notesLink=orbit.querySelector('.label-notes');
const frontView={pitch:0,yaw:0,roll:0};
let orientation={pitch:0,yaw:0,roll:0,x:0,y:0};
const orbitPointers=new Map();
let lastGesture=null;
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
// Natural Earth geography on a ray-shaded globe, initially facing Canada.
const sphereCanvas=orbit.querySelector('.core-sphere');
const sphereContext=sphereCanvas.getContext('2d');
const sphereTexture=document.createElement('canvas');
sphereTexture.width=1024;sphereTexture.height=512;
const textureContext=sphereTexture.getContext('2d',{willReadFrequently:true});
let texturePixels=null;
let nameMaskPixels=null,nameSnapshot=null;
let sphereFrame=0;
let textureKey='';
let globeCountries=[];
const globeCenter={lon:-90*Math.PI/180,lat:50*Math.PI/180};
// Kingston is an approximate campus-area marker, not a street-level map.
const kingston={lon:-76.5,lat:44.2};
fetch(sphereCanvas.dataset.mapSrc||'/world-countries.json').then(response=>{
  if(!response.ok)throw Error('Map request failed');
  return response.json();
}).then(countries=>{globeCountries=countries;textureKey='';scheduleSphere();})
  .catch(()=>{ /* Keep the shaded globe usable if map data is unavailable. */ });
function mapPoint(lon,lat){return [(lon+180)/360*1024,(90-lat)/180*512];}
function traceCountryPolygon(rings,offset){
  textureContext.beginPath();
  for(const ring of rings){
    let previous=null;
    for(let i=0;i<ring.length;i++){
      let [x,y]=mapPoint(...ring[i]);
      if(previous!==null){while(x-previous>512)x-=1024;while(x-previous< -512)x+=1024;}
      previous=x;
      if(i===0)textureContext.moveTo(x+offset,y);else textureContext.lineTo(x+offset,y);
    }
    textureContext.closePath();
  }
}
function colorBetween(a,b,t){return `rgb(${a.map((v,i)=>Math.round(v+(b[i]-v)*t)).join(',')})`;}

function colorRGB(value){
  const sample=document.createElement('canvas').getContext('2d');
  sample.fillStyle=value;sample.fillRect(0,0,1,1);
  return [...sample.getImageData(0,0,1,1).data].slice(0,3);
}
function prepareSphereTexture(){
  const style=getComputedStyle(document.documentElement);
  const base=style.getPropertyValue('--soft').trim();
  const ink=style.getPropertyValue('--ink').trim();
  const accent=style.getPropertyValue('--blue').trim();
  // Resolve color-mix as well as hexadecimal colors during theme dragging.
  const rgbBase=colorRGB(base),rgbInk=colorRGB(ink),rgbAccent=colorRGB(accent);
  const preview=style.getPropertyValue('--theme-blend').trim();
  const blend=preview?clamp(parseFloat(preview)/100,0,1):(document.documentElement.dataset.theme==='light'?1:0);
  const key=[...rgbBase,...rgbInk,...rgbAccent,blend,globeCountries.length].join(',');
  if(key===textureKey)return;
  textureKey=key;
  const ocean=colorBetween([18,48,70],[185,217,233],blend);
  const land=colorBetween([89,133,125],[125,169,135],blend);
  const border=colorBetween([28,67,74],[65,112,111],blend);
  textureContext.fillStyle=ocean;textureContext.fillRect(0,0,1024,512);
  // Latitude/longitude grid underneath land shapes.
  textureContext.strokeStyle=blend<.5?'rgba(205,226,236,.12)':'rgba(34,83,107,.16)';
  textureContext.lineWidth=1;
  for(let lon=-180;lon<180;lon+=30){const [x]=mapPoint(lon,0);textureContext.beginPath();textureContext.moveTo(x,0);textureContext.lineTo(x,512);textureContext.stroke();}
  for(let lat=-60;lat<=60;lat+=30){const [,y]=mapPoint(0,lat);textureContext.beginPath();textureContext.moveTo(0,y);textureContext.lineTo(1024,y);textureContext.stroke();}
  textureContext.lineWidth=1.3;textureContext.strokeStyle=border;
  for(const country of globeCountries){
    textureContext.fillStyle=land;
    const polygons=country.type==='Polygon'?[country.coordinates]:country.coordinates;
    const flagged=country.name==='Canada'||country.name==='India';
    const points=flagged?polygons.flatMap(p=>p.flatMap(r=>r.map(c=>mapPoint(...c)))):[];
    const left=flagged?Math.min(...points.map(p=>p[0])):0,right=flagged?Math.max(...points.map(p=>p[0])):0;
    const top=flagged?Math.min(...points.map(p=>p[1])):0,bottom=flagged?Math.max(...points.map(p=>p[1])):0;
    for(const polygon of polygons)for(const offset of [-1024,0,1024]){
      traceCountryPolygon(polygon,offset);
      if(flagged){
        textureContext.save();textureContext.clip('evenodd');
        if(country.name==='Canada'){
          textureContext.fillStyle='#d62839';textureContext.fillRect(left+offset,top,right-left,bottom-top);
          textureContext.fillStyle='#fff';textureContext.fillRect(left+offset+(right-left)*.25,top,(right-left)*.5,bottom-top);
        }else{
          ['#ff9933','#fff','#138808'].forEach((color,i)=>{textureContext.fillStyle=color;textureContext.fillRect(left+offset,top+(bottom-top)*i/3,right-left,(bottom-top)/3+.5)});
          const cx=(left+right)/2+offset,cy=(top+bottom)/2,radius=(bottom-top)*.105;
          textureContext.strokeStyle='#000080';textureContext.lineWidth=.8;textureContext.beginPath();textureContext.arc(cx,cy,radius,0,Math.PI*2);textureContext.stroke();
          for(let i=0;i<24;i++){const a=i*Math.PI/12;textureContext.beginPath();textureContext.moveTo(cx,cy);textureContext.lineTo(cx+Math.cos(a)*radius,cy+Math.sin(a)*radius);textureContext.stroke();}
        }
        textureContext.restore();traceCountryPolygon(polygon,offset);
      }else textureContext.fill('evenodd');
      textureContext.stroke();
    }
  }
  // A few large-country names give orientation as other continents turn into view.
  textureContext.textAlign='center';textureContext.textBaseline='middle';
  const labels=[['CANADA',-80,70],['U.S.A.',-107,37],['BRAZIL',-53,-10],['RUSSIA',95,62],['CHINA',103,35],['भारत',79,23],['AUSTRALIA',134,-25]];
  textureContext.strokeStyle=ocean;textureContext.lineJoin='round';textureContext.lineWidth=4;
  for(const [name,lon,lat]of labels){
    let [x,y]=mapPoint(lon,lat);textureContext.font=`600 ${name==='CANADA'?24:20}px Arial, sans-serif`;
    textureContext.textBaseline='middle';
    if(name==='भारत'){
      const india=globeCountries.find(country=>country.name==='India');
      if(india){
        const polygons=india.type==='Polygon'?[india.coordinates]:india.coordinates;
        const points=polygons.flatMap(polygon=>polygon.flatMap(ring=>ring.map(point=>mapPoint(...point))));
        x=(Math.min(...points.map(p=>p[0]))+Math.max(...points.map(p=>p[0])))/2;
        y=(Math.min(...points.map(p=>p[1]))+Math.max(...points.map(p=>p[1])))/2;
        // Centre within the widest land segment at the label's latitude.
        // The northeast and offshore islands should not pull it sideways.
        let widest=0;
        for(const polygon of polygons){
          const ring=polygon[0].map(point=>mapPoint(...point)),crossings=[];
          for(let i=0,j=ring.length-1;i<ring.length;j=i++){
            const a=ring[j],b=ring[i];
            if((a[1]>y)!==(b[1]>y))crossings.push(a[0]+(y-a[1])*(b[0]-a[0])/(b[1]-a[1]));
          }
          crossings.sort((a,b)=>a-b);
          for(let i=0;i+1<crossings.length;i+=2){const width=crossings[i+1]-crossings[i];if(width>widest){widest=width;x=(crossings[i]+crossings[i+1])/2;}}
        }
      }
      textureContext.font='600 20px "Noto Sans Devanagari", "Devanagari Sangam MN", "Kohinoor Devanagari", sans-serif';
      textureContext.textBaseline='alphabetic';
      const metrics=textureContext.measureText(name);
      x+=(metrics.actualBoundingBoxLeft-metrics.actualBoundingBoxRight)/2;
      y+=(metrics.actualBoundingBoxAscent-metrics.actualBoundingBoxDescent)/2;
    }
    textureContext.strokeText(name,x,y);textureContext.fillStyle=blend<.5?'#edf2f7':'#173d4a';textureContext.fillText(name,x,y);
  }
  // Keep the university north of the name beside the Kingston, Canada marker.
  const [kx,ky]=mapPoint(kingston.lon,kingston.lat);
  textureContext.fillStyle=`rgb(${rgbAccent})`;
  textureContext.beginPath();textureContext.arc(kx,ky,5,0,Math.PI*2);textureContext.fill();
  textureContext.strokeStyle=`rgb(${rgbAccent})`;textureContext.lineWidth=2;
  textureContext.beginPath();textureContext.moveTo(kx-6,ky);textureContext.lineTo(kx-26,ky);textureContext.stroke();
  textureContext.strokeStyle=ocean;textureContext.lineWidth=9;
  textureContext.font='700 80px Arial, sans-serif';
  textureContext.strokeText('Keshav',kx-70,ky+40);
  textureContext.fillStyle=`rgb(${rgbInk})`;textureContext.fillText('Keshav',kx-70,ky+40);
  // Capture the same lettering separately so the opening can blend into its exact projection.
  const mask=document.createElement('canvas');mask.width=1024;mask.height=512;
  const maskContext=mask.getContext('2d');maskContext.font='700 80px Arial, sans-serif';
  maskContext.textAlign='center';maskContext.textBaseline=textureContext.textBaseline;
  maskContext.fillStyle='#fff';maskContext.strokeStyle='#fff';maskContext.lineWidth=9;
  maskContext.strokeText('Keshav',kx-70,ky+40);maskContext.fillText('Keshav',kx-70,ky+40);
  nameMaskPixels=maskContext.getImageData(0,0,1024,512).data;

  textureContext.font='600 36px Arial, sans-serif';
  textureContext.lineWidth=6;textureContext.strokeText('Queen’s University',kx-70,ky-40,228);
  textureContext.fillStyle=`rgb(${rgbAccent})`;textureContext.fillText('Queen’s University',kx-70,ky-40,228);
  texturePixels=textureContext.getImageData(0,0,1024,512).data;
}
function drawSphere(){
  sphereFrame=0;
  if(!sphereContext||!globeCountries.length)return;
  prepareSphereTexture();
  const size=sphereCanvas.width,radius=size/2-2;
  const pixels=sphereContext.createImageData(size,size);
  const namePixels=document.documentElement.classList.contains('intro-pending')?sphereContext.createImageData(size,size):null;
  const nameBounds={left:size,top:size,right:0,bottom:0};
  const angle=Math.PI/180;
  const cx=Math.cos(orientation.pitch*angle),sx=Math.sin(orientation.pitch*angle);
  const cy=Math.cos(orientation.yaw*angle),sy=Math.sin(orientation.yaw*angle);
  const cz=Math.cos(orientation.roll*angle),sz=Math.sin(orientation.roll*angle);
  const glon=globeCenter.lon,glat=globeCenter.lat;
  const slon=Math.sin(glon),clon=Math.cos(glon),slat=Math.sin(glat),clat=Math.cos(glat);
  for(let py=0;py<size;py++)for(let px=0;px<size;px++){
    const x=(px+.5-size/2)/radius,y=(py+.5-size/2)/radius;
    const r2=x*x+y*y;if(r2>1)continue;
    const z=Math.sqrt(1-r2);
    // Inverse of the same Rx Ry Rz rotation used by the orbit scene.
    const y1=cx*y+sx*z,z1=-sx*y+cx*z;
    const x2=cy*x-sy*z1,z2=sy*x+cy*z1;
    const tx=cz*x2+sz*y1,ty=-sz*x2+cz*y1;
    // Rotate map coordinates toward Canada without changing the orbit's initial view.
    const gx=clon*tx+slat*slon*ty+clat*slon*z2;
    const gy=clat*ty-slat*z2;
    const gz=-slon*tx+slat*clon*ty+clat*clon*z2;
    const u=((Math.atan2(gx,gz)/(2*Math.PI)+.5)%1+1)%1;
    const v=.5+Math.asin(clamp(gy,-1,1))/Math.PI;
    const ti=(Math.min(511,Math.floor(v*512))*1024+Math.min(1023,Math.floor(u*1024)))*4;
    const diffuse=Math.max(0,-.38*x-.46*y+.8*z);
    const light=.42+.58*diffuse;
    const shine=Math.pow(Math.max(0,-.2*x-.25*y+.947*z),36)*52;
    const i=(py*size+px)*4;
    for(let c=0;c<3;c++)pixels.data[i+c]=Math.min(255,texturePixels[ti+c]*light+shine);
    pixels.data[i+3]=Math.min(255,Math.max(0,(1-Math.sqrt(r2))*radius*255));
    if(namePixels&&nameMaskPixels?.[ti+3]){
      namePixels.data.set(pixels.data.subarray(i,i+4),i);
      namePixels.data[i+3]=pixels.data[i+3]*nameMaskPixels[ti+3]/255;
      nameBounds.left=Math.min(nameBounds.left,px);nameBounds.right=Math.max(nameBounds.right,px+1);
      nameBounds.top=Math.min(nameBounds.top,py);nameBounds.bottom=Math.max(nameBounds.bottom,py+1);
    }
  }
  sphereContext.putImageData(pixels,0,0);
  if(namePixels&&nameBounds.right>nameBounds.left){
    const image=document.createElement('canvas');image.width=size;image.height=size;
    image.getContext('2d').putImageData(namePixels,0,0);nameSnapshot={canvas:image,bounds:nameBounds,size};
  }
  orbit.classList.add('sphere-ready');
}
window.getKeshavGlobeName=()=>nameSnapshot?{image:nameSnapshot.canvas.toDataURL(),bounds:nameSnapshot.bounds,size:nameSnapshot.size}:null;
function scheduleSphere(){if(!sphereFrame)sphereFrame=requestAnimationFrame(drawSphere);}
new MutationObserver(scheduleSphere).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme','style','class']});

function paintOrbit(){
  for(const axis of ['pitch','yaw','roll']){
    orbit.style.setProperty(`--${axis}`,`${orientation[axis]}deg`);
    orbit.style.setProperty(`--inverse-${axis}`,`${-orientation[axis]}deg`);
  }
  orbit.style.setProperty('--pan-x',`${orientation.x}px`);
  orbit.style.setProperty('--pan-y',`${orientation.y}px`);
  // The far-side destination appears only after the sphere is turned around.
  const notesFacing=-Math.cos(orientation.pitch*Math.PI/180)*Math.cos(orientation.yaw*Math.PI/180);
  notesLink.hidden=notesFacing<.15;
  scheduleSphere();
}
function gestureSample(){
  const points=[...orbitPointers.values()];
  const a=points[0],b=points[1];
  return b?{x:(a.x+b.x)/2,y:(a.y+b.y)/2,angle:Math.atan2(b.y-a.y,b.x-a.x),count:2}:{...a,count:1};
}
function moveOrbit(dx,dy){orientation.x=clamp(orientation.x+dx,-70,70);orientation.y=clamp(orientation.y+dy,-55,55);}
paintOrbit();
orbit.addEventListener('pointerdown',event=>{
  if(event.target.closest('a')||event.button!==0||orbitPointers.size>=2)return;
  event.preventDefault();orbit.classList.add('is-orbit-pointer');
  orbit.classList.remove('is-orbit-settling');orbit.classList.add('is-orbit-dragging');
  orbitPointers.set(event.pointerId,{x:event.clientX,y:event.clientY});
  lastGesture=gestureSample();orbit.setPointerCapture(event.pointerId);
});
orbit.addEventListener('pointermove',event=>{
  if(!orbitPointers.has(event.pointerId))return;
  orbitPointers.set(event.pointerId,{x:event.clientX,y:event.clientY});
  const next=gestureSample(),dx=next.x-lastGesture.x,dy=next.y-lastGesture.y;
  if(next.count===2){
    moveOrbit(dx,dy);
    const delta=next.angle-lastGesture.angle;
    orientation.roll+=Math.atan2(Math.sin(delta),Math.cos(delta))*180/Math.PI;
  }else if(event.altKey)moveOrbit(dx,dy);
  else if(event.shiftKey)orientation.roll+=dx*.5;
  else{orientation.yaw+=dx*.5;orientation.pitch=clamp(orientation.pitch-dy*.5,-85,85);}
  lastGesture=next;paintOrbit();
});
function releaseOrbit(event){
  if(!orbitPointers.delete(event.pointerId))return;
  lastGesture=orbitPointers.size?gestureSample():null;
  if(!orbitPointers.size)orbit.classList.remove('is-orbit-dragging');
}
for(const type of ['pointerup','pointercancel','lostpointercapture'])orbit.addEventListener(type,releaseOrbit);
function resetGesture(){orbitPointers.clear();lastGesture=null;orbit.classList.remove('is-orbit-dragging');}
orbit.addEventListener('blur',resetGesture);
addEventListener('blur',resetGesture);
orbit.addEventListener('keydown',event=>{
  if(event.target.closest('a'))return;
  orbit.classList.remove('is-orbit-pointer');
  if(event.key==='Home'){event.preventDefault();orientation={...frontView,x:0,y:0};paintOrbit();return;}
  if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(event.key))return;
  event.preventDefault();orbit.classList.remove('is-orbit-settling');
  const dx=event.key==='ArrowLeft'?-8:event.key==='ArrowRight'?8:0;
  const dy=event.key==='ArrowUp'?-8:event.key==='ArrowDown'?8:0;
  if(event.altKey)moveOrbit(dx,dy);
  else if(event.shiftKey)orientation.roll+=dx||dy;
  else{orientation.yaw+=dx;orientation.pitch=clamp(orientation.pitch-dy,-85,85);}
  paintOrbit();
});

// Restore the focus indicator when the user returns to keyboard navigation.
document.addEventListener('keydown',event=>{
  if(event.key==='Tab')orbit.classList.remove('is-orbit-pointer');
});
