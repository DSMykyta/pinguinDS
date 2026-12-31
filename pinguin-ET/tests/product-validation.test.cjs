// Deterministic native contract tests. No network, account or real catalog writes.
const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const ext=path.resolve(process.env.PGET_EXTENSION_DIR||[path.join(__dirname,'../pinguin-ET-v1.4.32'),path.join(__dirname,'../v1.4.32')].find(dir=>fs.existsSync(dir)));
const ruleCode=fs.readFileSync(path.join(ext,'product-substances.js'),'utf8');
const guardCode=fs.readFileSync(path.join(ext,'product-validation.js'),'utf8');
const productAction='h=exec&a%5Bname%5D=rowSave&a%5Baction%5D=update&a%5Btable%5D=article&a%5Bconfig%5D=article-item';
const t=value=>({nodeType:3,nodeValue:value});
const tag=(localName,...childNodes)=>({nodeType:1,localName,childNodes});
function contextWithTemplate(nodes=[]){
 const ctx=vm.createContext({URLSearchParams,Intl,document:{createElement(){return {content:{childNodes:nodes},set innerHTML(v){}}}}});
 vm.runInContext(ruleCode,ctx);return ctx;
}
const words=ctx=>ctx.PGETProductSubstances;
const found=(value,html=false)=>Array.from(words(contextWithTemplate()).find(value,html));
test('DHEA names in Latin, Ukrainian and Russian, punctuation and case',()=>{
 for(const s of ['DHEA','dhea 25mg','D.H.E.A.','ＤＨＥＡ','D\u200bHEA','dehydroepiandrosterone','ДЕГІДРОЕПІАНДРОСТЕРОН','дегидроэпиандростерона','прастерон','prasterone'])assert.deepEqual(found(s),['DHEA'],s);
});
test('amygdalin aliases and inflection',()=>{
 for(const s of ['Амегдалін','амігдалін','амигдалин','амегдалином','amygdalin','amigdalin','amegdalin'])assert.deepEqual(found(s),['Амігдалін'],s);
});
test('celandine aliases and inflection',()=>{
 for(const s of ['Чистотел','чистотіл','чистотілу','чистотела','Chelidonium majus','greater celandine'])assert.deepEqual(found(s),['Чистотіл'],s);
});
test('whole words, no unrelated substances or ordinary text, unique labels',()=>{
 for(const s of ['образец чистого продукта','DHEABRAND','amygdalinated','lesser celandine','B17','L-Carnitine','Yohimbe','Aloe vera','Protein'])assert.deepEqual(found(s),[],s);
 assert.deepEqual(found('DHEA, dhea, амегдалін, чистотіл'),['DHEA','Амігдалін','Чистотіл']);
});
test('HTML semantics: inline split, separate block boundaries, ignored script/style',()=>{
 const ctx=contextWithTemplate([tag('p',t('D'),tag('b',t('HEA'))),tag('p',t('ами')),tag('p',t('гдалин')),tag('script',t('Чистотел')),tag('style',t('прастерон'))]);
 assert.deepEqual(Array.from(words(ctx).find('ignored',true)),['DHEA']);
 assert.equal(words(ctx).htmlText('ignored'),'DHEA ами гдалин');
});
function setup(){
 const listeners={},native=[],scheduled=[],summary=[];
 class Node{
  constructor(type,attrs={},value=''){this.type=type;this.attrs={...attrs};this.value=value;this.children=[];this.disabled=false;this.isConnected=true;}
  getAttribute(k){return this.attrs[k]??null;} setAttribute(k,v){this.attrs[k]=String(v);} hasAttribute(k){return k in this.attrs;} removeAttribute(k){delete this.attrs[k];}
  add(child){child.parentElement=this;this.children.push(child);return child;} prepend(child){child.parentElement=this;this.children.unshift(child);} remove(){this.parentElement.children=this.parentElement.children.filter(c=>c!==this);}
  matches(s){
   if(s==='form[action], [data-type="form"][data-href]')return (this.type==='form'&&this.hasAttribute('action'))||this.hasAttribute('data-href');
   if(s==='textarea, input:not([type]), input[type="text"]')return this.type==='textarea'||(this.type==='input'&&(!this.attrs.type||this.attrs.type==='text'));
   if(s==='[name], [data-name], textarea[data-addon="editor"]')return this.hasAttribute('name')||this.hasAttribute('data-name')||this.attrs['data-addon']==='editor';
   if(s==='textarea[data-addon="editor"]')return this.type==='textarea'&&this.attrs['data-addon']==='editor';
   if(s==='textarea')return this.type==='textarea';
   if(s==='[data-pget-product-save]')return this.hasAttribute('data-pget-product-save');
   return false;
  }
  closest(s){for(let n=this;n;n=n.parentElement)if(n.matches(s))return n;return null;}
  querySelectorAll(s){
   const all=[];function walk(node){for(const c of node.children){all.push(c);walk(c);}}walk(this);
   if(s==='input,textarea')return all.filter(n=>['input','textarea'].includes(n.type));
   if(s.includes('input[data-pget-banned-invalid]'))return all.filter(n=>n.hasAttribute('data-pget-banned-invalid'));
   if(s.startsWith('button['))return all.filter(n=>n.type==='button');
   return all.filter(n=>n.matches(s));
  }
  querySelector(s){if(s.includes('data-pget-banned-summary'))return this.children.find(n=>n.hasAttribute('data-pget-banned-summary'))||null;return null;}
  getClientRects(){return [{}];}focus(){}scrollIntoView(){}
 }
 const documentElement=new Node('html'),article=documentElement.add(new Node('form',{action:productAction})),
  section=article.add(new Node('div',{'data-type':'form','data-href':'/p/run/h=exec&a%5Bname%5D=rowSave&a%5Baction%5D=update&a%5Btable%5D=article'})),
  name=article.add(new Node('input',{name:'name[1]'},'DHEA')),
  composition=section.add(new Node('input',{'data-name':'composition'},'чистотіл')),
  id=article.add(new Node('input',{name:'vendor_code'},'DHEA')),
  save=section.add(new Node('button',{'data-action':'row-edit-save'})),
  other=documentElement.add(new Node('form',{action:productAction.replace('=article&','=category&')})),
  otherInput=other.add(new Node('input',{name:'name'},'DHEA'));
 const document={documentElement,querySelectorAll:s=>documentElement.querySelectorAll(s),querySelector:s=>documentElement.querySelector(s),createElement:t=>new Node(t),addEventListener:(n,fn)=>listeners[n]=fn};
 const handler=(method)=>function(node){native.push([method,node]);return true;};
 const ctx=vm.createContext({document,URLSearchParams,Intl,window:{addEventListener:(n,fn)=>listeners[n]=fn},MutationObserver:class{observe(){}},requestAnimationFrame:fn=>scheduled.push(fn),setInterval:()=>{},queueMicrotask:fn=>fn(),
 form:{go:handler('go')},runTools:{saveSection:handler('section'),saveCloseSection:handler('sectionClose'),saveSectionRowAddCopy:handler('copy')},
 shopTools:{saveAllRow:handler('all'),saveAllRowClose:handler('allClose')}});
 vm.runInContext(ruleCode,ctx);vm.runInContext(guardCode,ctx);
 return {ctx,native,article,section,name,composition,save,id,other,otherInput,listeners,scheduled};
}
test('scope: product article root, nested section, exclude SKU and other forms',()=>{
 const s=setup(),policy=words(s.ctx);assert.equal(policy.productRoot(s.save),s.article);assert.equal(policy.productRoot(s.otherInput),null);
 assert.deepEqual(Array.from(policy.violations(s.article),v=>v.input),[s.composition,s.name]);
});
test('all native save routes blocked before handler; save-and-close does not run',()=>{
 const s=setup(),c=s.ctx;
 assert.equal(c.form.go(s.article),false);assert.equal(c.runTools.saveSection(s.save),false);assert.equal(c.runTools.saveCloseSection(s.save),false);assert.equal(c.runTools.saveSectionRowAddCopy(s.save),false);assert.equal(c.shopTools.saveAllRow(s.save),false);assert.equal(c.shopTools.saveAllRowClose(s.save),false);
 assert.equal(s.native.length,0);
 assert.equal(s.name.getAttribute('data-pget-banned-invalid'),'DHEA');assert.equal(s.composition.getAttribute('data-pget-banned-invalid'),'Чистотіл');assert.ok(s.article.hasAttribute('data-pget-product-blocked'));
 assert.ok(s.article.querySelector('[data-pget-banned-summary]').textContent.includes('DHEA'));
});
test('correcting one field keeps block; correcting all restores native save; no stale markers',()=>{
 const s=setup(),c=s.ctx;c.form.go(s.article);s.name.value='Protein';s.listeners.input({target:s.name});assert.equal(s.name.hasAttribute('data-pget-banned-invalid'),false);assert.equal(c.form.go(s.article),false);
 s.composition.value='Молочний білок';s.listeners.change({target:s.composition});assert.equal(s.composition.hasAttribute('data-pget-banned-invalid'),false);assert.equal(s.article.hasAttribute('data-pget-product-blocked'),false);
 assert.equal(c.form.go(s.article),true);assert.deepEqual(s.native.map(n=>n[0]),['go']);
});
test('other forms and native bulk controls are unaffected',()=>{
 const s=setup();assert.equal(s.ctx.form.go(s.other),true);assert.equal(s.native.length,1);assert.equal(s.otherInput.hasAttribute('data-pget-banned-invalid'),false);
});
test('cleanup overrides replace old native values before checking',()=>{
 const s=setup(),policy=words(s.ctx);
 const v=policy.violations(s.article,new Map([[s.name,'Protein'],[s.composition,'Молочний білок']]));
 assert.equal(v.length,0);
});
test('bulk confirmation primary hover retains accent background and contrasting label',()=>{
 const s=fs.readFileSync(path.join(ext,'bulk-disable.js'),'utf8');
 assert.match(s,/button\.pg-button--primary,button\.pg-button--primary:hover:not\(:disabled\)\{background:var\(--pget-accent[^}]+color:var\(--pget-on-accent/);
 assert.match(s,/pg-button pg-button--secondary/);
});
