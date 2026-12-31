// pinguin ET floating menu: isolated from Etalon CSS, no browser-popup background.
(() => {
  'use strict';
  if(window!==window.top)return;
  const host=document.createElement('div'); host.id='pinguin-et-menu';
  const shadow=host.attachShadow({mode:'open'});
  const style=document.createElement('style');style.textContent="/* Adaptation of Pinguin V5 work: tokens, menu, list-item and checkbox. */\n:host{color-scheme:light;--pg-font-family-base:Inter,-apple-system,BlinkMacSystemFont,'Segoe UI',system-ui,sans-serif;--pg-color-surface:#fff;--pg-color-text-primary:#242428;--pg-color-text-secondary:#62626c;--pg-color-text-muted:#85858e;--pg-color-border:#e9e9ec;--pg-color-border-strong:#e3e3e6;--pg-color-hover:#f1f1f2;--pg-color-selected:#f4f4f5;--pg-color-accent:#113855;--pg-color-focus:#245677;--pg-color-dialog-action-text:#fff;--pg-color-shadow:rgb(26 29 36 / .09);--pg-radius-md:12px;--pg-compact-control-size:32px;--pg-checkbox-box-size:24px;--pg-duration-fast:150ms}\n\n:host{all:initial;color:var(--pg-color-text-primary);font:13px/1.4 var(--pg-font-family-base);position:fixed;inset:0;z-index:2147483647;pointer-events:none}\n*{box-sizing:border-box}[hidden]{display:none!important}\n.menu-layout{position:fixed;right:12px;top:12px;display:flex;align-items:flex-start;gap:4px;pointer-events:none;max-width:calc(100vw - 24px)}\n.pg-menu__panel{pointer-events:auto;display:grid;gap:2px;min-width:0;padding:5px;border:1px solid var(--pg-color-border-strong);border-radius:var(--pg-radius-md);background:var(--pg-color-surface);box-shadow:0 8px 20px var(--pg-color-shadow)}\n#home{width:232px;flex:0 0 232px;order:2}\n#settings{order:1;width:302px;max-width:calc(100vw - 260px);margin-top:var(--sub-top,0px);max-height:min(520px,calc(100vh - 78px));overflow:auto;overscroll-behavior:contain;scrollbar-width:thin}\nheader{display:flex;justify-content:space-between;align-items:center;padding:0 9px 3px;border-bottom:1px solid var(--pg-color-border);margin-bottom:3px}\n/* Pinguin V5 work src/shell/sidebar/sidebar.css .pg-sidebar__brand */\n.brand{display:flex;align-items:center;min-width:0;height:40px;white-space:nowrap;font-size:15px;letter-spacing:-.03em;font-weight:620;gap:4px;margin:0}.brand span{font-weight:450;letter-spacing:0}.version{font-size:11px;color:var(--pg-color-text-muted)}\n.pg-menu__item{display:flex;align-items:center;gap:8px;min-height:32px;width:100%;padding:6px 8px;border:0;border-radius:8px;background:transparent;color:inherit;font:inherit;text-align:left;cursor:pointer}.pg-menu__item:hover:not(:disabled),.pg-menu__item[aria-expanded=true]{background:var(--pg-color-hover)}.pg-menu__item:disabled{opacity:.5;cursor:default}.pg-menu__item:focus-visible{outline:2px solid var(--pg-color-focus);outline-offset:-2px}.pg-menu__item svg{width:16px;height:16px;flex:0 0 16px;fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}.pg-menu__item .knob{fill:var(--pg-color-surface)}.pg-menu__sub-arrow{margin-left:auto;color:var(--pg-color-text-muted)}\n#fields{display:grid;gap:2px}.field-row{position:relative;display:flex;align-items:center;gap:8px;min-height:32px;padding:0 6px;border-radius:8px;cursor:pointer}.field-row:hover{background:var(--pg-color-hover)}.field-row input{position:absolute;width:1px;height:1px;clip-path:inset(50%);overflow:hidden}.pg-checkbox__box{display:grid;place-items:center;flex:0 0 var(--pg-checkbox-box-size);width:var(--pg-checkbox-box-size);height:var(--pg-checkbox-box-size);border:1px solid var(--pg-color-border-strong);border-radius:5px;background:var(--pg-color-surface);transition:border-radius var(--pg-duration-fast),background-color var(--pg-duration-fast)}.pg-checkbox__box::after{content:'';width:6px;height:11px;border:solid var(--pg-color-dialog-action-text);border-width:0 2px 2px 0;transform:translateY(-1px) rotate(45deg);opacity:0}.field-row input:checked+.pg-checkbox__box{background:var(--pg-color-accent);border-color:var(--pg-color-accent);border-radius:50%}.field-row input:checked+.pg-checkbox__box::after{opacity:1}.field-row input:focus-visible+.pg-checkbox__box{outline:2px solid var(--pg-color-focus);outline-offset:2px}.field-row:has(input:disabled){opacity:.5;cursor:default}\n@media(max-width:560px){.menu-layout{flex-direction:column;right:8px;top:8px}.menu-layout #home{order:0;flex:auto}.menu-layout #settings{margin-top:0;width:302px;max-width:calc(100vw - 16px);max-height:calc(100vh - 104px)}}\n@media(prefers-reduced-motion:reduce){.pg-checkbox__box{transition:none}}\n";
  const template=document.createElement('template');template.innerHTML="<main class=\"menu-layout\" hidden><section id=\"home\" class=\"pg-menu__panel\" aria-label=\"pinguin ET\"><header><h1 class=\"brand\">pinguin <span>ET</span></h1><span id=\"menu-version\" class=\"version\"></span></header><button id=\"shell-toggle\" class=\"pg-menu__item\" type=\"button\"><span>Зрабіть красіва</span><span id=\"shell-state\" class=\"version\" style=\"margin-left:auto\"></span></button><button id=\"open-settings\" class=\"pg-menu__item\" type=\"button\" aria-expanded=\"false\" aria-controls=\"settings\"><svg viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path d=\"M4 6h16M4 12h16M4 18h16\"/><circle cx=\"8\" cy=\"6\" r=\"2\" class=\"knob\"/><circle cx=\"16\" cy=\"12\" r=\"2\" class=\"knob\"/><circle cx=\"10\" cy=\"18\" r=\"2\" class=\"knob\"/></svg><span>Приховування полів</span><svg class=\"pg-menu__sub-arrow\" viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path d=\"m15 18-6-6 6-6\"/></svg></button></section><section id=\"settings\" class=\"pg-menu__panel\" aria-label=\"Познач поля, які потрібно приховати\" hidden><div id=\"fields\"></div></section></main>";
  shadow.append(style,template.content.cloneNode(true)); document.documentElement.append(host);
  const $=id=>shadow.getElementById(id);
  const menu=shadow.querySelector('main'), open=$('open-settings'),home=$('home'),settings=$('settings');
  const inputs=new Map();let graceTimer=null,request=0;
  $('menu-version').textContent=chrome.runtime.getManifest().version;
  function shellState(){ const enabled=Boolean(globalThis.PGETShell?.enabled); $('shell-toggle').firstElementChild.textContent=enabled?'зделать скучана':'Зрабіть красіва'; $('shell-state').textContent=enabled?'Увімкнено':'Вимкнено'; }
  $('shell-toggle').addEventListener('click',()=>{globalThis.PGETShell?.toggle();shellState();});shellState();
  const cleanup=document.createElement('button');cleanup.type='button';cleanup.className='pg-menu__item';
  const cleanupLabel=document.createElement('span');cleanupLabel.textContent='Очистка текстів';
  const cleanupState=document.createElement('span');cleanupState.className='version';cleanupState.style.marginLeft='auto';
  cleanup.append(cleanupLabel,cleanupState);home.insertBefore(cleanup,open);
  function cleanupStatus(){const mode=globalThis.PGETTextCleanup;const on=Boolean(mode?.enabled);cleanupState.textContent=on?'Увімкнено':'Вимкнено';cleanup.setAttribute('aria-pressed',String(on));cleanup.disabled=!mode||(!on&&!mode.isProductPage());}
  cleanup.addEventListener('click',()=>{globalThis.PGETTextCleanup?.toggle();shellState();cleanupStatus();closeMenu();});
  const cancelGrace=()=>{clearTimeout(graceTimer);graceTimer=null;};
  function draw(result){
    const fields=new Map((result?.fields||[]).map(f=>[f.id,f]));
    for(const f of PG_ET_FIELDS){const input=inputs.get(f.id),actual=fields.get(f.id);input.checked=actual?.hidden??f.hidden;input.disabled=!actual?.found;}
    open.title=result?.fields?'Позначені поля приховані':'Відкрий форму варіанта товару';
  }
  async function send(query){
    const seq=++request;
    try{const result=await chrome.runtime.sendMessage({type:'pget-relay',query});if(seq===request)draw(result);}
    catch{if(seq===request)draw(null);}
  }
  for(const f of PG_ET_FIELDS){
    const row=document.createElement('label');row.className='field-row';
    const input=document.createElement('input');input.type='checkbox';input.checked=f.hidden;input.disabled=true;
    const box=document.createElement('span');box.className='pg-checkbox__box';box.setAttribute('aria-hidden','true');
    const text=document.createElement('span');text.textContent=f.label;
    row.append(input,box,text);$('fields').append(row);inputs.set(f.id,input);
    input.addEventListener('change',()=>send({type:'pget-field',id:f.id,hidden:input.checked}));
  }
  function openSubmenu(focus=false){
    cancelGrace();settings.style.setProperty('--sub-top',`${Math.round(open.getBoundingClientRect().top-home.getBoundingClientRect().top)}px`);
    settings.hidden=false;open.setAttribute('aria-expanded','true');
    send({type:'pget-status'});
    if(focus)settings.querySelector('input:not(:disabled)')?.focus();
  }
  function closeSubmenu(focus=false){cancelGrace();settings.hidden=true;open.setAttribute('aria-expanded','false');if(focus)open.focus();}
  function closeMenu(){closeSubmenu();menu.hidden=true;}
  function scheduleClose(){cancelGrace();if(settings.hidden)return;graceTimer=setTimeout(()=>{if(!open.matches(':hover')&&!settings.matches(':hover'))closeSubmenu();},220);}
  open.addEventListener('pointerenter',e=>{if(['mouse','pen'].includes(e.pointerType))openSubmenu();});open.addEventListener('pointerleave',scheduleClose);
  settings.addEventListener('pointerenter',cancelGrace);settings.addEventListener('pointerleave',scheduleClose);
  open.addEventListener('click',e=>openSubmenu(e.detail===0));
  open.addEventListener('keydown',e=>{if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();openSubmenu(true);}});
  document.addEventListener('pointerdown',e=>{if(!menu.hidden&&!e.composedPath().includes(host))closeMenu();},true);
  document.addEventListener('keydown',e=>{if(menu.hidden)return;if(e.key==='Escape'){e.preventDefault();e.stopPropagation();if(!settings.hidden)closeSubmenu(true);else closeMenu();}},true);
  chrome.runtime.onMessage.addListener((message,sender)=>{if(sender.id!==chrome.runtime.id||message?.type!=='pget-menu-toggle')return;if(menu.hidden){shellState();cleanupStatus();menu.hidden=false;send({type:'pget-status'});}else closeMenu();});
})();
