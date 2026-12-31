// Native BaguetteBox contract, deterministic DOM and top-layer simulation.
// No account, network or catalog mutations. Run: node --test tests/photo-layer.test.cjs
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const ext=path.resolve(process.env.PGET_EXTENSION_DIR||[path.join(__dirname,'../pinguin-ET-v1.4.33'),path.join(__dirname,'../v1.4.33')].find(dir=>fs.existsSync(dir)));
const code=fs.readFileSync(path.join(ext,'photo-layer.js'),'utf8');
function fixture({popover=true,throwPopover=false,delayed=false}={}){
 let document;const observers=new Map(),log=[];
 class Node{
  constructor(id='',open=false){this.id=id;this.open=open;this.children=[];this.attrs=new Map;this.style={display:''};this.classes=new Set();this.classList={contains:v=>this.classes.has(v)};this.top=false;}
  get isConnected(){return this===document.body||!!this.parentElement?.isConnected;}
  get nextElementSibling(){return this.parentElement?.children[this.parentElement.children.indexOf(this)+1]||null;}
  hasAttribute(k){return this.attrs.has(k);}
  getAttribute(k){return this.attrs.get(k)??null;}
  setAttribute(k,v){this.attrs.set(k,String(v));}
  removeAttribute(k){this.attrs.delete(k);}
  remove(){if(this.parentElement){const p=this.parentElement;p.children.splice(p.children.indexOf(this),1);this.parentElement=null;}}
  append(node){this.insertBefore(node,null);}
  insertBefore(node,before){node.remove();node.parentElement=this;const at=before?this.children.indexOf(before):-1;this.children.splice(at<0?this.children.length:at,0,node);}
  contains(node){return this===node||this.children.some(ch=>ch.contains(node));}
  querySelector(s){return this.children.find(c=>'#'+c.id===s)||this.children.map(c=>c.querySelector(s)).find(Boolean)||null;}
  matches(s){return s===':popover-open'&&this.top;}
  focus(){document.activeElement=this;log.push('focus:'+this.id);}
  click(){log.push('click:'+this.id);this.onClick?.();}
  showPopover(){if(throwPopover)throw Error('NotSupported');assert.equal(this.getAttribute('popover'),'manual');assert.ok(this.parentElement.open);this.top=true;log.push('promote');}
  hidePopover(){this.top=false;log.push('demote');}
 }
 const body=new Node('body');document={body,activeElement:body,getElementById:id=>id==='body'?body:body.querySelector('#'+id)};
 class MutationObserver{constructor(cb){this.cb=cb;}observe(node){this.node=node;observers.set(node,this);}disconnect(){if(observers.get(this.node)===this)observers.delete(this.node);}}
 const ctx=vm.createContext({MutationObserver});vm.runInContext(code,ctx);
 const layer=ctx.PGETPhotoLayer.create(document);
 const before=new Node('before'),after=new Node('after'),editor=new Node('editor',true),field=new Node('field');
 body.append(before);body.append(after);body.append(editor);editor.append(field);
 function createGallery(){
  const g=new Node('baguetteBox-overlay'),prev=new Node('previous-button'),close=new Node('close-button'),slider=new Node('baguetteBox-slider');
  if(!popover)g.showPopover=undefined;
  g.style.display='none';g.append(slider);g.append(prev);g.append(close);body.insertBefore(g,after);
  close.onClick=()=>{g.classes.delete('visible');notify(g);};
  return {g,prev,close,slider};
 }
 const gallery=delayed?null:createGallery();
 function notify(g){observers.get(g)?.cb([{target:g,attributeName:'style'}]);}
 return {body,document,layer,editor,field,before,after,log,Node,notify,createGallery,...gallery};
}
test('hidden gallery is moved into the active product before click, without opening a popover',()=>{
 const f=fixture();f.layer.sync(f.editor);
 assert.equal(f.g.parentElement,f.editor);assert.equal(f.g.style.display,'none');assert.equal(f.g.top,false);assert.equal(f.g.hasAttribute('popover'),false);
 assert.equal(f.g.querySelector('#baguetteBox-slider'),f.slider);assert.deepEqual(f.log,[]);
});
test('native display:block immediately promotes original gallery and native controls',()=>{
 const f=fixture();f.layer.sync(f.editor);f.field.focus();
 f.g.style.display='block';f.notify(f.g);
 assert.equal(f.g.top,true);assert.equal(f.g.getAttribute('popover'),'manual');assert.equal(f.g.parentElement,f.editor);
 assert.equal(f.document.activeElement,f.prev);assert.equal(f.layer.isOpen(f.editor),true);
 f.g.classes.add('visible');f.notify(f.g);f.layer.sync(f.editor);
 assert.equal(f.log.filter(x=>x==='promote').length,1);
});
test('native fade-out retains photo above editor until display:none, then demotes',()=>{
 const f=fixture();f.layer.sync(f.editor);f.g.style.display='block';f.g.classes.add('visible');f.notify(f.g);
 assert.equal(f.layer.close(f.editor),true);assert.ok(f.log.includes('click:close-button'));assert.equal(f.g.top,true);assert.equal(f.layer.isOpen(f.editor),true);
 f.g.style.display='none';f.notify(f.g);assert.equal(f.g.top,false);assert.equal(f.g.hasAttribute('popover'),false);assert.equal(f.layer.isOpen(f.editor),false);
 assert.equal(f.g.parentElement,f.editor);
});
test('closing editor restores same gallery at original DOM location for ordinary table use',()=>{
 const f=fixture();f.layer.sync(f.editor);f.g.style.display='block';f.notify(f.g);
 f.layer.sync(null);assert.equal(f.g.parentElement,f.body);assert.equal(f.g.nextElementSibling,f.after);assert.equal(f.g.top,false);
 assert.equal(f.g.hasAttribute('data-pget-photo-layer'),false);assert.equal(f.g.querySelector('#close-button'),f.close);
 assert.equal(f.g.style.display,'block'); // native owns show/hide, never overwritten
});
test('nested product transfers the original gallery and then returns to parent',()=>{
 const f=fixture();f.layer.sync(f.editor);const second=new f.Node('nested',true);f.editor.append(second);
 f.layer.sync(second);assert.equal(f.g.parentElement,second);
 f.g.style.display='block';f.notify(f.g);assert.ok(f.layer.isOpen(second));
 f.layer.sync(f.editor);assert.equal(f.g.parentElement,f.editor);assert.equal(f.g.top,true);
 f.layer.sync(null);assert.equal(f.g.parentElement,f.body);
});
test('late-created gallery is found and moved before the next native open',()=>{
 const f=fixture({delayed:true});f.layer.sync(f.editor);const {g}=f.createGallery();
 f.layer.sync(f.editor);g.style.display='block';f.notify(g);assert.equal(g.parentElement,f.editor);assert.equal(g.top,true);
});
test('unexpectedly detached editor does not destroy persistent native gallery',()=>{
 const f=fixture();f.layer.sync(f.editor);f.editor.remove();f.layer.sync(null);assert.equal(f.g.parentElement,f.body);
});
test('native destroy does not resurrect a removed gallery',()=>{
 const f=fixture();f.layer.sync(f.editor);f.g.remove();f.layer.sync(f.editor);assert.equal(f.g.parentElement,null);
 const {g}=f.createGallery();f.layer.sync(f.editor);assert.equal(g.parentElement,f.editor);
});
test('native gallery outside editor is not reparented or promoted',()=>{
 const f=fixture();f.layer.sync(null);const nativeParent=new f.Node('native-parent');f.body.append(nativeParent);nativeParent.append(f.g);
 f.g.style.display='block';f.notify(f.g);f.layer.sync(null);assert.equal(f.g.parentElement,nativeParent);assert.equal(f.g.top,false);
});
test('old or failing popover runtime falls back to fixed original gallery inside editor',()=>{
 for(const config of [{popover:false},{throwPopover:true}]){
  const f=fixture(config);f.layer.sync(f.editor);f.g.style.display='block';f.notify(f.g);
  assert.equal(f.g.parentElement,f.editor);assert.equal(f.g.hasAttribute('data-pget-photo-layer'),true);assert.equal(f.g.hasAttribute('popover'),false);assert.equal(f.layer.isOpen(f.editor),true);
 }
});
test('existing extension dialogs are topmost and Escape claims only the active photo/native layer',()=>{
 const css=fs.readFileSync(path.join(ext,'row-editor.css'),'utf8'),row=fs.readFileSync(path.join(ext,'row-editor.js'),'utf8'),bulk=fs.readFileSync(path.join(ext,'bulk-disable.js'),'utf8'),m=JSON.parse(fs.readFileSync(path.join(ext,'manifest.json'),'utf8'));
 assert.match(css,/\.pget-row-editor\s*\{\s*position: fixed;[\s\S]*?z-index: 2147483647 !important/);
 assert.match(css,/#baguetteBox-overlay\[data-pget-photo-layer\]\s*\{\s*position: fixed !important;\s*z-index: 2147483647 !important/);
 assert.match(row,/dialog\.showModal\(\);\s*photoLayer\.sync\(dialog\);/);
 assert.match(row,/if \(photoLayer\.isOpen\(dialog\) \|\| dialog\.querySelector\(nestedOverlay\)\)\s*\{[\s\S]*?event\.preventDefault\(\);\s*return;/);
 assert.match(bulk,/dialog\{position:fixed;z-index:2147483647/);
 const scripts=m.content_scripts[0].js;
 assert.ok(scripts.indexOf('photo-layer.js')>=0&&scripts.indexOf('photo-layer.js')<scripts.indexOf('row-editor.js'));
});
