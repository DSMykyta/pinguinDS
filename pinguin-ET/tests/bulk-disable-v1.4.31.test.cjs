// Deterministic native-contract tests for the batch UI and MAIN-world bridge.
// No real Etalon requests, no external dependencies. Run: node --test tests/bulk-disable.test.cjs
const test=require('node:test'), assert=require('node:assert/strict'), fs=require('node:fs'), vm=require('node:vm'), path=require('node:path');
const ext=path.resolve(process.env.PGET_EXTENSION_DIR||[path.join(__dirname,'../pinguin-ET-v1.4.31'),path.join(__dirname,'../v1.4.31')].find(dir=>fs.existsSync(dir)));
const ui=fs.readFileSync(path.join(ext,'bulk-disable.js'),'utf8');
const bridge=fs.readFileSync(path.join(ext,'bulk-disable-bridge.js'),'utf8');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
class Evt {
 constructor(type,opts={}){this.type=type;Object.assign(this,opts);this.defaultPrevented=false;}
 preventDefault(){if(this.cancelable)this.defaultPrevented=true;}
}
class El {
 constructor(tag){this.tagName=tag.toUpperCase();this.children=[];this.attrs=new Map;this.listeners=new Map;this.hidden=false;this.disabled=false;this.checked=false;this._text='';this.isConnected=false;}
 set textContent(value){this._text=String(value);this.children=[];}
 get textContent(){return this._text+this.children.map(c=>c.textContent).join('');}
 get className(){return this.getAttribute('class')||'';}
 set className(v){this.setAttribute('class',v);}
 get title(){return this.getAttribute('title')||'';}
 set title(v){this.setAttribute('title',v);}
 setAttribute(k,v){this.attrs.set(k,String(v));}
 getAttribute(k){return this.attrs.has(k)?this.attrs.get(k):null;}
 hasAttribute(k){return this.attrs.has(k);}
 append(...nodes){for(const n of nodes){n.parentElement=this;n.connect(this.isConnected);this.children.push(n);}}
 connect(v){this.isConnected=v;for(const c of this.children)c.connect(v);}
 replaceChildren(...n){for(const c of this.children)c.connect(false);this.children=[];this._text='';this.append(...n);}
 attachShadow(){this.shadowRoot=new El('shadow');this.shadowRoot.parentElement=this;this.shadowRoot.connect(this.isConnected);return this.shadowRoot;}
 focus(){}
 showModal(){this.open=true;}
 close(){this.open=false;this.dispatchEvent(new Evt('close'));}
 getClientRects(){return this.hidden||!this.isConnected||this.closest('[hidden],.displayNone')?[]:[{}];}
 matches(s){
  if(s==='button[data-state][data-href]:is(.la-toggle-on,.la-toggle-off)')
   return this.tagName==='BUTTON'&&this.hasAttribute('data-state')&&this.hasAttribute('data-href')&&/\bla-toggle-(on|off)\b/.test(this.className);
  if(s.includes(','))return s.split(',').some(x=>this.matches(x));
  if(s==='*')return true;
  if(s===':disabled')return this.disabled;
  if(s.startsWith('.'))return this.className.split(' ').includes(s.slice(1));
  if(s==='[hidden]')return this.hidden;
  if(s==='[inert]')return this.hasAttribute('inert');
  if(s==='input[type=checkbox]')return this.tagName==='INPUT'&&this.getAttribute('type')==='checkbox';
  if(s==='button[data-state="1"][data-href].la-toggle-on')return this.tagName==='BUTTON'&&this.getAttribute('data-state')==='1'&&this.hasAttribute('data-href')&&/\bla-toggle-on\b/.test(this.className);
  let m=s.match(/^\[([^=\]]+)(?:=([^\]]+))?\]$/);
  if(m)return this.hasAttribute(m[1])&&(!m[2]||this.getAttribute(m[1])===m[2]);
  return this.tagName===s.toUpperCase();
 }
 closest(s){for(let e=this;e;e=e.parentElement)if(e.matches(s))return e;return null;}
 querySelectorAll(s){const all=[];const visit=e=>{for(const c of e.children){if(c.matches(s))all.push(c);visit(c);}};visit(this);return all;}
 querySelector(s){return this.querySelectorAll(s)[0]||null;}
 addEventListener(type,cb){if(!this.listeners.has(type))this.listeners.set(type,new Set);this.listeners.get(type).add(cb);}
 removeEventListener(type,cb){this.listeners.get(type)?.delete(cb);}
 dispatchEvent(e){e.target=this;for(let n=this;n;n=e.bubbles?n.parentElement:null){for(const fn of [...(n.listeners.get(e.type)||[])])fn(e);}return !e.defaultPrevented;}
 click(){if(this.disabled)return;if(this.nativeClick)this.nativeClick();this.dispatchEvent(new Evt('click',{bubbles:true}));}
}
function fixture(initial,{section='article',config='article-item',ambiguous=false,cart=false,behavior={},delay=6,noAjax=false}={}){
 const doc=new El('document');doc.isConnected=true;doc.createElement=tag=>new El(tag);
 const root=new El('html');root.setAttribute('data-pget-shell','');doc.append(root);doc.documentElement=root;
 const table=new El('table');table.setAttribute('data-pget-main-table','');table.setAttribute('data-name',section);table.setAttribute('data-config',config);root.append(table);
 const head=new El('thead');table.append(head);const headerRow=new El('tr');head.append(headerRow);
 const headers=[new El('th'),new El('th'),new El('th'),new El('th')];
 if (cart)headers[3].setAttribute('aria-label','Активність');
 if (ambiguous)headers.push(new El('th'));
 headers.forEach((h,i)=>{h.cellIndex=i;headerRow.append(h);});
 const body=new El('tbody');table.append(body);table.tBodies=[body];body.rows=[];
 const calls=[];let inflight=0,max=0;
 const ajax={start(args,owner){
   calls.push({...args.a});inflight++;max=Math.max(inflight,max);
   return new Promise((resolve,reject)=>setTimeout(()=>{
    inflight--;const action=behavior[args.a.ID];
    if(action==='network')return reject(Error('network'));
    if(action==='reject')return resolve(JSON.stringify({info:{success:false}}));
    if(action==='unknown')return resolve(JSON.stringify({info:{success:true},stateUpdate:1}));
    return resolve(JSON.stringify({info:{success:true},stateUpdate:0}));
   },delay));
 }};
 function toggle(row,id,s,field){
  const b=new El('button');b.disabled=s===2;b.setAttribute('data-state',s===0?'0':'1');b.className=s===0?'la-toggle-off':'la-toggle-on';b.setAttribute('data-href','/p/run/'+new URLSearchParams({h:'exec','a[name]':'oneZeroToggle','a[table]':section,'a[ID]':id,'a[field]':field}));
  b.nativeClick=()=>{
   const args={h:'exec',a:{name:'oneZeroToggle',table:section,field,ID:id,state:b.getAttribute('data-state'),work:1}};
   ajax.start(args,b).then(raw=>{const response=JSON.parse(raw);if(response.info.success){b.setAttribute('data-state',response.stateUpdate);b.className=response.stateUpdate===0?'la-toggle-off':'la-toggle-on';}},()=>{});
  };
  return b;
 }
 const rows=initial.map((s,index)=>{
  const row=new El('tr');const id=String(index+1);row.setAttribute('data-id',id);body.append(row);body.rows.push(row);
  const cells=Array.from({length:headers.length},()=>new El('td'));cells.forEach((c,i)=>{c.cellIndex=i;row.append(c);});row.cells=cells;
  const box=new El('input');box.setAttribute('type','checkbox');cells[0].append(box);const native=toggle(row,id,s,'active');cells[3].append(native);
  if(ambiguous)cells[4].append(toggle(row,id,1,'other'));
  return {row,box,native};
 });
 const location=new URL('https://etalon.sport-atlet.ua/p/run/h=table&a%5Bname%5D='+section+'&a%5Bconfig%5D='+config);
 const shared={document:doc,location,URL,URLSearchParams,CustomEvent:Evt,HTMLButtonElement:El,setTimeout,clearTimeout,queueMicrotask,Promise,console};
 const makeWorld=()=>{const w={};w.top=w;return w;};
 const ctx=vm.createContext({...shared,window:makeWorld()});
 const main=vm.createContext({...shared,window:makeWorld(),...(noAjax?{}:{ajax})});
 vm.runInContext(bridge,main);vm.runInContext(ui,ctx);
 const controller=ctx.PGETBulkDisable.create();
 const overlay=root.children.at(-1),dialog=overlay.shadowRoot.children[1];
 const title=dialog.children[0],actions=dialog.children.at(-1),cancel=actions.children[0],confirm=actions.children[1];
 const sync=(ids)=>{
   for(const r of rows)r.box.checked=ids.includes(+r.row.getAttribute('data-id'));
   controller.sync(table,headers,rows.map(r=>r.row),rows.filter(r=>r.box.checked));
 };
 const selectAll=()=>sync(rows.map((_,i)=>i+1));
 const states=()=>rows.map(r=>+r.native.getAttribute('data-state'));
 const finish=async()=>{const end=Date.now()+6500;while(controller.running&&Date.now()<end)await sleep(12);assert.equal(controller.running,false);assert.equal(title.textContent,'Результат вимкнення');};
 const removeRow=index=>{const row=rows[index].row;body.rows=body.rows.filter(r=>r!==row);body.children=body.children.filter(r=>r!==row);row.connect(false);};
 return {controller,dialog,cancel,confirm,sync,selectAll,states,calls,finish,max:()=>max,removeRow,root,rows,behavior,table};
}
test('threshold, cancel, mixed selected state, untouched unselected rows',async()=>{
 const f=fixture([1,0,1,1]);f.sync([1]);assert.equal(f.controller.button.hidden,true);
 f.sync([1,2,3]);assert.equal(f.controller.button.hidden,false);assert.equal(f.controller.button.disabled,false);
 f.controller.button.click();assert.equal(f.dialog.open,true);assert.equal(f.confirm.textContent,'Вимкнути (2)');assert.equal(f.calls.length,0);
 f.cancel.click();assert.equal(f.dialog.open,false);assert.equal(f.calls.length,0);
 f.controller.button.click();f.confirm.click();await f.finish();
 assert.deepEqual(f.states(),[0,0,0,1]);assert.deepEqual(f.calls.map(x=>x.ID),['1','3']);assert.equal(f.max(),1);
 f.cancel.click();f.sync([1,2,3]);assert.equal(f.controller.button.disabled,true);
});
test('50 rows serialized, all write exactly once',async()=>{
 const f=fixture(Array(50).fill(1));f.selectAll();f.controller.button.click();
 f.confirm.click();f.confirm.click();await f.finish();
 assert.equal(f.calls.length,50);assert.equal(new Set(f.calls.map(x=>x.ID)).size,50);
 assert.ok(f.states().every(s=>s===0));assert.equal(f.max(),1);
});
test('explicit server rejection is reported, unknown response stops rest',async()=>{
 const f=fixture([1,1,1,1],{behavior:{'2':'reject','3':'unknown'}});f.selectAll();f.controller.button.click();f.confirm.click();await f.finish();
 assert.deepEqual(f.states(),[0,1,1,1]);assert.deepEqual(f.calls.map(x=>x.ID),['1','2','3']);
 assert.match(f.dialog.textContent,/ID 2: Еталон відхилив зміну/);assert.match(f.dialog.textContent,/ID 3: Еталон не підтвердив/);
});
test('network failure stops, no retry',async()=>{
 const f=fixture([1,1,1],{behavior:{'1':'network'}});f.selectAll();f.controller.button.click();f.confirm.click();await f.finish();assert.equal(f.calls.length,1);assert.match(f.dialog.textContent,/Мережева помилка/);
});
test('cancel during work leaves pending rows untouched',async()=>{
 const f=fixture([1,1,1],{delay:50});f.selectAll();f.controller.button.click();f.confirm.click();f.cancel.click();await f.finish();assert.deepEqual(f.states(),[0,1,1]);assert.equal(f.calls.length,1);
});
test('disabled controls are skipped',async()=>{
 const f=fixture([1,2,1]);f.sync([1,2]);f.controller.button.click();assert.equal(f.confirm.textContent,'Вимкнути (1)');f.confirm.click();await f.finish();assert.deepEqual(f.states(),[0,1,1]);
});
test('scope and ambiguity guard',async()=>{
 const price=fixture([1,1],{section:'price',config:'price-item'});price.selectAll();assert.equal(price.controller.button.hidden,true);
 const ambiguous=fixture([1,1],{ambiguous:true});ambiguous.selectAll();assert.equal(ambiguous.controller.button.hidden,true);
 const cart=fixture([1,1],{ambiguous:true,cart:true});cart.selectAll();cart.controller.button.click();cart.confirm.click();await cart.finish();assert.deepEqual(cart.calls.map(x=>x.field),['active','active']);
});
test('row removed after confirmation is skipped and no ID shift occurs',async()=>{
 const f=fixture([1,1]);f.selectAll();f.controller.button.click();f.removeRow(0);f.confirm.click();await f.finish();assert.deepEqual(f.calls.map(x=>x.ID),['2']);
});
test('bridge missing native AJAX fails closed',async()=>{
 const f=fixture([1,1],{noAjax:true});f.selectAll();f.controller.button.click();f.confirm.click();await f.finish();assert.equal(f.calls.length,0);assert.match(f.dialog.textContent,/AJAX недоступний/);
});
test('invalid row ID in href cannot be acted upon',async()=>{
 const f=fixture([1,1]);f.rows[0].native.setAttribute('data-href',f.rows[0].native.getAttribute('data-href').replace('ID%5D=1','ID%5D=99'));f.selectAll();f.controller.button.click();assert.equal(f.confirm.textContent,'Вимкнути (1)');f.confirm.click();await f.finish();assert.deepEqual(f.calls.map(x=>x.ID),['2']);
});
