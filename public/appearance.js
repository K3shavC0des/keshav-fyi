(()=>{
 const root=document.documentElement;root.dataset.theme='dark';const footer=document.querySelector('footer');if(!footer)return;
 const node=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
 const trigger=node('button','appearance-trigger');trigger.setAttribute('aria-label','Appearance');trigger.title='Appearance';trigger.innerHTML='<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><circle cx="12" cy="12" r="8"/><path d="M12 4a8 8 0 0 1 0 16Z" fill="currentColor" stroke="none"/></svg>';trigger.type='button';trigger.setAttribute('aria-haspopup','dialog');trigger.setAttribute('aria-controls','appearance-settings');document.body.append(trigger);
 const dialog=node('dialog','appearance-dialog');dialog.id='appearance-settings';dialog.setAttribute('aria-labelledby','appearance-title');
 const top=node('div','appearance-top'),title=node('h2','','Appearance');title.id='appearance-title';const close=node('button','appearance-close','×');close.type='button';close.setAttribute('aria-label','Close appearance settings');top.append(title,close);
 const subtitle=node('p','appearance-description','Choose a background for this page.'),fieldset=node('fieldset','appearance-options');fieldset.append(node('legend','appearance-legend','Theme'));
 for(const [value,label]of [['dark','Dark'],['light','Light']]){const option=node('label','appearance-option');const radio=node('input');radio.type='radio';radio.name='page-appearance';radio.value=value;radio.checked=value==='dark';radio.addEventListener('change',()=>{if(radio.checked)root.dataset.theme=value;});option.append(radio,node('span','',label));fieldset.append(option);}
 dialog.append(top,subtitle,fieldset,node('p','appearance-note','New pages open in dark mode.'));document.body.append(dialog);
 trigger.addEventListener('click',()=>{dialog.querySelector(`input[value="${root.dataset.theme==='light'?'light':'dark'}"]`).checked=true;dialog.showModal();close.focus();});close.addEventListener('click',()=>dialog.close());
 dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();}});dialog.addEventListener('close',()=>trigger.focus());
 dialog.addEventListener('keydown',e=>{if(e.key!=='Tab')return;const checked=dialog.querySelector('input:checked');if(e.shiftKey&&document.activeElement===close){e.preventDefault();checked.focus();}else if(!e.shiftKey&&document.activeElement===checked){e.preventDefault();close.focus();}});
})();

// Refresh history visits instead of displaying an old browser snapshot.
(()=>{
 let refreshing=false;
 window.addEventListener('pageshow',event=>{
  const navigation=performance.getEntriesByType('navigation')[0];
  if(!refreshing&&(event.persisted||navigation?.type==='back_forward')){
   refreshing=true;
   window.location.reload();
  }
 });
})();
