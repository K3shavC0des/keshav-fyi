// The handle rests left in dark mode and right in light mode.
const themeButton=document.querySelector('#theme');
const themeTrack=document.querySelector('#theme-track');
const themeRoot=document.documentElement;
const themeNavigation=document.querySelector('#nav');
let position=0;
let gesture=null;
const dark=()=>themeRoot.dataset.theme==='dark';
const restingPosition=()=>dark()?0:1;
function renderPosition(value){
  position=Math.min(1,Math.max(0,value));
  const travel=Math.max(0,themeTrack.clientWidth-themeButton.offsetWidth-12);
  themeButton.style.transform=`translateX(${position*travel}px)`;
  themeButton.setAttribute('aria-valuenow',String(Math.round(position*100)));
}
function syncTheme(){
  themeNavigation.classList.toggle('on-ink',dark());
  themeButton.setAttribute('aria-valuetext',dark()?'Dark mode. Slide right to switch to light.':'Light mode. Slide left to switch to dark.');
}
function clearPreview(){
  themeRoot.classList.remove('is-theme-dragging');
  themeRoot.style.removeProperty('--theme-blend');
  themeTrack.classList.remove('is-dragging');
  themeTrack.removeAttribute('data-drag-direction');
  themeTrack.style.removeProperty('--drag-width');
}
function previewDrag(){
  themeRoot.classList.add('is-theme-dragging');
  themeRoot.style.setProperty('--theme-blend',`${position*100}%`);
  themeTrack.style.setProperty('--drag-width',`${Math.abs(position-gesture.position)*100}%`);
}
function setTheme(theme){clearPreview();themeRoot.dataset.theme=theme;syncTheme();renderPosition(restingPosition());}
function crossThreshold(){
  if(dark()&&position>=.65-1e-9){setTheme('light');return true;}
  if(!dark()&&position<=.35+1e-9){setTheme('dark');return true;}
  return false;
}
function finish(){
  gesture=null;
  clearPreview();
  renderPosition(restingPosition());
}
themeButton.hidden=false;
syncTheme();
renderPosition(restingPosition());
themeButton.addEventListener('pointerdown',event=>{
  if(event.button!==0||gesture)return;
  event.preventDefault();themeButton.focus();
  gesture={id:event.pointerId,start:event.clientX,position};
  themeTrack.classList.add('is-dragging');
  themeTrack.setAttribute('data-drag-direction',dark()?'right':'left');
  previewDrag();
  themeButton.setPointerCapture(event.pointerId);
});
themeButton.addEventListener('pointermove',event=>{
  if(!gesture||gesture.id!==event.pointerId)return;
  const travel=themeTrack.clientWidth-themeButton.offsetWidth-12;
  renderPosition(travel>0?gesture.position+(event.clientX-gesture.start)/travel:gesture.position);
  previewDrag();
});
themeButton.addEventListener('pointerup',event=>{
  if(!gesture||gesture.id!==event.pointerId)return;
  crossThreshold();
  finish();
});
for(const type of ['pointercancel','lostpointercapture'])themeButton.addEventListener(type,event=>{
  if(gesture&&gesture.id===event.pointerId)finish();
});
themeButton.addEventListener('keydown',event=>{
  if(['Enter',' '].includes(event.key)){
    event.preventDefault();if(!event.repeat)setTheme(dark()?'light':'dark');return;
  }
  if(!['ArrowRight','ArrowUp','ArrowLeft','ArrowDown','Home','End','Escape'].includes(event.key))return;
  event.preventDefault();
  if(event.key==='Escape'){finish();return;}
  const value=event.key==='Home'?0:event.key==='End'?1:position+(['ArrowRight','ArrowUp'].includes(event.key)?.1:-.1);
  renderPosition(value);crossThreshold();
});
themeButton.addEventListener('blur',finish);
addEventListener('resize',finish);
