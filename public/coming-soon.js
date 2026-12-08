// Four seconds intact, six seconds of glass fragments, two seconds black, home.
(() => {
  if(!document.querySelector('.coming-soon'))return;
  const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
  const initialWidth=document.documentElement.clientWidth;
  const timers=new Set();
  const animations=[];
  let layer=null,stopped=false,started=false;
  const originals=[...document.body.children].filter(node=>!['SCRIPT','STYLE'].includes(node.tagName));
  const previousInert=originals.map(node=>node.inert);
  function later(callback,delay){
    const id=setTimeout(()=>{timers.delete(id);if(!stopped)callback();},delay);
    timers.add(id);
  }
  function stop(){
    stopped=true;
    for(const id of timers)clearTimeout(id);
    timers.clear();
    for(const animation of animations)animation.cancel();
    animations.length=0;
    if(layer)layer.remove();
    layer=null;
    document.body.classList.remove('is-shattering');
    originals.forEach((node,i)=>{node.inert=previousInert[i];});
  }
  function makeLayer(){
    layer=document.createElement('div');
    layer.className='glass-layer';layer.setAttribute('aria-hidden','true');layer.inert=true;
    document.body.append(layer);
  }
  function hideOriginals(){
    document.body.classList.add('is-shattering');
    for(const node of originals)node.inert=true;
  }
  function blackThenHome(){
    if(!layer)makeLayer();
    hideOriginals();
    for(const animation of animations)animation.cancel();
    animations.length=0;
    layer.replaceChildren();layer.classList.add('is-black');
    later(()=>location.replace('/'),2000);
  }
  function snapshotTemplate(width){
    const snapshot=document.createElement('div');
    snapshot.className='glass-snapshot';
    const bodyStyle=getComputedStyle(document.body);
    snapshot.style.width=`${width}px`;
    snapshot.style.height=`${document.documentElement.scrollHeight}px`;
    snapshot.style.paddingTop=bodyStyle.paddingTop;
    snapshot.style.background=bodyStyle.backgroundColor;
    for(const selector of ['.portfolio-nav','main','.portfolio-footer']){
      const source=document.querySelector(selector);if(!source)continue;
      const clone=source.cloneNode(true);
      if(selector==='.portfolio-nav'){
        clone.style.position='absolute';clone.style.top=`${scrollY}px`;
      }
      snapshot.append(clone);
    }
    // Clones are visual only: no duplicate IDs or active focus targets.
    for(const node of snapshot.querySelectorAll('*')){
      node.removeAttribute('id');node.removeAttribute('aria-labelledby');node.removeAttribute('aria-describedby');
      if(node.matches('a,button,input,select,textarea,[tabindex]'))node.setAttribute('tabindex','-1');
    }
    return snapshot;
  }
  function shatter(){
    if(document.hidden){stop();return;}
    // Keep the same twelve-second sequence without motion for reduced-motion users.
    if(reducedMotion.matches){later(blackThenHome,6000);return;}
    const width=document.documentElement.clientWidth,height=innerHeight;
    const budget=width<700?320:480;
    const columns=Math.ceil(Math.sqrt(budget*width/height/2));
    const rows=Math.ceil(budget/(columns*2));
    const cellW=width/columns,cellH=height/rows;
    const points=[];
    for(let row=0;row<=rows;row++){
      const line=[];
      for(let col=0;col<=columns;col++)line.push({
        x:col*cellW+(col>0&&col<columns?(Math.random()-.5)*cellW*.35:0),
        y:row*cellH+(row>0&&row<rows?(Math.random()-.5)*cellH*.35:0)
      });
      points.push(line);
    }
    const template=snapshotTemplate(width),capturedScroll=scrollY;
    makeLayer();
    const fragment=document.createDocumentFragment();
    const pieces=[];
    function addTriangle(vertices){
      const left=Math.min(...vertices.map(p=>p.x)),top=Math.min(...vertices.map(p=>p.y));
      const right=Math.max(...vertices.map(p=>p.x)),bottom=Math.max(...vertices.map(p=>p.y));
      const w=right-left,h=bottom-top;
      const piece=document.createElement('div');piece.className='glass-shard';
      Object.assign(piece.style,{left:`${left}px`,top:`${top}px`,width:`${w}px`,height:`${h}px`,
        clipPath:`polygon(${vertices.map(p=>`${(p.x-left)/w*100}% ${(p.y-top)/h*100}%`).join(',')})`});
      const image=template.cloneNode(true);
      image.style.left=`${-left}px`;image.style.top=`${-top-capturedScroll}px`;
      piece.append(image);fragment.append(piece);
      pieces.push({piece,x:(left+right)/2,y:(top+bottom)/2});
    }
    for(let row=0;row<rows;row++)for(let col=0;col<columns;col++){
      const a=points[row][col],b=points[row][col+1],c=points[row+1][col],d=points[row+1][col+1];
      if((row+col)%2){addTriangle([a,b,c]);addTriangle([b,d,c]);}
      else{addTriangle([a,b,d]);addTriangle([a,d,c]);}
    }
    layer.append(fragment);hideOriginals();
    try{
      for(const {piece,x,y}of pieces){
        const dx=(x-width/2)*.95+(Math.random()-.5)*100;
        const dy=height*.5+Math.random()*height*.75;
        const turn=(Math.random()-.5)*200;
        animations.push(piece.animate([
          {transform:'translate3d(0,0,0) rotate(0deg)',opacity:1},
          {opacity:1,offset:.35},
          {transform:`translate3d(${dx}px,${dy}px,${Math.random()*240}px) rotate(${turn}deg) rotateY(${turn*.6}deg) scale(.7)`,opacity:0}
        ],{duration:4400+Math.random()*1000,delay:Math.random()*360,easing:'cubic-bezier(.25,.5,.5,1)',fill:'forwards'}));
      }
    }catch{
      // Older browsers still get a clean black transition and return home.
      layer.replaceChildren();
    }
    later(blackThenHome,6000);
  }
  function start(){
    if(started||stopped)return;started=true;
    Promise.resolve(document.fonts?.ready).then(()=>{if(!stopped)later(shatter,4000);});
  }
  document.addEventListener('keydown',event=>{if(event.key==='Escape')stop();});
  // Let someone using the theme control or a link stay in control of navigation.
  document.addEventListener('pointerdown',event=>{if(event.target.closest('a,button,input'))stop();});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
  addEventListener('resize',()=>{if(layer||document.documentElement.clientWidth!==initialWidth)stop();});
  addEventListener('pagehide',stop);
  reducedMotion.addEventListener('change',stop);
  if(document.readyState==='complete')start();else addEventListener('load',start,{once:true});
})();
