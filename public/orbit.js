// Three rotations (yaw, pitch, roll) plus horizontal/vertical translation.
const orbit=document.querySelector('#orbit');
const notesLink=orbit.querySelector('.label-notes');
const frontView={pitch:0,yaw:0,roll:0};
let orientation={pitch:0,yaw:0,roll:0,x:0,y:0};
const orbitPointers=new Map();
let lastGesture=null;
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
// A ray-shaded sphere with the identity wrapped onto its surface.
const sphereCanvas=orbit.querySelector('.core-sphere');
const sphereContext=sphereCanvas.getContext('2d');
const sphereTexture=document.createElement('canvas');
sphereTexture.width=1024;sphereTexture.height=512;
const textureContext=sphereTexture.getContext('2d',{willReadFrequently:true});
let texturePixels=null;
let sphereFrame=0;
let textureKey='';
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
  const key=[...rgbBase,...rgbInk,...rgbAccent].join(',');
  if(key===textureKey)return;
  textureKey=key;
  textureContext.fillStyle=`rgb(${rgbBase})`;textureContext.fillRect(0,0,1024,512);
  // Quiet meridians make rotation visible on the unlettered side too.
  textureContext.strokeStyle=`rgba(${rgbInk},.09)`;textureContext.lineWidth=2;
  for(let x=0;x<1024;x+=128){textureContext.beginPath();textureContext.moveTo(x,0);textureContext.lineTo(x,512);textureContext.stroke();}
  for(const y of [128,384]){textureContext.beginPath();textureContext.moveTo(0,y);textureContext.lineTo(1024,y);textureContext.stroke();}
  textureContext.textAlign='center';textureContext.textBaseline='middle';
  textureContext.font='700 110px Arial, sans-serif';
  textureContext.fillStyle=`rgb(${rgbInk})`;textureContext.fillText('Keshav',512,240);
  textureContext.font='600 28px Arial, sans-serif';
  textureContext.fillStyle=`rgb(${rgbAccent})`;textureContext.fillText('Queen’s University',512,320,300);
  texturePixels=textureContext.getImageData(0,0,1024,512).data;
}
function drawSphere(){
  sphereFrame=0;
  if(!sphereContext)return;
  prepareSphereTexture();
  const size=sphereCanvas.width,radius=size/2-2;
  const pixels=sphereContext.createImageData(size,size);
  const angle=Math.PI/180;
  const cx=Math.cos(orientation.pitch*angle),sx=Math.sin(orientation.pitch*angle);
  const cy=Math.cos(orientation.yaw*angle),sy=Math.sin(orientation.yaw*angle);
  const cz=Math.cos(orientation.roll*angle),sz=Math.sin(orientation.roll*angle);
  for(let py=0;py<size;py++)for(let px=0;px<size;px++){
    const x=(px+.5-size/2)/radius,y=(py+.5-size/2)/radius;
    const r2=x*x+y*y;if(r2>1)continue;
    const z=Math.sqrt(1-r2);
    // Inverse of the same Rx Ry Rz rotation used by the orbit scene.
    const y1=cx*y+sx*z,z1=-sx*y+cx*z;
    const x2=cy*x-sy*z1,z2=sy*x+cy*z1;
    const tx=cz*x2+sz*y1,ty=-sz*x2+cz*y1;
    const u=((Math.atan2(tx,z2)/(2*Math.PI)+.5)%1+1)%1;
    const v=.5+Math.asin(clamp(ty,-1,1))/Math.PI;
    const ti=(Math.min(511,Math.floor(v*512))*1024+Math.min(1023,Math.floor(u*1024)))*4;
    const diffuse=Math.max(0,-.38*x-.46*y+.8*z);
    const light=.42+.58*diffuse;
    const shine=Math.pow(Math.max(0,-.2*x-.25*y+.947*z),36)*52;
    const i=(py*size+px)*4;
    for(let c=0;c<3;c++)pixels.data[i+c]=Math.min(255,texturePixels[ti+c]*light+shine);
    pixels.data[i+3]=Math.min(255,Math.max(0,(1-Math.sqrt(r2))*radius*255));
  }
  sphereContext.putImageData(pixels,0,0);
  orbit.classList.add('sphere-ready');
}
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
