"""Offline Chromium acceptance tests for pinguin ET v1.4.31.
No requests reach the real Etalon site. Native contract mirrors the saved Etalon JS.
Run: python tests/bulk-disable.py [path-to-unpacked-extension]
"""
from pathlib import Path
import sys, os
from playwright.sync_api import sync_playwright, expect

BASE=Path(__file__).resolve().parents[1]
EXT = Path(sys.argv[1] if len(sys.argv)>1 else next((p for p in (BASE/"pinguin-ET-v1.4.31",BASE/"v1.4.31") if p.exists()),BASE/"pinguin-ET-v1.4.31")).resolve()
URL = 'https://etalon.sport-atlet.ua/p/run/h=table&a%5Bname%5D=article&a%5Bconfig%5D=article-item'
NATIVE = r"""
window.calls=[];window.inFlight=0;window.maxFlight=0;window.behavior={};window.delay=35;window.removeCalls=0;window.copyCalls=0;
window.ajax={start(args,owner){
  const id=String(args.a.ID);calls.push({...args.a});inFlight++;maxFlight=Math.max(maxFlight,inFlight);
  return new Promise((resolve,reject)=>setTimeout(()=>{
    inFlight--;
    const kind=behavior[id];
    if(kind==='network') {reject(new Error('simulated failure')); return;}
    if(kind==='reject') {resolve(JSON.stringify({info:{success:false,text:'refused'}}));return;}
    if(kind==='unknown') {resolve(JSON.stringify({info:{success:true},stateUpdate:1}));return;}
    resolve(JSON.stringify({info:{success:true},stateUpdate:0}));
  },delay));
}};
window.run={go(button){
  const p=new URLSearchParams(button.getAttribute('data-href').split('/p/run/')[1]);
  const args={h:p.get('h'),a:{name:p.get('a[name]'),field:p.get('a[field]'),ID:p.get('a[ID]'),table:p.get('a[table]'),state:button.dataset.state,work:1}};
  button.closest('tr').classList.add('selected');
  ajax.start(args,button).then(raw=>{
    const d=JSON.parse(raw);
    if(d.info.success){button.closest('tr').classList.remove('selected');button.dataset.state=d.stateUpdate;button.classList.toggle('la-toggle-on',d.stateUpdate===1);button.classList.toggle('la-toggle-off',d.stateUpdate===0)}
  },()=>{});
}};
window.changeSelection=(ids)=>{
  document.querySelectorAll('tbody tr').forEach(r=>{const cb=r.cells[0].querySelector('input');cb.checked=ids.includes(Number(r.dataset.id)); cb.dispatchEvent(new Event('change',{bubbles:true}));});
};
"""
def markup(states, section="article", config="article-item", extra="", ambiguous=False):
    def toggle(id,state,field="active",disable=False,table="article"):
        return f'<button type="button" class="la la-toggle-{"on" if state else "off"}" data-state="{int(state)}" data-href="/p/run/h=exec&amp;a%5Bname%5D=oneZeroToggle&amp;a%5Bfield%5D={field}&amp;a%5BID%5D={id}&amp;a%5Btable%5D={table}" onclick="run.go(this)" {"disabled" if disable else ""}></button>'
    rows=""
    for i,s in enumerate(states,1):
        rows+=f'<tr data-id="{i}"><td><input type="checkbox"><button title="Row Copy" onclick="copyCalls++">Copy</button></td><td>{i}</td><td>Товар {i}</td><td>{toggle(i,bool(s),disable=s==2,table=section)}</td>'
        if ambiguous: rows+=f'<td>{toggle(i,True,"other",table=section)}</td>'
        rows+='</tr>'
    return f'''<!DOCTYPE html><html data-pget-shell><head><meta charset="utf-8"><title>Товари</title><style>
    :root{{--pget-surface:#fff;--pget-ink:#242428;--pget-accent:#16445b;--pget-muted:#62626c;--pget-border:#e9e9ec;--pget-font:Arial,sans-serif}}
    body{{font:13px Arial,sans-serif;margin:0;background:#fff}}
    #pget-v6-title{{position:fixed;top:10px;left:20px;display:flex;align-items:center;gap:8px}}
    #pget-v6-rail{{position:fixed;right:8px;top:10px;width:330px;height:40px;border:1px solid #ddd;border-radius:9px}}
    main{{margin:80px 28px}}table{{width:100%;border-collapse:collapse}}th,td{{padding:9px;border-bottom:1px solid #ddd;text-align:left}}td:last-child{{width:70px}}
    [data-pget-hide-row-action]{{display:none}}
    button[data-state]{{width:44px;height:26px;border:0;border-radius:99px;background:#bbb;position:relative}}
    button[data-state="1"]{{background:#16445b}}button[data-state]::after{{content:"";position:absolute;top:3px;left:3px;width:20px;height:20px;background:white;border-radius:100%}}button[data-state="1"]::after{{left:auto;right:3px}}
    </style></head><body><header><div id="pget-v6-title"><b>pinguinV6 · Etalon SEMI Товари</b><span class="pget-title-counts">{len(states)} з 18852</span></div><div id="pget-v6-rail">Пошук по ID</div></header><main>
    <table data-pget-main-table data-name="{section}" data-config="{config}"><thead><tr><th><input type="checkbox" onclick="changeSelection(this.checked?[...document.querySelectorAll('tbody tr')].map(x=>+x.dataset.id):[])"><button title="Rows Delete" onclick="removeCalls++">Remove</button></th><th>ID</th><th>Назва</th><th {extra}></th>{"<th></th>" if ambiguous else ""}</tr></thead><tbody>{rows}</tbody></table></main><script>{NATIVE}</script></body></html>'''

with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or None,headless=True,args=['--no-sandbox'])
    page=browser.new_page(viewport={'width':1681,'height':720},reduced_motion='reduce')
    page.set_default_timeout(4500)
    html=''
    page.route('https://etalon.sport-atlet.ua/**',lambda route:route.fulfill(status=200,content_type='text/html',body=html))
    errors=[]
    page.on('pageerror',lambda error:errors.append(str(error)))
    # The native bridge runs in the main page world. The UI and toolbar run in
    # an actual isolated world using Chromium's execution contexts.
    cdp=page.context.new_cdp_session(page)
    cdp.send('Page.enable')
    def boot(states, section="article", config="article-item", **kw):
        global html
        html=markup(states,section,config,**kw)
        page.goto(URL if section=="article" and config=="article-item" else URL.replace("=article&","="+section+"&").replace("=article-item","="+config))
        page.add_script_tag(path=str(EXT/'bulk-disable-bridge.js'))
        frame=cdp.send('Page.getFrameTree')['frameTree']['frame']['id']
        ctx=cdp.send('Page.createIsolatedWorld',{'frameId':frame,'worldName':'pget-test'})['executionContextId']
        for name in ['product-layout.js','bulk-disable.js','collection-actions.js']:
            result=cdp.send('Runtime.evaluate',{'expression':(EXT/name).read_text(),'contextId':ctx})
            assert 'exceptionDetails' not in result,result
        page.wait_for_timeout(100)
    bulk=page.locator('#pget-selection-actions button.bulk-disable')
    dialog=page.locator('#pget-bulk-disable-dialog dialog')
    def select(ids): page.evaluate('ids=>changeSelection(ids)',ids);page.wait_for_timeout(65)
    def open_bulk(): bulk.click();expect(dialog).to_be_visible()
    def confirm(n): dialog.get_by_role('button',name=f'Вимкнути ({n})',exact=True).click()
    def result(): expect(dialog.get_by_role('heading',name='Результат вимкнення')).to_be_visible(timeout=12000)
    def close(): dialog.get_by_role('button',name='Закрити').click()
    def states(): return page.locator('tbody tr td:nth-child(4) button[data-state]').evaluate_all('(items)=>items.map(x=>Number(x.dataset.state))')
    def calls(): return page.evaluate('calls.map(x=>[x.ID,x.field,x.state])')
    # Mixed states, chosen-only and native success confirmation.
    boot([1,0,1,1]);expect(bulk).to_be_hidden()
    select([1]);expect(bulk).to_be_hidden()
    expect(page.locator('#pget-selection-actions').get_by_role('button',name='Дублювати')).to_be_visible()
    select([1,2,3]);expect(bulk).to_be_visible();open_bulk()
    expect(dialog).to_contain_text('Уже вимкнено1')
    assert calls()==[]
    dialog.get_by_role('button',name='Скасувати').click();expect(dialog).to_be_hidden();assert calls()==[]
    open_bulk();confirm(2);result()
    assert states()==[0,0,0,1],states()
    assert calls()==[['1','active','1'],['3','active','1']],calls()
    assert page.evaluate('maxFlight')==1
    close();expect(bulk).to_be_disabled()
    print('PASS 1: threshold, cancel, mixed selection, native requests and confirmed states')

    # All fifty selected from current page, sequential and no duplicate writes.
    boot([1]*50);page.locator('thead input[type=checkbox]').check();expect(bulk).to_be_visible();open_bulk()
    page.screenshot(path='bulk-confirm.png')
    confirm(50);result()
    assert len(calls())==50 and len({x[0] for x in calls()})==50 and all(s==0 for s in states())
    assert page.evaluate('maxFlight')==1
    page.screenshot(path='bulk-result.png');close()
    print('PASS 2: 50 selected products, one request at a time')

    # Known rejection is counted; unconfirmed response stops rest.
    boot([1,1,1,1]);page.evaluate("behavior={'2':'reject','3':'unknown'}")
    select([1,2,3,4]);open_bulk();confirm(4);result()
    assert states()==[0,1,1,1]
    assert [c[0] for c in calls()]==['1','2','3']
    expect(dialog).to_contain_text('ID 2:')
    expect(dialog).to_contain_text('ID 3:')
    expect(dialog).to_contain_text('Не оброблено1')
    close()
    print('PASS 3: partial errors, unknown outcome stops queue')

    boot([1,1,1]);page.evaluate("behavior={'1':'network'}")
    select([1,2,3]);open_bulk();confirm(3);result();assert len(calls())==1
    expect(dialog).to_contain_text('Мережева помилка')
    close()
    print('PASS 4: rejection/network protection')

    boot([1,1,1]);page.evaluate('delay=350');select([1,2,3]);open_bulk();confirm(3)
    dialog.get_by_role('button',name='Зупинити').click();result()
    assert len(calls())==1 and states()==[0,1,1]
    close()
    print('PASS 5: stop after current request')

    boot([1,2,1]);select([1,2]);open_bulk();expect(dialog).to_contain_text('Недоступні1');confirm(1);result()
    assert states()==[0,1,1] and len(calls())==1
    close()
    print('PASS 6: disabled native toggle skipped')

    boot([1,1],section='price',config='price-item');select([1,2]);expect(bulk).to_be_hidden()
    boot([1,1],ambiguous=True);select([1,2]);expect(bulk).to_be_hidden()
    boot([1,1],ambiguous=True,extra='aria-label="Активність"');select([1,2]);open_bulk();confirm(2);result()
    assert [x[1] for x in calls()]==['active','active']
    close()
    print('PASS 7: variant list excluded, ambiguous columns guarded, identified active column only')

    boot([1,1]);select([1,2]);open_bulk();page.evaluate("document.querySelector('tbody tr').remove()");confirm(2);result()
    assert calls()==[['2','active','1']],calls()
    close()
    print('PASS 8: stale row revalidation')

    boot([1,1]);select([1,2]);page.set_viewport_size({'width':780,'height':600});expect(bulk).to_be_visible()
    expect(page.locator('#pget-selection-actions .group')).to_have_class('group floating')
    open_bulk();dialog.get_by_role('button',name='Скасувати').click()
    page.set_viewport_size({'width':1681,'height':720})
    print('PASS 9: narrow toolbar layout')
    assert not errors, errors
    print('All offline Chromium checks passed.')
    browser.close()
