(()=>{
 const menu=document.querySelector('.review-menu'),links=document.querySelector('.review-links');
 document.documentElement.dataset.theme='dark';
 const pressSelector='.review-links a,.mobile-navigation-links a,.review-menu,.mobile-navigation-close';
 function clearPressed(){document.querySelectorAll('.is-menu-pressed').forEach(n=>n.classList.remove('is-menu-pressed'));}
 function press(target){clearPressed();target.closest(pressSelector)?.classList.add('is-menu-pressed');}
 document.addEventListener('pointerdown',e=>press(e.target),{passive:true});document.addEventListener('pointerup',clearPressed,{passive:true});document.addEventListener('pointercancel',clearPressed,{passive:true});
 document.addEventListener('touchstart',e=>press(e.target),{passive:true});document.addEventListener('touchend',clearPressed,{passive:true});document.addEventListener('touchcancel',clearPressed,{passive:true});
 const node=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
 const dialog=node('dialog','mobile-navigation');dialog.id='mobile-navigation';dialog.setAttribute('aria-labelledby','mobile-navigation-title');
 const top=node('div','mobile-navigation-top'),brand=node('a','mobile-navigation-brand');brand.href=document.querySelector('.review-brand').href;brand.append(document.createTextNode('keshav'),node('span','','.fyi'));
 const close=node('button','mobile-navigation-close','×');close.type='button';close.setAttribute('aria-label','Close navigation');top.append(brand,close);
 const title=node('h2','mobile-navigation-title','Explore');title.id='mobile-navigation-title';
 const navigation=node('nav','mobile-navigation-links');navigation.setAttribute('aria-label','Mobile navigation');
 const bottom=node('div','mobile-navigation-bottom');bottom.append(node('p','','One identity. Many dimensions.'));
 dialog.append(top,title,navigation,bottom);document.body.append(dialog);
 menu.setAttribute('aria-controls',dialog.id);menu.setAttribute('aria-haspopup','dialog');menu.setAttribute('aria-label','Open navigation');
 menu.replaceChildren();const icon=node('span','menu-icon');icon.setAttribute('aria-hidden','true');icon.append(node('span'),node('span'));menu.append(icon);
 function dismiss(){if(dialog.open)dialog.close();}
 menu.addEventListener('click',()=>{if(dialog.open){dismiss();return;}navigation.replaceChildren(...[...links.querySelectorAll('a')].map(a=>a.cloneNode(true)));menu.setAttribute('aria-expanded','true');document.body.classList.add('mobile-navigation-open');dialog.showModal();close.focus();});
 close.addEventListener('click',dismiss);
 dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dismiss();}});
 navigation.addEventListener('click',e=>{if(e.target.closest('a'))dismiss();});
 dialog.addEventListener('close',()=>{menu.setAttribute('aria-expanded','false');document.body.classList.remove('mobile-navigation-open');(matchMedia('(min-width:900px)').matches?(links.querySelector('[aria-current="page"]')||document.querySelector('.review-brand')):menu).focus();});
 dialog.addEventListener('keydown',e=>{if(e.key!=='Tab')return;const controls=[...dialog.querySelectorAll('button,a[href]')],first=controls[0],last=controls.at(-1);if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}});
 matchMedia('(min-width:900px)').addEventListener('change',e=>{if(e.matches)dismiss();});
})();

// Mobile card stack with swipe and accessible direct-selection controls.
(()=>{
 const row=document.querySelector('.current-grid');if(!row)return;
 const cards=[...row.querySelectorAll('.current-card')],mobile=matchMedia('(max-width:767px)');let active=0;
 const dots=document.createElement('div');dots.className='current-pagination';dots.setAttribute('role','group');dots.setAttribute('aria-label','Choose a highlight');
 const buttons=cards.map((card,index)=>{const button=document.createElement('button');button.type='button';button.setAttribute('aria-label',`Show ${(card.querySelector('h3')?.textContent||card.querySelector('.current-kind')?.textContent||'Highlight')}`);button.addEventListener('click',()=>select(index));dots.append(button);return button;});row.after(dots);
 cards.forEach((card,index)=>{const count=document.createElement('span');count.className='card-position';count.textContent=`${index+1} of ${cards.length}`;card.append(count);const cue=document.createElement('span');cue.className='card-swipe-cue';cue.setAttribute('aria-hidden','true');cue.innerHTML='<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v18M3 12h18M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3"/></svg>';card.append(cue);});
 function select(index){active=(index+cards.length)%cards.length;cards.forEach((card,i)=>{const depth=(i-active+cards.length)%cards.length;card.style.setProperty('--stack-depth',depth);card.classList.toggle('is-front',depth===0);card.inert=mobile.matches&&depth!==0;});buttons.forEach((button,i)=>button.setAttribute('aria-pressed',String(i===active)));}
 let start,swiped=false,busy=false;
 function toss(dx,dy){
  if(busy)return;busy=true;swiped=true;
  const outgoing=cards[active],horizontal=Math.abs(dx)>=Math.abs(dy),forward=horizontal?dx<0:dy<0;
  const reduced=matchMedia('(prefers-reduced-motion:reduce)').matches;
  const animation=outgoing.animate(reduced?[{opacity:1},{opacity:0}]:[{transform:'translate(0,0) rotate(0deg)',opacity:1},{transform:`translate(${horizontal?Math.sign(dx)*135:Math.sign(dx)*25}%,${horizontal?Math.sign(dy)*15:Math.sign(dy)*110}%) rotate(${horizontal?Math.sign(dx)*14:Math.sign(dy)*6}deg) scale(.94)`,opacity:0}],{duration:reduced?80:280,easing:'cubic-bezier(.4,0,.8,.4)',fill:'forwards'});
  animation.finished.then(()=>{select(active+(forward?1:-1));animation.cancel();busy=false;setTimeout(()=>swiped=false,350);}).catch(()=>{busy=false;swiped=false;});
 }
 row.addEventListener('touchstart',e=>{if(busy)return;start={x:e.touches[0].clientX,y:e.touches[0].clientY};},{passive:true});
 row.addEventListener('touchend',e=>{if(!start||!mobile.matches)return;const dx=e.changedTouches[0].clientX-start.x,dy=e.changedTouches[0].clientY-start.y;start=null;if(Math.max(Math.abs(dx),Math.abs(dy))>40)toss(dx,dy);},{passive:true});
 row.addEventListener('touchcancel',()=>{start=null;},{passive:true});row.addEventListener('click',e=>{if(swiped||busy){e.preventDefault();e.stopPropagation();}},true);
 mobile.addEventListener('change',()=>select(active));select(0);
})();

// First-visit opening: headline, punch line, identity, then the globe.
(()=>{
 const root=document.documentElement;
 // Fit both identity lines to 80% of the available screen width.
 const measuring=document.createElement('canvas').getContext('2d');
 function fitIdentity(){
  for(const selector of ['.intro-name','.intro-affiliation']){
   const item=document.querySelector(selector);if(!item)continue;
   const style=getComputedStyle(item),spacing=selector==='.intro-name'?-.03:.04;
   measuring.font=`${style.fontWeight} 100px ${style.fontFamily}`;
   const text=(selector==='.intro-name'?item.firstElementChild.textContent:item.textContent).trim();
   const width=measuring.measureText(text).width+spacing*100*(text.length-1);
   const target=selector==='.intro-name'?.8:.48;
   item.style.fontSize=`${innerWidth*target/width*100}px`;
   if(selector==='.intro-name'){
    const fontSize=parseFloat(item.style.fontSize),parent=item.parentElement;
    parent.style.setProperty('--name-optical-inset',`${fontSize*.12}px`);
    const unit=fontSize/100,tracking=-.03*fontSize;
    const full=measuring.measureText('Keshav'),h=measuring.measureText('h'),a=measuring.measureText('a');
    const textWidth=full.width*unit+tracking*5;
    const prefixWidth=measuring.measureText('Kesh').width*unit+tracking*4;
    const baseline=(fontSize-(full.fontBoundingBoxAscent+full.fontBoundingBoxDescent)*unit)/2+full.fontBoundingBoxAscent*unit;
    parent.style.setProperty('--intro-arrow-left',`${(innerWidth*.9-textWidth)/2+prefixWidth}px`);
    parent.style.setProperty('--intro-arrow-top',`${baseline-h.actualBoundingBoxAscent*unit}px`);
    const capAscent=Math.max(measuring.measureText('K').actualBoundingBoxAscent,h.actualBoundingBoxAscent);
    parent.style.setProperty('--intro-flag-top',`${baseline-capAscent*unit}px`);
    parent.style.setProperty('--intro-flag-height',`${Math.max(4,(capAscent-a.actualBoundingBoxAscent)*unit*.8)}px`);
    parent.style.setProperty('--intro-arrow-width',`${measuring.measureText('av').width*unit+tracking}px`);
    parent.style.setProperty('--intro-arrow-height',`${Math.max(4,(h.actualBoundingBoxAscent-a.actualBoundingBoxAscent)*unit)}px`);
   }
  }
 }
 fitIdentity();document.fonts.ready.then(fitIdentity);window.addEventListener('resize',fitIdentity);
 if(!root.classList.contains('intro-pending'))return;
 const opening=document.querySelector('.opening-intro');
 opening.hidden=false;
 const identity=opening.querySelector('.eyebrow'),punch=opening.querySelector('.hero-punchline');
 try{sessionStorage.setItem('keshav-intro-seen','1')}catch{}
 const timers=[],handoffAnimations=[];
 function finish(){if(!root.classList.contains('intro-pending'))return;handoffAnimations.forEach(animation=>animation.cancel());opening.querySelector('.name-globe-curve')?.remove();opening.hidden=true;root.classList.remove('intro-pending','intro-punch','intro-identity','intro-leaving');timers.forEach(clearTimeout);for(const name of ['pointerdown','touchstart','wheel','keydown'])window.removeEventListener(name,finish,true);}
 for(const name of ['pointerdown','touchstart','wheel','keydown'])window.addEventListener(name,finish,{capture:true,passive:true});
 timers.push(setTimeout(()=>{punch.hidden=false;requestAnimationFrame(()=>requestAnimationFrame(()=>{if(root.classList.contains('intro-pending'))root.classList.add('intro-punch')}))},2554));
 timers.push(setTimeout(()=>{identity.hidden=false;root.classList.add('intro-identity')},5376));
 function revealGlobe(){
  const name=opening.querySelector('.intro-name'),affiliation=opening.querySelector('.intro-affiliation');
  const globe=document.querySelector('.orbit .core');
  const from=name.getBoundingClientRect(),target=globe.getBoundingClientRect();
  const snapshot=window.getKeshavGlobeName?.();
  const given=name.firstElementChild.getBoundingClientRect();
  name.style.transformOrigin=`${given.left-from.left+given.width/2}px ${given.top-from.top+given.height/2}px`;
  const bounds=snapshot?.bounds,unit=snapshot?.size||1;
  const destinationX=target.left+target.width*(bounds?(bounds.left+bounds.right)/2/unit:.5);
  const destinationY=target.top+target.height*(bounds?(bounds.top+bounds.bottom)/2/unit:.62);
  const dx=destinationX-(given.left+given.width/2),dy=destinationY-(given.top+given.height/2);
  const centreDx=innerWidth/2-(given.left+given.width/2);
  const scale=target.width*(bounds?(bounds.right-bounds.left)/unit:.52)/given.width;
  root.classList.add('intro-leaving');
  const curve=snapshot?document.createElement('img'):document.createElementNS('http://www.w3.org/2000/svg','svg');
  curve.setAttribute('aria-hidden','true');curve.classList.add('name-globe-curve');
  curve.style.cssText=`left:${target.left}px;top:${target.top}px;width:${target.width}px;height:${target.height}px`;
  if(snapshot){curve.src=snapshot.image;curve.alt='';}
  else{curve.setAttribute('viewBox','0 0 190 190');curve.innerHTML='<defs><path id="intro-globe-name-path" d="M 38 111 Q 95 139 152 111"/></defs><text text-anchor="middle"><textPath href="#intro-globe-name-path" startOffset="50%">Keshav</textPath></text>';}
  opening.append(curve);
  const duration=8000,easing='cubic-bezier(.45,0,.55,1)';
  handoffAnimations.push(document.querySelector('main').animate([
   {opacity:0,transform:'scale(.72)'},
   {opacity:1,transform:'scale(1)'}
  ],{duration,easing,fill:'forwards'}));
  handoffAnimations.push(name.animate([
   {transform:'translate(0,0) scale(1)',opacity:1,filter:'blur(0)'},
   {transform:`translate(${centreDx+(dx-centreDx)*.8}px,${dy*.8}px) scale(${1+(scale-1)*.8})`,opacity:.65,filter:'blur(0)',offset:.8},
   {transform:`translate(${dx}px,${dy}px) scale(${scale})`,opacity:0,filter:'blur(.5px)'}
  ],{duration,easing:'linear',fill:'forwards'}));
  handoffAnimations.push(curve.animate([{opacity:0,offset:0},{opacity:0,offset:.55},{opacity:.8,offset:.8},{opacity:0,offset:1}],{duration,easing,fill:'forwards'}));
  handoffAnimations.push(affiliation.animate([{opacity:1},{opacity:0}],{duration:1800,fill:'forwards'}));
  const arrow=name.querySelector('.intro-arrow-row');
  if(arrow)handoffAnimations.push(arrow.animate([{opacity:1},{opacity:0}],{duration:1000,easing:'ease-out',fill:'forwards'}));
  // One clock and completion signal avoid a timer cutting off a delayed frame.
  const startTime=document.timeline.currentTime;
  handoffAnimations.forEach(animation=>{animation.startTime=startTime;});
  Promise.all(handoffAnimations.map(animation=>animation.finished)).then(finish).catch(()=>{
   if(root.classList.contains('intro-pending'))finish();
  });

 }
 timers.push(setTimeout(revealGlobe,11576));
})();
