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
