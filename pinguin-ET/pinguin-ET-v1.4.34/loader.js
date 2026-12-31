/* Observe native tools.work state, without modifying native network or form handlers. */
(()=>{
'use strict';
const root=document.documentElement, overlays=new Map();let frame=0;
const active=()=>root.hasAttribute('data-pget-shell')||root.hasAttribute('data-pget-controls')||root.hasAttribute('data-pget-login');
function schedule(){if(!frame)frame=requestAnimationFrame(sync);}
function mount(target){
 const node=document.createElement('div');node.setAttribute('data-pget-busy-overlay','');node.setAttribute('role','status');node.setAttribute('aria-label','Завантаження');
 const shape=document.createElement('span');shape.setAttribute('data-pget-busy-shape','');shape.setAttribute('aria-hidden','true');node.append(shape);
 // A modal in the browser top layer must own its own busy surface.
 const dialog=target===root||target===document.body?[...document.querySelectorAll('dialog[open]')].pop():target.closest('dialog[open]');
 (dialog||document.body||root).append(node);overlays.set(target,node);return node;
}
function sync(){
 frame=0;
 const global=root.classList.contains('work')||document.body?.classList.contains('work');
 const targets=active()?(global?[root]:[...document.querySelectorAll('.work')].filter(el=>!el.parentElement?.closest('.work'))):[];
 const wanted=new Set(targets);
 for(const [target,node] of overlays)if(!wanted.has(target)||!node.isConnected){node.remove();overlays.delete(target);}
 for(const target of targets){
  const rect=target===root?{left:0,top:0,right:innerWidth,bottom:innerHeight}:target.getBoundingClientRect();
  const l=Math.max(0,rect.left),t=Math.max(0,rect.top),r=Math.min(innerWidth,rect.right),b=Math.min(innerHeight,rect.bottom);
  if(r<=l||b<=t){overlays.get(target)?.remove();overlays.delete(target);continue;}
  const node=overlays.get(target)||mount(target);const w=r-l,h=b-t;const size=Math.min(60,Math.max(12,Math.min(w,h)*.65));
  for(const [key,value] of Object.entries({left:l,top:t,width:w,height:h,size})){
   const name='--pget-busy-'+key,next=value+'px';if(node.style.getPropertyValue(name)!==next)node.style.setProperty(name,next);
  }
 }
 if(overlays.size)schedule();
}
new MutationObserver(records=>{
 if(records.some(r=>r.type==='childList'||r.attributeName!=='class'||r.target.classList?.contains('work')||/(^|\s)work(\s|$)/.test(r.oldValue||'')))schedule();
}).observe(root,{subtree:true,childList:true,attributes:true,attributeOldValue:true,attributeFilter:['class','data-pget-shell','data-pget-controls','data-pget-login']});
window.addEventListener('resize',schedule);window.addEventListener('scroll',schedule,true);schedule();
})();
