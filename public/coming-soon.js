// Four seconds intact, six seconds of glass fragments, two seconds black, home.
// One bounded canvas replaces hundreds of full-page DOM/GPU layers on phones.
(() => {
  if(!document.querySelector('.coming-soon'))return;
  const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
  const initialWidth=document.documentElement.clientWidth;
  const timers=new Set();
  let layer=null,screenshot=null,frameId=0,stopped=false,started=false;
  const originals=[...document.body.children].filter(node=>!['SCRIPT','STYLE'].includes(node.tagName));
  const previousInert=originals.map(node=>node.inert);
  function later(callback,delay){
    const id=setTimeout(()=>{timers.delete(id);if(!stopped)callback();},delay);
    timers.add(id);
  }
  function releaseCanvas(){
    if(frameId)cancelAnimationFrame(frameId);frameId=0;
    if(screenshot){screenshot.width=1;screenshot.height=1;screenshot=null;}
    if(layer)for(const canvas of layer.querySelectorAll('canvas')){canvas.width=1;canvas.height=1;}
  }
  function stop(){
    stopped=true;
    for(const id of timers)clearTimeout(id);timers.clear();
    releaseCanvas();if(layer)layer.remove();layer=null;
    document.body.classList.remove('is-shattering');
    originals.forEach((node,i)=>{node.inert=previousInert[i];});
  }
  function makeLayer(){
    layer=document.createElement('div');layer.className='glass-layer';
    layer.setAttribute('aria-hidden','true');layer.inert=true;
    document.body.append(layer);
  }
  function hideOriginals(){
    document.body.classList.add('is-shattering');
    for(const node of originals)node.inert=true;
  }
  function blackThenHome(){
    if(!layer)makeLayer();hideOriginals();releaseCanvas();
    layer.replaceChildren();layer.classList.add('is-black');
    later(()=>location.replace('/'),2000);
  }
  // Fallback if the capture library cannot render a browser-specific CSS feature.
  function fallbackSnapshot(width,height,scale){
    const canvas=document.createElement('canvas');
    canvas.width=Math.max(1,Math.floor(width*scale));canvas.height=Math.max(1,Math.floor(height*scale));
    const ctx=canvas.getContext('2d');if(!ctx)throw Error('Canvas unavailable');
    ctx.scale(scale,scale);
    const bodyStyle=getComputedStyle(document.body);
    ctx.fillStyle=bodyStyle.backgroundColor;ctx.fillRect(0,0,width,height);
    const nav=document.querySelector('.portfolio-nav'),navRect=nav.getBoundingClientRect();
    ctx.fillStyle=getComputedStyle(nav).backgroundColor;ctx.fillRect(0,navRect.top,width,navRect.height);
    const nodes=document.querySelectorAll('.coming-soon .eyebrow,.coming-soon h1,.coming-soon .soon-description,.coming-soon .soon-home,.portfolio-nav a,.portfolio-footer h2,.portfolio-footer a');
    for(const node of nodes){
      const rect=node.getBoundingClientRect();if(rect.bottom<0||rect.top>height)continue;
      const style=getComputedStyle(node),size=parseFloat(style.fontSize),line=parseFloat(style.lineHeight)||size*1.4;
      ctx.font=`${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
      ctx.textBaseline='top';ctx.fillStyle=style.color;
      const centered=node.closest('.coming-soon')!==null;
      ctx.textAlign=centered?'center':'left';const x=centered?rect.left+rect.width/2:rect.left;
      if(node.tagName==='H1'){
        ctx.fillText(node.firstChild.textContent.trim(),x,rect.top,rect.width);
        const span=node.querySelector('span');ctx.fillStyle=getComputedStyle(span).color;
        ctx.fillText(span.textContent,x,rect.top+line,rect.width);continue;
      }
      let row='',y=rect.top;
      for(const word of node.textContent.trim().split(/\s+/)){
        const next=row?`${row} ${word}`:word;
        if(row&&ctx.measureText(next).width>rect.width){ctx.fillText(row,x,y);y+=line;row=word;}else row=next;
      }
      if(row)ctx.fillText(row,x,y);
    }
    return canvas;
  }
  async function capturePage(width,height,scale){
    if(typeof html2canvas==='function'){
      try{
        return await html2canvas(document.body,{
          width,height,x:0,y:scrollY,scrollX:0,scrollY,windowWidth:width,windowHeight:height,
          scale,backgroundColor:getComputedStyle(document.body).backgroundColor,
          logging:false,imageTimeout:1000,removeContainer:true,
          onclone:doc=>{
            // html2canvas cannot parse modern color-mix shadows. The visible page
            // stays unchanged; only the short-lived capture omits those shadows.
            const style=doc.createElement('style');
            style.textContent='*,*::before,*::after{box-shadow:none!important;animation:none!important;transition:none!important}';
            doc.head.append(style);
          }
        });
      }catch{ /* Use the local canvas fallback; never reload the page on failure. */ }
    }
    return fallbackSnapshot(width,height,scale);
  }
  function createPieces(width,height){
    const budget=width<700?240:480;
    const columns=Math.ceil(Math.sqrt(budget*width/height/2)),rows=Math.ceil(budget/(columns*2));
    const cellW=width/columns,cellH=height/rows,points=[],pieces=[];
    for(let row=0;row<=rows;row++){
      const line=[];
      for(let col=0;col<=columns;col++)line.push({
        x:col*cellW+(col>0&&col<columns?(Math.random()-.5)*cellW*.35:0),
        y:row*cellH+(row>0&&row<rows?(Math.random()-.5)*cellH*.35:0)
      });points.push(line);
    }
    function add(vertices){
      const left=Math.min(...vertices.map(p=>p.x)),top=Math.min(...vertices.map(p=>p.y));
      const right=Math.max(...vertices.map(p=>p.x)),bottom=Math.max(...vertices.map(p=>p.y));
      const cx=(left+right)/2,cy=(top+bottom)/2;
      pieces.push({vertices,left,top,width:right-left,height:bottom-top,cx,cy,
        dx:(cx-width/2)*.95+(Math.random()-.5)*100,dy:height*.5+Math.random()*height*.75,
        turn:(Math.random()-.5)*Math.PI*1.1,delay:Math.random()*360,duration:4400+Math.random()*1000});
    }
    for(let row=0;row<rows;row++)for(let col=0;col<columns;col++){
      const a=points[row][col],b=points[row][col+1],c=points[row+1][col],d=points[row+1][col+1];
      if((row+col)%2){add([a,b,c]);add([b,d,c]);}else{add([a,b,d]);add([a,d,c]);}
    }
    return pieces;
  }
  async function shatter(){
    if(document.hidden){stop();return;}
    if(reducedMotion.matches){later(blackThenHome,6000);return;}
    const width=document.documentElement.clientWidth,height=innerHeight;
    // Keep each of the two bitmaps below 1.5 megapixels, even on high-DPI iPhones.
    const scale=Math.min(devicePixelRatio||1,1.5,Math.sqrt(1500000/(width*height)));
    try{screenshot=await capturePage(width,height,scale);}catch{later(blackThenHome,6000);return;}
    if(stopped){releaseCanvas();return;}
    const canvas=document.createElement('canvas');canvas.className='glass-canvas';
    canvas.width=Math.max(1,Math.floor(width*scale));canvas.height=Math.max(1,Math.floor(height*scale));
    const ctx=canvas.getContext('2d');if(!ctx){later(blackThenHome,6000);return;}
    makeLayer();layer.append(canvas);hideOriginals();
    const pieces=createPieces(width,height),sourceScaleX=screenshot.width/width,sourceScaleY=screenshot.height/height;
    let startTime=null;
    function draw(now){
      if(stopped||!screenshot)return;
      if(startTime===null)startTime=now;
      const elapsed=now-startTime;
      ctx.setTransform(scale,0,0,scale,0,0);ctx.globalAlpha=1;
      ctx.fillStyle='#000';ctx.fillRect(0,0,width,height);
      for(const piece of pieces){
        const t=Math.max(0,Math.min(1,(elapsed-piece.delay)/piece.duration));
        if(t>=1)continue;
        const ease=1-(1-t)**2;
        ctx.save();ctx.globalAlpha=t<.6?1:(1-t)/.4;
        ctx.translate(piece.cx+piece.dx*ease,piece.cy+piece.dy*ease);
        ctx.rotate(piece.turn*ease);ctx.scale(1-.3*ease,1-.5*ease);
        ctx.beginPath();piece.vertices.forEach((p,i)=>{if(i)ctx.lineTo(p.x-piece.cx,p.y-piece.cy);else ctx.moveTo(p.x-piece.cx,p.y-piece.cy);});
        ctx.closePath();ctx.clip();
        // Blit only this small shard's source rectangle, not the entire screenshot.
        ctx.drawImage(screenshot,piece.left*sourceScaleX,piece.top*sourceScaleY,piece.width*sourceScaleX,piece.height*sourceScaleY,piece.left-piece.cx,piece.top-piece.cy,piece.width,piece.height);
        ctx.restore();
      }
      frameId=requestAnimationFrame(draw);
    }
    frameId=requestAnimationFrame(draw);later(blackThenHome,6000);
  }
  function start(){
    if(started||stopped)return;started=true;
    Promise.resolve(document.fonts?.ready).then(()=>{if(!stopped)later(shatter,4000);});
  }
  document.addEventListener('keydown',event=>{if(event.key==='Escape')stop();});
  document.addEventListener('pointerdown',event=>{if(event.target.closest('a,button,input'))stop();});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
  // iOS address-bar movement changes height, not layout width; let it continue.
  addEventListener('resize',()=>{if(Math.abs(document.documentElement.clientWidth-initialWidth)>8)stop();});
  addEventListener('pagehide',stop);reducedMotion.addEventListener('change',stop);
  if(document.readyState==='complete')start();else addEventListener('load',start,{once:true});
})();
