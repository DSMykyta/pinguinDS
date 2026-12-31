// Isolate the cleanup editor from Etalon's global header/table/textarea rules.
(() => {
  'use strict';
  const css = String.raw`
    :host { display:block; color:var(--pget-ink,#242428); font:14px/1.45 var(--pget-font,system-ui); color-scheme:light; }
    *,*::before,*::after { box-sizing:border-box; }
    .layout { display:grid; grid-template-rows:auto minmax(0,1fr) auto; width:100%; height:100%; min-width:0; min-height:0; padding:16px 24px 20px; gap:16px; background:var(--pget-surface,#fff); }
    .top { display:grid; grid-template-columns:minmax(0,1fr) auto; align-items:center; gap:12px; min-width:0; }
    h2 { margin:0; font:620 19px/1.35 var(--pget-font,system-ui); letter-spacing:-.025em; white-space:nowrap; text-overflow:ellipsis; overflow:hidden; outline:0; }
    .fields { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); grid-template-rows:minmax(0,1fr); gap:16px; min-width:0; min-height:0; }
    .column { display:grid; grid-template-rows:auto minmax(0,1fr) auto; gap:8px; min-height:0; min-width:0; }
    label { justify-self:start; font:600 12px/1.4 var(--pget-font,system-ui); color:var(--pget-muted,#62626c); background:var(--pget-selected,#f4f4f5); border-radius:8px; padding:3px 8px; }
    .field-surface { position:relative; min-width:0; min-height:0; display:grid; grid-template-rows:48px minmax(0,1fr) auto; isolation:isolate; border-radius:12px; overflow:hidden; border:1px solid #383c47; background:#1e2025; color:#e8eaf0; }
    .field-surface[data-pasting] textarea { opacity:.55; }
    .paste-overlay { position:absolute; inset:0; display:grid; place-items:center; z-index:1; background:rgb(36 36 40 / .13); border-radius:10px; overflow:hidden; cursor:progress; }
    .paste-overlay[hidden] { display:none; }
    .paste-shape { position:absolute; top:50%; left:50%; width:60px; height:60px; max-width:65%; max-height:65%; aspect-ratio:1; background:var(--pget-accent,#113855); pointer-events:none; animation:pget-loader-turn 2600ms linear infinite,pget-loader-morph 4200ms ease-in-out infinite; }
    @keyframes pget-loader-turn{from{transform:translate(-50%,-50%) rotate(0deg)}to{transform:translate(-50%,-50%) rotate(360deg)}}
    @keyframes pget-loader-morph{0%{clip-path:polygon(98% 50%, 97.08% 59.36%, 94.35% 68.37%, 89.91% 76.67%, 83.94% 83.94%, 76.67% 89.91%, 68.37% 94.35%, 59.36% 97.08%, 50% 98%, 40.64% 97.08%, 31.63% 94.35%, 23.33% 89.91%, 16.06% 83.94%, 10.09% 76.67%, 5.65% 68.37%, 2.92% 59.36%, 2% 50%, 2.92% 40.64%, 5.65% 31.63%, 10.09% 23.33%, 16.06% 16.06%, 23.33% 10.09%, 31.63% 5.65%, 40.64% 2.92%, 50% 2%, 59.36% 2.92%, 68.37% 5.65%, 76.67% 10.09%, 83.94% 16.06%, 89.91% 23.33%, 94.35% 31.63%, 97.08% 40.64%);}14%{clip-path:polygon(96% 50%, 95.52% 69.03%, 94.07% 77.38%, 91.64% 83.49%, 88.15% 88.15%, 83.49% 91.64%, 77.38% 94.07%, 69.03% 95.52%, 50% 96%, 30.97% 95.52%, 22.62% 94.07%, 16.51% 91.64%, 11.85% 88.15%, 8.36% 83.49%, 5.93% 77.38%, 4.48% 69.03%, 4% 50%, 4.48% 30.97%, 5.93% 22.62%, 8.36% 16.51%, 11.85% 11.85%, 16.51% 8.36%, 22.62% 5.93%, 30.97% 4.48%, 50% 4%, 69.03% 4.48%, 77.38% 5.93%, 83.49% 8.36%, 88.15% 11.85%, 91.64% 16.51%, 94.07% 22.62%, 95.52% 30.97%);}28%{clip-path:polygon(98% 50%, 93.06% 58.56%, 81.41% 63.01%, 70.04% 63.39%, 64.14% 64.14%, 63.39% 70.04%, 63.01% 81.41%, 58.56% 93.06%, 50% 98%, 41.44% 93.06%, 36.99% 81.41%, 36.61% 70.04%, 35.86% 64.14%, 29.96% 63.39%, 18.59% 63.01%, 6.94% 58.56%, 2% 50%, 6.94% 41.44%, 18.59% 36.99%, 29.96% 36.61%, 35.86% 35.86%, 36.61% 29.96%, 36.99% 18.59%, 41.44% 6.94%, 50% 2%, 58.56% 6.94%, 63.01% 18.59%, 63.39% 29.96%, 64.14% 35.86%, 70.04% 36.61%, 81.41% 36.99%, 93.06% 41.44%);}42%{clip-path:polygon(98% 50%, 92.72% 58.5%, 81.57% 63.08%, 73.44% 65.66%, 71.87% 71.87%, 72.2% 83.22%, 68.08% 93.64%, 59.04% 95.42%, 50% 88%, 44.21% 79.11%, 38.99% 76.57%, 29.97% 79.97%, 18.13% 81.87%, 10.25% 76.56%, 11.36% 66.01%, 18.18% 56.33%, 22% 50%, 18.18% 43.67%, 11.36% 33.99%, 10.25% 23.44%, 18.13% 18.13%, 29.97% 20.03%, 38.99% 23.43%, 44.21% 20.89%, 50% 12%, 59.04% 4.58%, 68.08% 6.36%, 72.2% 16.78%, 71.87% 28.13%, 73.44% 34.34%, 81.57% 36.92%, 92.72% 41.5%);}56%{clip-path:polygon(98% 50%, 89.81% 57.92%, 75.42% 60.53%, 70.71% 63.84%, 75.46% 75.46%, 76.16% 89.15%, 67.02% 91.1%, 56.13% 80.8%, 50% 74%, 43.87% 80.8%, 32.98% 91.1%, 23.84% 89.15%, 24.54% 75.46%, 29.29% 63.84%, 24.58% 60.53%, 10.19% 57.92%, 2% 50%, 10.19% 42.08%, 24.58% 39.47%, 29.29% 36.16%, 24.54% 24.54%, 23.84% 10.85%, 32.98% 8.9%, 43.87% 19.2%, 50% 26%, 56.13% 19.2%, 67.02% 8.9%, 76.16% 10.85%, 75.46% 24.54%, 70.71% 36.16%, 75.42% 39.47%, 89.81% 42.08%);}70%{clip-path:polygon(98% 50%, 96.76% 55.29%, 93.13% 63.12%, 87.41% 71.71%, 80.06% 80.06%, 71.71% 87.41%, 63.12% 93.13%, 55.29% 96.76%, 50% 98%, 44.71% 96.76%, 36.88% 93.13%, 28.29% 87.41%, 19.94% 80.06%, 12.59% 71.71%, 6.87% 63.12%, 3.24% 55.29%, 2% 50%, 3.24% 44.71%, 6.87% 36.88%, 12.59% 28.29%, 19.94% 19.94%, 28.29% 12.59%, 36.88% 6.87%, 44.71% 3.24%, 50% 2%, 55.29% 3.24%, 63.12% 6.87%, 71.71% 12.59%, 80.06% 19.94%, 87.41% 28.29%, 93.13% 36.88%, 96.76% 44.71%);}100%{clip-path:polygon(98% 50%, 97.08% 59.36%, 94.35% 68.37%, 89.91% 76.67%, 83.94% 83.94%, 76.67% 89.91%, 68.37% 94.35%, 59.36% 97.08%, 50% 98%, 40.64% 97.08%, 31.63% 94.35%, 23.33% 89.91%, 16.06% 83.94%, 10.09% 76.67%, 5.65% 68.37%, 2.92% 59.36%, 2% 50%, 2.92% 40.64%, 5.65% 31.63%, 10.09% 23.33%, 16.06% 16.06%, 23.33% 10.09%, 31.63% 5.65%, 40.64% 2.92%, 50% 2%, 59.36% 2.92%, 68.37% 5.65%, 76.67% 10.09%, 83.94% 16.06%, 89.91% 23.33%, 94.35% 31.63%, 97.08% 40.64%);}}
    .source-head { display:flex; align-items:center; padding:8px 12px 0; color:#e8eaf0; }
    .source-mode { display:inline-flex; align-items:center; justify-content:center; min-height:32px; border-radius:8px; padding:0 12px; background:#383c47; font:600 12px/1.25 var(--pget-font,system-ui); }
    .source-stats { padding:8px 16px 12px; color:#b7bdca; font-size:12px; font-variant-numeric:tabular-nums; }
    textarea { display:block; min-width:0; min-height:0; width:100%; height:100%; margin:0; padding:16px; resize:none; border:0; background:transparent; color:#e8eaf0; caret-color:#e8eaf0; font:13px/1.65 ui-monospace,SFMono-Regular,Consolas,monospace; text-align:start; white-space:pre-wrap; overflow-wrap:anywhere; overflow:auto; tab-size:2; outline:none; }
    .field-surface:focus-within { border-color:var(--pget-focus,#245677); }
    .field-surface:has(textarea[aria-invalid=true]) { border-color:#d35b65; background:#381d23; }
    .field-surface:has(textarea[aria-invalid=true]) :is(textarea,.source-head,.source-stats) { color:#ffe6e8; }
    .field-surface:has(textarea[aria-invalid=true]) .source-mode { background:#64333a; }
    textarea:disabled { opacity:.6; }
    button.pg-button { display:grid; place-items:center; width:100%; height:40px; min-height:40px; padding:8px 12px; margin:0; border:1px solid var(--pget-strong,#e3e3e6); border-radius:10px; background:var(--pget-surface,#fff); color:var(--pget-ink,#242428); font:600 13px/1.25 var(--pget-font,system-ui); cursor:pointer; transition:background-color 150ms ease,border-color 150ms ease; }
    button.pg-button:hover:not(:disabled) { background:var(--pget-hover,#f1f1f2); }
    button:focus-visible { outline:2px solid var(--pget-focus,#245677); outline-offset:2px; }
    button.pg-button:disabled { opacity:.45; cursor:default; }
    .bottom { display:grid; grid-template-rows:auto auto auto; gap:6px; min-width:0; }
    .status { margin:0; color:var(--pget-muted,#62626c); font-size:12px; overflow-wrap:anywhere; }
    .status:empty { display:none; }
    .status.validation { color:#b1343b; }
    button.close { width:auto; min-width:88px; }
    button.paste[data-pg-tone=secondary] { height:80px; min-height:80px; border-color:transparent; background:var(--pg-tone-secondary-soft,color-mix(in srgb,#007aff 10%,transparent)); color:var(--pg-tone-secondary-on-soft,#0053a6); }
    button.paste[data-pg-tone=secondary]:hover:not(:disabled) { background:color-mix(in srgb,var(--pg-tone-secondary-base,#007aff) 16%,transparent); }
    button.save[data-pg-tone=success] { height:48px; min-height:48px; border-color:transparent; background:var(--pg-tone-success-solid,#08714c); color:var(--pg-tone-success-on-solid,#fff); font-size:14px; }
    button.save[data-pg-tone=success]:hover:not(:disabled) { background:color-mix(in srgb,var(--pg-tone-success-solid,#08714c) 88%,black); }
    button.save[data-pg-tone=success]:is([data-language-error],[data-substance-error]) { opacity:1; color:var(--pget-error,#b1343b); background:var(--pget-soft,#f8f8f9); border-color:var(--pget-error,#b1343b); }
    @media(max-width:700px) { .layout { padding:12px; gap:12px; } .fields { gap:8px; } h2 { font-size:15px; } textarea { padding:10px; } }
    @media(prefers-reduced-motion:reduce) { button { transition:none!important; } .paste-shape { animation:none; transform:translate(-50%,-50%); border-radius:26%; } }
  `;
  function wrongLetters(html,lang){
    // Template content stays inert, and only displayed text is examined.
    const template=document.createElement('template');
    template.innerHTML=String(html);
    template.content.querySelectorAll('script,style,template,noscript').forEach(node=>node.remove());
    const text=(template.content.textContent||'').normalize('NFC');
    const forbidden=lang==='uk'?/[ыъэё]/giu:/[іїєґ]/giu;
    return [...new Set((text.match(forbidden)||[]).map(char=>char.toLowerCase()))];
  }
  function create(dialog,title,createClose){
    const host=document.createElement('div');
    host.className='pget-cleanup-host';
    for(const [prop,value] of Object.entries({position:'absolute',inset:'0',display:'block',width:'auto',height:'auto','min-width':'0','min-height':'0','max-width':'none','max-height':'none',margin:'0',padding:'0',overflow:'hidden','box-sizing':'border-box'}))host.style.setProperty(prop,value,'important');
    const shadow=host.attachShadow({mode:'open'});
    const style=document.createElement('style');style.textContent=css;
    const layout=document.createElement('div');layout.className='layout';
    const top=document.createElement('div');top.className='top';
    const heading=document.createElement('h2');heading.textContent=title;heading.tabIndex=-1;
    const right=createClose();right.className='pg-button close';right.textContent='Закрити';right.removeAttribute('title');top.append(heading,right);
    const body=document.createElement('div');body.className='fields';
    const fields=new Map(),pastes=new Map(),surfaces=new Map();
    const bottom=document.createElement('div');bottom.className='bottom';
    const status=document.createElement('p');status.className='status';status.setAttribute('role','status');status.textContent='Завантаження опису…';
    const save=document.createElement('button');save.type='button';save.className='pg-button save';save.dataset.pgTone='success';save.dataset.pgAppearance='solid';save.textContent='Зберегти';save.disabled=true;
    const validation=document.createElement('p');validation.className='status validation';validation.setAttribute('role','status');
    bottom.append(status,validation,save);
    for(const [lang,label] of [['uk','UA'],['ru','RU']]){
      const column=document.createElement('div');column.className='column';
      const caption=document.createElement('label');caption.textContent=label;caption.htmlFor='cleanup-'+label;
      const field=document.createElement('textarea');field.id=caption.htmlFor;field.lang=lang;field.spellcheck=false;field.disabled=true;field.setAttribute('aria-label',label+' — HTML');
      const paste=document.createElement('button');paste.type='button';paste.className='pg-button paste';paste.dataset.pgTone='secondary';paste.dataset.pgAppearance='soft';paste.textContent='Вставити '+label;paste.disabled=true;
      const surface=document.createElement('div');surface.className='field-surface';
      const overlay=document.createElement('div');overlay.className='paste-overlay';overlay.hidden=true;overlay.setAttribute('role','status');overlay.setAttribute('aria-label','Вставлення '+label+'…');
      const shape=document.createElement('span');shape.className='paste-shape';shape.setAttribute('aria-hidden','true');overlay.append(shape);
      const header=document.createElement('div');header.className='source-head';
      const mode=document.createElement('span');mode.className='source-mode';mode.textContent='HTML';header.append(mode);
      const stats=document.createElement('div');stats.className='source-stats';stats.setAttribute('aria-label','Статистика тексту');
      surface.append(header,field,stats,overlay);surfaces.set(lang,{surface,overlay,stats});
      fields.set(lang,field);pastes.set(lang,paste);column.append(caption,surface,paste);body.append(column);
    }
    layout.append(top,body,bottom);shadow.append(style,layout);
    globalThis.PGETMiniButton?.mount(shadow);
    // aria-labelledby cannot cross the shadow boundary reliably; use the title as the dialog label.
    dialog.removeAttribute('aria-labelledby');dialog.setAttribute('aria-label',title);dialog.append(host);
    function setPasting(lang,busy){
      for(const [key,{surface,overlay}] of surfaces){
        const on=key===lang&&busy;
        surface.toggleAttribute('data-pasting',on);
        fields.get(key).setAttribute('aria-busy',String(on));
        overlay.hidden=!on;
      }
    }
    function setFieldStats(lang,text){const node=surfaces.get(lang)?.stats;if(node&&node.textContent!==text)node.textContent=text;}
    return {host,shadow,heading,right,fields,pastes,status,validation,save,setPasting,setFieldStats};
  }
  globalThis.PGETTextCleanupUI=Object.freeze({create,wrongLetters});
})();
