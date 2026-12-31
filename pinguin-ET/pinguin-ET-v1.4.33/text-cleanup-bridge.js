// MAIN world — observe exactly one native description section save.
(() => {
  'use strict';
  const root=document.documentElement;
  const selector='button[data-action$="-save"],button[onclick*="saveSection("],button[onclick*="saveCloseSection("]';
  document.addEventListener('pget-cleanup-save-request',event=>{
    const source=event.target;
    if(!root.hasAttribute('data-pget-text-cleanup')||!(source instanceof HTMLButtonElement)||
       !source.matches(selector)||source.disabled||!source.closest('.pget-row-editor[data-pget-cleanup-editor][open]'))return;
    const section=source.closest('[data-type="form"][data-href]');
    const main=source.closest('form.groups');
    const args=new URLSearchParams((main?.getAttribute('action')||'').split('/p/run/').at(-1));
    const isMain=Boolean(main&&source.matches('button[data-action="row-edit-save"][type="submit"]')&&args.get('a[name]')==='rowSave'&&args.get('a[action]')==='update'&&args.get('a[table]')==='article');
    const group=isMain?main:section;
    if(!group||(!isMain&&(group.matches('form.groups')||group.querySelectorAll('textarea[data-l]').length!==2)))return;
    event.preventDefault();
    let done=false,started=0;
    const reply=(ok,message)=>{
      if(done)return;done=true;
      source.dispatchEvent(new CustomEvent('pget-cleanup-save-result',{detail:JSON.stringify({ok,message})}));
    };
    if(globalThis.PGETProductValidation && !globalThis.PGETProductValidation.allow(group)){
      reply(false,'Збереження заблоковано: заборонені речовини.');return;
    }
    if(typeof ajax==='undefined'||typeof ajax.start!=='function'){
      reply(false,'Штатний механізм збереження Еталону недоступний.');return;
    }
    const original=ajax.start;
    const wrapped=function(...args){
      const promise=original.apply(this,args);
      if(args[1]===source||args[1]===group){
        started++;
        Promise.resolve(promise).then(raw=>{
          // Native callbacks are attached during the synchronous click.
          // Wait until they run, then decide whether it is safe to close.
          queueMicrotask(()=>{
            try{
              const response=typeof raw==='string'?JSON.parse(raw):raw;
              const value=response?.info?.success;
              const ok=started===1&&(value===true||value===1||value==='1'||value==='true');
              reply(ok,typeof response?.info?.text==='string'?response.info.text:'');
            }catch{reply(false,'Не вдалося перевірити відповідь Еталону.');}
          });
        },()=>reply(false,'Запит Еталону завершився помилкою.'));
      }
      return promise;
    };
    try{
      ajax.start=wrapped;
      if(ajax.start!==wrapped){reply(false,'Не вдалося підключити штатне збереження.');return;}
      const handler=(source.getAttribute('onclick')||'').trim();
      if(isMain){
        if(typeof form==='undefined'||typeof form.go!=='function'){reply(false,'Штатне збереження товару недоступне.');return;}
        form.go(main);
      }else if(/^(?:return\s+)?runTools\.(?:saveSection|saveCloseSection)\(\s*this(?:\s*,\s*false)?\s*\)\s*;?$/u.test(handler)){
        if(typeof runTools==='undefined'||typeof runTools.saveSection!=='function'){reply(false,'Штатна секція збереження недоступна.');return;}
        runTools.saveSection(source,false);
      }else{
        // Other supported native section-only save buttons.
        source.click();
      }
    }catch{reply(false,'Штатне збереження не виконано.');}
    finally{if(ajax.start===wrapped)ajax.start=original;}
    if(started===0)reply(false,'Еталон не розпочав збереження. Перевірте валідацію.');
  },true);
})();
