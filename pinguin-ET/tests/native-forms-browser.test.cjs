// Real Chromium + the unpacked extension from its manifest. All requests are
// intercepted, nothing reaches Etalon. Native forms are
// <form method="post" onsubmit="form.go(this);return false;">: any exception in
// form.go turns search, filters and saves into a real POST (405 in Etalon).
// Run: node --test tests/native-forms-browser.test.cjs
// PGET_EXTENSION_DIR selects another version, ETALON_JS a saved native bundle.
const {test,before,after}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const ext=path.resolve(process.env.PGET_EXTENSION_DIR||path.join(__dirname,'../pinguin-ET-v1.4.35'));
const manifest=JSON.parse(fs.readFileSync(path.join(ext,'manifest.json'),'utf8'));
const read=name=>fs.readFileSync(path.join(ext,name),'utf8');

test('manifest: no script file is shared between the isolated and MAIN worlds',()=>{
 const worlds={MAIN:new Set(),ISOLATED:new Set()};
 for(const entry of manifest.content_scripts)for(const file of entry.js||[]){assert.ok(fs.existsSync(path.join(ext,file)),file);worlds[entry.world||'ISOLATED'].add(file);}
 assert.deepEqual([...worlds.MAIN].filter(file=>worlds.ISOLATED.has(file)),[]);
});
test('policy copies for both worlds are identical below the header comment',()=>{
 const body=name=>{const source=read(name);return source.slice(source.indexOf('(() => {'));};
 assert.equal(body('product-substances-main.js'),body('product-substances.js'));
});

const native=process.env.ETALON_JS?fs.readFileSync(process.env.ETALON_JS,'utf8'):`
class Form{go(o){const submit=o.querySelector("[type='submit'], button:not([type])");submit.disabled=true;
 const data={};for(const e of o.querySelectorAll('input[name],select[name],textarea[name]'))data[e.name]=e.value;
 const h=new URLSearchParams(o.getAttribute('action')).get('h');
 Factory.create(h[0].toUpperCase()+h.slice(1)).go({data},o);submit.disabled=false;}}
class Factory{static v={};static register(n,c){this.v[n]=c;}static create(n){return new this.v[n]();}}
Factory.register('Form',Form);form=Factory.create('Form');`;
const attr=s=>s.replaceAll('&','&amp;');
const action=(h,extra)=>attr(h+'&'+Object.entries(extra).map(([k,v])=>encodeURIComponent('a['+k+']')+'='+v).join('&'));
const filter=action('h=filter',{name:'article',config:'article-item'});
const save=(table,mode='update')=>action('h=exec',{name:'rowSave',action:mode,table,config:table+'-item'});
const open=(id,act)=>`<form id="${id}" method="post" action="${act}" onsubmit="form.go(this);return false;">`;
const quick=(name,label,ops)=>open('quick-'+name,filter)+`<select name="spec-${name}">${ops}</select><input type="text" name="${name}" placeholder="${label}"><button type="submit" class="la la-search"></button></form>`;
const html=`<!DOCTYPE html><html lang="uk" data-lang="1"><head><meta charset="utf-8"><title>Товари | Etalon</title><script>${native}</script>
<script>window.calls=[];for(const n of ['Filter','Exec'])Factory.register(n,class{go(args){calls.push([n,args.data]);}});
window.runTools={saveSection(o){calls.push(['section',o.id]);}};window.shopTools={saveAllRow(o){calls.push(['all',o.id]);}};</script></head><body>
<header><nav class="tm"><ul><li><a href="/p/run/h=table&amp;a%5Bname%5D=article&amp;a%5Bconfig%5D=article-item">Товари</a></li></ul></nav>
<div data-id="eHeaderAfter"><h1>Товари</h1><div>${quick('ID','Пошук по ID','<option value="=|">=</option><option value="IN|">IN</option><option value="&gt;|">&gt;</option><option value="&lt;|">&lt;</option>')}${quick('code','Пошук по артикулу','<option value="*-*|">*-*</option><option value="=|">=</option>')}</div></div></header>
<div id="content"><aside><div data-id="eASide">${open('aside',filter)}<div class="block"><input type="text" name="name"></div><button type="submit">Apply</button></form></div></aside>
<main data-id="eArticle"><table data-name="article" data-config="article-item"><thead><tr><th>ID</th><th>Назва</th></tr></thead><tbody><tr data-id="1"><td>1</td><td>A</td></tr></tbody></table>
${open('good',save('article'))}<div class="block"><input type="text" name="name" value="Whey Protein"></div><button type="submit" data-action="row-edit-save">ok</button></form>
${open('banned',save('article'))}<div class="block"><input type="text" name="name" value="DHEA 25 mg"></div><button type="submit" data-action="row-edit-save">ok</button><button type="button" id="banned-section" onclick="runTools.saveSection(this)">s</button></form>
${['insert','update'].map(mode=>['article','price'].map(table=>open(`${mode}-${table}`,save(table,mode))+`<div class="block"><input type="text" name="${table==='price'?'fakeField-translate-5-1':'name'}" value="Склад: DHEA"></div><button type="submit">ok</button></form>`).join('')).join('')}
${open('variant',save('price','insert'))}<div class="block"><input type="text" name="fakeField-translate-5-1" value="Склад: молоко"></div><button type="submit">ok</button></form>
${open('category',save('category'))}<div class="block"><input type="text" name="name" value="DHEA"></div><button type="submit">ok</button></form>
<button type="button" id="free-section">s</button></main></div></body></html>`;

let context,profile;
before(async()=>{
 const {chromium}=require('playwright');
 profile=fs.mkdtempSync(path.join(os.tmpdir(),'pget-'));
 context=await chromium.launchPersistentContext(profile,{channel:'chromium',headless:true,viewport:{width:1500,height:800},args:['--disable-extensions-except='+ext,'--load-extension='+ext]});
 await context.route('**/*',route=>{
  const request=route.request();
  if(!request.url().startsWith('https://etalon.sport-atlet.ua/'))return route.abort();
  return route.fulfill(request.method()==='GET'?{contentType:'text/html; charset=utf-8',body:html}:{status:405,contentType:'text/html',body:'405'});
 });
});
after(async()=>{await context?.close();if(profile)fs.rmSync(profile,{recursive:true,force:true});});

async function open_(run){
 const page=await context.newPage(),posts=[],errors=[];
 page.on('request',request=>{if(request.method()!=='GET')posts.push(request.url());});
 page.on('pageerror',error=>errors.push(error.message));
 try{
  await page.goto('https://etalon.sport-atlet.ua/p/run/h=table&a%5Bname%5D=article&a%5Bconfig%5D=article-item');
  await page.waitForFunction(()=>document.documentElement.hasAttribute('data-pget-shell')&&Object.hasOwn(form,'go'),null,{timeout:8000});
  await run(page);
  await page.waitForTimeout(200);
  assert.deepEqual(posts,[],'native POST left the page');
  assert.deepEqual([...new Set(errors)],[]);
  return await page.evaluate(()=>window.calls);
 }finally{await page.close();}
}
// Submit exactly as the browser does, including the capture click guard.
const submit=id=>page=>page.evaluate(id=>document.querySelector('#'+id+' [type=submit]').click(),id);

test('native quick search and Aside filter reach the native handler',async()=>{
 for(const id of ['quick-code','aside']){
  const calls=await open_(async page=>{await page.evaluate(id=>{document.querySelector('#'+id+' input').value='123';},id);await submit(id)(page);});
  assert.equal(calls.length,1,id);assert.equal(calls[0][0],'Filter');
 }
});
test('V6 header search submits by Enter for both search types',async()=>{
 for(const [index,name] of [[0,'ID'],[1,'code']]){
  const calls=await open_(async page=>{
   const rail=page.locator('#pget-v6-rail');
   if(index)await rail.locator('select').first().evaluate((select,i)=>{select.value=String(i);select.dispatchEvent(new Event('change',{bubbles:true}));},index);
   const input=rail.locator('input').first();await input.fill('555');await input.press('Enter');
  });
  assert.equal(calls.length,1,name);assert.equal(calls[0][0],'Filter');assert.equal(calls[0][1][name],'555');
 }
});
test('ordinary product and other tables are saved once by the native handler',async()=>{
 for(const id of ['good','variant','category']){const calls=await open_(submit(id));assert.deepEqual(calls.map(c=>c[0]),['Exec'],id);}
});
test('prohibited product name blocks native form and section save without a request',async()=>{
 const calls=await open_(async page=>{
  await submit('banned')(page);
  await page.evaluate(()=>{form.go(document.querySelector('#banned'));document.querySelector('#banned-section').click();});
  assert.match(await page.locator('#banned [data-pget-banned-summary]').textContent(),/DHEA/);
 });
 assert.deepEqual(calls,[]);
});
test('neither a product nor its variant is created or updated with a prohibited substance',async()=>{
 const calls=await open_(async page=>{
  for(const id of ['insert-article','update-article','insert-price','update-price']){
   await submit(id)(page);
   await page.evaluate(id=>form.go(document.querySelector('#'+id)),id);
   assert.match(await page.locator('#'+id+' [data-pget-banned-summary]').textContent(),/DHEA/,id);
  }
 });
 assert.deepEqual(calls,[]);
});
test('section save outside a product form is untouched',async()=>{
 const calls=await open_(page=>page.evaluate(()=>runTools.saveSection(document.querySelector('#free-section'))));
 assert.deepEqual(calls,[['section','free-section']]);
});
