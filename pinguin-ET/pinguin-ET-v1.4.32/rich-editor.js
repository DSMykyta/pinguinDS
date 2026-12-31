// Pinguin V6 mode-switch/disclosure and native Pell formatting. Material Symbols from Work UI.
(() => {
  'use strict';
  const icons={"file-text": "<path d=\"M360-240h240q17 0 28.5-11.5T640-280q0-17-11.5-28.5T600-320H360q-17 0-28.5 11.5T320-280q0 17 11.5 28.5T360-240Zm0-160h240q17 0 28.5-11.5T640-440q0-17-11.5-28.5T600-480H360q-17 0-28.5 11.5T320-440q0 17 11.5 28.5T360-400ZM240-80q-33 0-56.5-23.5T160-160v-640q0-33 23.5-56.5T240-880h287q16 0 30.5 6t25.5 17l194 194q11 11 17 25.5t6 30.5v447q0 33-23.5 56.5T720-80H240Zm280-560v-160H240v640h480v-440H560q-17 0-28.5-11.5T520-640ZM240-800v200-200 640-640Z\"/>", "code": "<path d=\"m193-479 155 155q11 11 11 28t-11 28q-11 11-28 11t-28-11L108-452q-6-6-8.5-13T97-480q0-8 2.5-15t8.5-13l184-184q12-12 28.5-12t28.5 12q12 12 12 28.5T349-635L193-479Zm574-2L612-636q-11-11-11-28t11-28q11-11 28-11t28 11l184 184q6 6 8.5 13t2.5 15q0 8-2.5 15t-8.5 13L668-268q-12 12-28 11.5T612-269q-12-12-12-28.5t12-28.5l155-155Z\"/>", "expand-more": "<path d=\"M480-362q-8 0-15-2.5t-13-8.5L268-557q-11-11-11-28t11-28q11-11 28-11t28 11l156 156 156-156q11-11 28-11t28 11q11 11 11 28t-11 28L508-373q-6 6-13 8.5t-15 2.5Z\"/>", "format-bold": "<path d=\"M352-200q-33 0-56.5-23.5T272-280v-400q0-33 23.5-56.5T352-760h141q65 0 120 40t55 111q0 51-23 78.5T602-491q25 11 55.5 41t30.5 90q0 89-65 124.5T501-200H352Zm41-112h104q48 0 58.5-24.5T566-372q0-11-10.5-35.5T494-432H393v120Zm0-228h93q33 0 48-17t15-38q0-24-17-39t-44-15h-95v109Z\"/>", "format-italic": "<path d=\"M250-200q-21 0-35.5-14.5T200-250q0-21 14.5-35.5T250-300h110l120-360H370q-21 0-35.5-14.5T320-710q0-21 14.5-35.5T370-760h300q21 0 35.5 14.5T720-710q0 21-14.5 35.5T670-660h-90L460-300h90q21 0 35.5 14.5T600-250q0 21-14.5 35.5T550-200H250Z\"/>", "format-list-bulleted": "<path d=\"M400-200q-17 0-28.5-11.5T360-240q0-17 11.5-28.5T400-280h400q17 0 28.5 11.5T840-240q0 17-11.5 28.5T800-200H400Zm0-240q-17 0-28.5-11.5T360-480q0-17 11.5-28.5T400-520h400q17 0 28.5 11.5T840-480q0 17-11.5 28.5T800-440H400Zm0-240q-17 0-28.5-11.5T360-720q0-17 11.5-28.5T400-760h400q17 0 28.5 11.5T840-720q0 17-11.5 28.5T800-680H400ZM200-160q-33 0-56.5-23.5T120-240q0-33 23.5-56.5T200-320q33 0 56.5 23.5T280-240q0 33-23.5 56.5T200-160Zm0-240q-33 0-56.5-23.5T120-480q0-33 23.5-56.5T200-560q33 0 56.5 23.5T280-480q0 33-23.5 56.5T200-400Zm0-240q-33 0-56.5-23.5T120-720q0-33 23.5-56.5T200-800q33 0 56.5 23.5T280-720q0 33-23.5 56.5T200-640Z\"/>", "format-list-numbered": "<path d=\"M150-80q-13 0-21.5-8.5T120-110q0-13 8.5-21.5T150-140h70v-30h-30q-13 0-21.5-8.5T160-200q0-13 8.5-21.5T190-230h30v-30h-70q-13 0-21.5-8.5T120-290q0-13 8.5-21.5T150-320h90q17 0 28.5 11.5T280-280v40q0 17-11.5 28.5T240-200q17 0 28.5 11.5T280-160v40q0 17-11.5 28.5T240-80h-90Zm0-280q-13 0-21.5-8.5T120-390v-80q0-17 11.5-28.5T160-510h60v-30h-70q-13 0-21.5-8.5T120-570q0-13 8.5-21.5T150-600h90q17 0 28.5 11.5T280-560v70q0 17-11.5 28.5T240-450h-60v30h70q13 0 21.5 8.5T280-390q0 13-8.5 21.5T250-360H150Zm60-280q-13 0-21.5-8.5T180-670v-150h-30q-13 0-21.5-8.5T120-850q0-13 8.5-21.5T150-880h60q13 0 21.5 8.5T240-850v180q0 13-8.5 21.5T210-640Zm190 440q-17 0-28.5-11.5T360-240q0-17 11.5-28.5T400-280h400q17 0 28.5 11.5T840-240q0 17-11.5 28.5T800-200H400Zm0-240q-17 0-28.5-11.5T360-480q0-17 11.5-28.5T400-520h400q17 0 28.5 11.5T840-480q0 17-11.5 28.5T800-440H400Zm0-240q-17 0-28.5-11.5T360-720q0-17 11.5-28.5T400-760h400q17 0 28.5 11.5T840-720q0 17-11.5 28.5T800-680H400Z\"/>", "format-paragraph": "<path d=\"M400-160q-17 0-28.5-11.5T360-200v-200q-83 0-141.5-58.5T160-600q0-83 58.5-141.5T360-800h320q17 0 28.5 11.5T720-760q0 17-11.5 28.5T680-720h-40v520q0 17-11.5 28.5T600-160q-17 0-28.5-11.5T560-200v-520H440v520q0 17-11.5 28.5T400-160Z\"/>", "format-h2": "<path d=\"M160-280q-17 0-28.5-11.5T120-320v-320q0-17 11.5-28.5T160-680q17 0 28.5 11.5T200-640v120h160v-120q0-17 11.5-28.5T400-680q17 0 28.5 11.5T440-640v320q0 17-11.5 28.5T400-280q-17 0-28.5-11.5T360-320v-120H200v120q0 17-11.5 28.5T160-280Zm400 0q-17 0-28.5-11.5T520-320v-120q0-33 23.5-56.5T600-520h160v-80H560q-17 0-28.5-11.5T520-640q0-17 11.5-28.5T560-680h200q33 0 56.5 23.5T840-600v80q0 33-23.5 56.5T760-440H600v80h200q17 0 28.5 11.5T840-320q0 17-11.5 28.5T800-280H560Z\"/>", "format-h3": "<path d=\"M160-280q-17 0-28.5-11.5T120-320v-320q0-17 11.5-28.5T160-680q17 0 28.5 11.5T200-640v120h160v-120q0-17 11.5-28.5T400-680q17 0 28.5 11.5T440-640v320q0 17-11.5 28.5T400-280q-17 0-28.5-11.5T360-320v-120H200v120q0 17-11.5 28.5T160-280Zm400 0q-17 0-28.5-11.5T520-320q0-17 11.5-28.5T560-360h200v-80H640q-17 0-28.5-11.5T600-480q0-17 11.5-28.5T640-520h120v-80H560q-17 0-28.5-11.5T520-640q0-17 11.5-28.5T560-680h200q33 0 56.5 23.5T840-600v240q0 33-23.5 56.5T760-280H560Z\"/>"};
  const policy=globalThis.PGETProductSubstances;
  const mounted=new WeakMap();
  function glyph(name){
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.setAttribute('viewBox','0 -960 960 960');svg.setAttribute('aria-hidden','true');
    svg.innerHTML=icons[name]||'';return svg;
  }
  function button(label,icon){
    const node=document.createElement('button');node.type='button';node.title=label;node.setAttribute('aria-label',label);
    node.append(glyph(icon));return node;
  }
  function set(node,key,val){if(node.getAttribute(key)!==val)node.setAttribute(key,val);}
  function mount(pell){
    const source=pell.nextElementSibling,bar=pell.querySelector('.pell-actionbar'),content=pell.querySelector('.pell-content');
    const line=pell.closest('.line');
    if(!source?.matches('textarea')||!bar||!content||!line||!policy.productRoot(source)||mounted.has(pell))return;
    const actions=[...bar.querySelectorAll('button')];
    const code=actions.find(b=>/^code$/i.test(b.title))||actions.find(b=>b.textContent.trim()==='C');
    if(!code)return;
    // Keep the native textarea and Pell in their original line and sibling order.
    // Native translation, formatting, serialization and save paths stay intact.
    line.setAttribute('data-pget-rich-line','');pell.setAttribute('data-pget-rich-pell','');
    source.setAttribute('data-pget-rich-source','');bar.setAttribute('data-pget-rich-toolbar','');
    code.setAttribute('data-pget-rich-native-code','');
    const mode=document.createElement('div');mode.className='pget-rich-mode';mode.setAttribute('role','group');mode.setAttribute('aria-label','Режим текстового редактора');
    const visual=button('Редактор','file-text'),html=button('HTML','code'),toggle=button('Форматування','expand-more');
    toggle.className='pget-rich-disclosure';toggle.setAttribute('aria-expanded','false');
    mode.append(visual,html);bar.prepend(mode,toggle);
    const tools=actions.filter(b=>b!==code);
    const translations=[['Абзац',null],['Напівжирний','format-bold'],['Курсив','format-italic'],['Заголовок 2',null],['Заголовок 3',null],['Маркований список','format-list-bulleted'],['Нумерований список','format-list-numbered'],['Посилання','link']];
    // Verified actions order from native editorPellInit. Only change visuals; retain native listeners.
    if(tools.length===translations.length)tools.forEach((b,i)=>{
      const [label,icon]=translations[i];b.title=label;b.setAttribute('aria-label',label);
      if(icon&&icons[icon])b.replaceChildren(glyph(icon));
    });
    tools.forEach(b=>b.setAttribute('data-pget-rich-tool',''));
    const footer=document.createElement('div');footer.className='pget-rich-stats';footer.setAttribute('aria-label','Статистика тексту');source.after(footer);
    let expanded=false,lastValue=null,lastStats='';
    function codeMode(){return !source.classList.contains('displayNone');}
    function sync(){
      const isCode=codeMode();
      set(line,'data-pget-rich-mode',isCode?'html':'editor');set(line,'data-pget-rich-expanded',String(expanded));
      set(visual,'aria-pressed',String(!isCode));set(html,'aria-pressed',String(isCode));set(toggle,'aria-expanded',String(expanded));
      toggle.hidden=isCode;
      if(lastValue!==source.value){lastValue=source.value;lastStats=policy.stats(lastValue);}
      const hits=source.getAttribute('data-pget-banned-invalid');
      const text=hits?'Заборонена речовина: '+hits+' · '+lastStats:lastStats;
      if(footer.textContent!==text)footer.textContent=text;
    }
    function switchMode(nextCode){
      if(codeMode()!==nextCode){
        // Native callback ignores an empty source; explicitly clear only in that case.
        if(!nextCode&&!source.value)content.textContent='';
        code.click();
      }
      sync();(nextCode?source:content).focus();
    }
    visual.addEventListener('click',()=>switchMode(false));html.addEventListener('click',()=>switchMode(true));
    toggle.addEventListener('click',()=>{expanded=!expanded;sync();});
    content.addEventListener('input',()=>queueMicrotask(sync));
    source.addEventListener('input',sync);
    const observer=new MutationObserver(sync);
    observer.observe(source,{attributes:true,attributeFilter:['class','data-pget-banned-invalid','value']});
    observer.observe(content,{childList:true,characterData:true,subtree:true});
    mounted.set(pell,{sync,observer});sync();
  }
  let queued=false;
  function scan(){
    queued=false;
    for(const pell of document.querySelectorAll('.pell')){
      mount(pell);mounted.get(pell)?.sync();
    }
  }
  function schedule(){if(!queued){queued=true;requestAnimationFrame(scan);}}
  new MutationObserver(schedule).observe(document.documentElement,{childList:true,subtree:true,attributes:true,attributeFilter:['class','data-pget-banned-invalid']});
  setInterval(()=>{if(document.querySelector('.pell'))schedule();},900);
  schedule();
})();
