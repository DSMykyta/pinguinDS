/**
 * ╔ PINGUIN NEXT — RELEASE BROWSER ACCEPTANCE
 * ╠ ПРИЗНАЧЕННЯ: Вхід, відновлення, вихід, відсутність демо.
 * ║ ЗАЛЕЖНОСТІ: Playwright, release bundle; HTTP fixtures.
 * ║ ПУБЛІЧНИЙ API: npm run test:release.
 * ║ ПРИНЦИП: Реальний UI; окремий integration test перевіряє server auth.
 * ╚
 */
import {test,expect} from '@playwright/test';
import {readdir,readFile} from 'node:fs/promises';

const work = process.env.PG_TEST_WORK === '1';

test('bundle includes demonstration pages only in work',async()=>{
  const files=(await readdir('dist/assets')).filter(x=>x.endsWith('.js'));
  const bundle=(await Promise.all(files.map(x=>readFile('dist/assets/'+x,'utf8')))).join('\n');
  for (const marker of ['Демо входу','Демонстрації','Справжній вхід не виконується','/login-demo']) {
    expect(bundle.includes(marker),marker).toBe(work);
  }
  expect(bundle.includes('/catalog-review')).toBe(true);
  expect(bundle.includes('catalog-review-completion')).toBe(true);
});
test('both builds authenticate deep links, restore session and enforce demo visibility',async({page})=>{
  let signedIn=false;
  let displayName='Тестовий користувач';
  await page.route('**/api/auth',async route=>{
    const {action,username,password}=route.request().postDataJSON();
    if(action==='logout'){signedIn=false;return route.fulfill({json:{success:true}});}
    if(action==='login')signedIn=username==='test'&&password==='valid';
    return route.fulfill(signedIn?{json:{user:{id:'1',username:'test',role:'editor',display_name:displayName}}}:{status:401,json:{error:'Authentication required'}});
  });
  await page.route('**/api/glossary',route=>route.fulfill({status:503,json:{error:'Fixture'}}));
  await page.route('**/api/sheets-read?*',route=>route.fulfill({status:503,json:{error:'Fixture'}}));
  let directGoogle=0;
  await page.route('https://docs.google.com/**',route=>{directGoogle++;return route.abort();});
  await page.goto('/brands');
  const form=page.getByRole('form',{name:'Вхід'});
  const keyErrors=[];
  page.on('pageerror',error=>keyErrors.push(error.message));
  await expect(form).toBeVisible();
  await page.evaluate(()=>document.dispatchEvent(new Event('keydown',{bubbles:true})));
  expect(keyErrors).toEqual([]);
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.locator('.pg-shell, .pg-sidebar, .pg-shell__header, .pg-shell__footer')).toHaveCount(0);
  await expect(page.getByRole('heading',{name:'Вхід',exact:true})).toHaveCount(0);
  for(const viewport of [{width:1440,height:900},{width:390,height:844}]){
    await page.setViewportSize(viewport);
    const box=await form.boundingBox();
    expect(Math.abs(box.y+box.height/2-viewport.height/2)).toBeLessThan(3);
    expect(Math.abs(box.x+box.width/2-viewport.width/2)).toBeLessThan(3);
  }
  await page.setViewportSize({width:1440,height:900});
  await page.getByLabel('Логін').fill('test');
  await page.getByLabel('Пароль',{exact:true}).fill('invalid');
  await page.getByRole('button',{name:'Увійти'}).click();
  await expect(page.getByText('Невірний логін, пароль або завершена сесія.',{exact:true}).first()).toBeAttached();
  await expect(page).toHaveURL(/\/login$/);
  await page.getByLabel('Пароль',{exact:true}).fill('valid');
  await page.getByRole('button',{name:'Увійти'}).click();
  await expect(page).toHaveURL(/\/brands$/);
  await expect(page.locator('.pg-shell')).toBeVisible();
  await expect(page.getByRole('heading',{name:'Бренди',exact:true}).first()).toBeVisible();
  await expect(page.locator('a[href="/tools"], a[href="/login-demo"]')).toHaveCount(work ? 2 : 0);
  await expect(page.locator('a[href="/catalog-review"]')).toHaveCount(1);
  await page.reload();
  await expect(page.getByRole('heading',{name:'Бренди',exact:true}).first()).toBeVisible();
  await page.goto('/tools');
  await expect(page).toHaveURL(work ? /\/tools$/ : /\/instruments$/);
  if(work) await page.goto('/instruments');
  await expect(page.getByRole('heading',{name:'Таблиці',exact:true}).first()).toBeVisible();
  const links=page.locator('.pg-sidebar__nav a');
  await expect(links.last()).toHaveAccessibleName('Глосарій');
  await expect(page.locator('.pg-shell__local-nav [role=tablist]')).toHaveCount(0);
  await links.last().click();
  await expect(page).toHaveURL(/\/glossary$/);
  await expect(page.getByRole('tablist',{name:'Глосарій'}).getByRole('tab')).toHaveText(['Глосарій','Форми випуску','E-добавки']);
  const theme = page.locator('.pg-sidebar__bottom [data-pg-action="theme-cycle"]');
  const cabinet = page.getByRole('button',{name:'Кабінет',exact:true});
  const menu = page.getByRole('menu',{name:'Кабінет',exact:true});
  await expect(theme).toHaveClass(/pg-icon-button--corner/);
  await expect(cabinet).toHaveClass(/pg-icon-button--corner/);
  await expect(page.locator('.pg-sidebar [data-pg-action="logout"]')).toHaveCount(0);
  await expect(page.getByRole('button',{name:'Вийти',exact:true})).toHaveCount(0);
  await expect(page.locator('.pg-sidebar__bottom [data-pg-action="theme-cycle"] + .pg-menu [data-pg-action="account"]')).toHaveCount(1);
  const [themeBox,accountBox] = await Promise.all([theme.boundingBox(),cabinet.boundingBox()]);
  expect(accountBox.x).toBeCloseTo(themeBox.x,0);
  expect(accountBox.width).toBeCloseTo(themeBox.width,0);
  expect(accountBox.height).toBeCloseTo(themeBox.height,0);
  expect(accountBox.y).toBeGreaterThanOrEqual(themeBox.y+themeBox.height);
  await cabinet.click();
  await expect(menu).toBeVisible();
  await expect(menu.getByRole('menuitem')).toHaveText(['Профіль','Вийти']);
  await expect(page.getByText(displayName,{exact:true})).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(menu).not.toBeVisible();
  await expect(cabinet).toBeFocused();
  displayName='Оновлений профіль';
  await cabinet.click();
  await menu.getByRole('menuitem',{name:'Профіль'}).click();
  const dialog=page.getByRole('dialog',{name:'Кабінет'});
  await expect(dialog).toBeVisible();
  await expect(dialog.getByLabel('Ім’я')).toHaveValue(displayName);
  await expect(dialog.getByLabel('Логін')).toHaveValue('test');
  await expect(dialog.getByLabel('Роль')).toHaveText('Редактор');
  await expect(dialog.getByLabel('Логін')).toHaveAttribute('readonly','');
  await dialog.getByRole('button',{name:'Скасувати',exact:true}).click();
  await expect(dialog).toHaveCount(0);
  await expect(menu).not.toBeVisible();
  await page.setViewportSize({width:390,height:844});
  await page.getByRole('button',{name:'Відкрити меню',exact:true}).click();
  await cabinet.click();
  await expect(menu).toBeVisible();
  const menuBox=await menu.boundingBox();
  expect(menuBox.y).toBeGreaterThanOrEqual(0);
  expect(menuBox.x).toBeGreaterThanOrEqual(0);
  expect(menuBox.x+menuBox.width).toBeLessThanOrEqual(391);
  expect(menuBox.y+menuBox.height).toBeLessThanOrEqual(845);
  await menu.getByRole('menuitem',{name:'Вийти'}).click();
  await expect(form).toBeVisible();
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.locator('.pg-shell')).toHaveCount(0);
  await page.goto('/login-demo');
  await expect(form).toBeVisible();
  await expect(page).toHaveURL(/\/login$/);
  expect(directGoogle).toBe(0);
});

test('admin has Users page and creates account; other roles cannot open route',async({page})=>{
  let actor={id:'1',username:'test-admin',role:'admin',display_name:'Test Admin'};
  let records=[{...actor,status:'active'}],calls=[];
  await page.route('**/api/auth',async route=>{
    const body=route.request().postDataJSON();
    calls.push(body.action);
    if(body.action==='verify')return route.fulfill({json:{user:actor}});
    if(body.action==='listUsers')return route.fulfill(actor.role==='admin'?{json:{users:records,currentUserId:actor.id}}:{status:403,json:{error:'Forbidden'}});
    if(body.action==='createUser'){
      expect(actor.role).toBe('admin');
      expect(body.draft).toEqual({display_name:'New Editor',username:'new-editor',role:'editor',password:'abc123'});
      const user={id:'new',username:body.draft.username,role:body.draft.role,display_name:body.draft.display_name,status:'active'};
      records=[...records,user];return route.fulfill({status:201,json:{user}});
    }
    if(body.action==='setUserStatus'){
      expect(actor.role).toBe('admin');expect(body.id).toBe('new');expect(typeof body.enabled).toBe('boolean');
      records=records.map(user=>user.id===body.id?{...user,status:body.enabled?'active':'disabled'}:user);
      return route.fulfill({json:{user:records.find(user=>user.id===body.id)}});
    }
    if(body.action==='updateName'){
      expect(Object.keys(body).sort()).toEqual(['action','display_name']);
      actor={...actor,display_name:body.display_name};return route.fulfill({json:{user:actor}});
    }
    return route.fulfill({status:400,json:{error:'Invalid request'}});
  });
  await page.route('**/api/glossary',route=>route.fulfill({status:503,json:{error:'Fixture'}}));
  await page.route('**/api/sheets-read?*',route=>route.fulfill({status:503,json:{error:'Fixture'}}));
  await page.goto('/instruments');
  const cabinet=page.getByRole('button',{name:'Кабінет',exact:true});
  await cabinet.click();
  const menu=page.getByRole('menu',{name:'Кабінет'});
  await expect(menu.getByRole('menuitem',{name:'Користувачі'})).toBeVisible();
  await menu.getByRole('menuitem',{name:'Користувачі'}).click();
  await expect(page).toHaveURL(/\/users$/);
  await expect(page.getByRole('table',{name:'Користувачі'}).getByText('Test Admin')).toBeVisible();
  await expect(page.locator('tbody .pg-badge').getByText('Адміністратор',{exact:true})).toBeVisible();
  const createFab=page.locator('[data-pg-action="aside-fab-toggle"]');
  await expect(createFab).toHaveAccessibleName('Створити користувача');
  await expect(page.locator('#pg-fab-actions .pg-fab__item')).toHaveCount(0);
  await createFab.click();
  const dialog=page.getByRole('dialog',{name:'Створити користувача'});
  await dialog.getByLabel('Ім’я',{exact:true}).fill('New Editor');
  await dialog.getByLabel('Логін',{exact:true}).fill('new-editor');
  await dialog.getByLabel('Пароль',{exact:true}).fill('abc12');
  await dialog.getByRole('button',{name:/Роль/}).click();
  await page.getByRole('option',{name:'Редактор',exact:true}).click();
  await dialog.getByRole('button',{name:'Створити',exact:true}).click();
  await expect(dialog.getByText('Пароль: мінімум 6 символів',{exact:true})).toBeVisible();
  await dialog.getByLabel('Пароль',{exact:true}).fill('abc123');
  await dialog.getByRole('button',{name:'Створити',exact:true}).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByRole('table',{name:'Користувачі'}).getByText('New Editor')).toBeVisible();
  const ownSwitch=page.getByRole('switch',{name:'Доступ: Test Admin'});
  await expect(ownSwitch).toBeDisabled();
  await expect(page.locator('td[data-pg-column="status"] .pg-switch__copy')).toHaveCount(0);
  await expect(page.locator('td[data-pg-column="status"] .pg-switch__label')).toHaveCount(0);
  const memberSwitch=page.getByRole('switch',{name:'Доступ: New Editor'});
  await expect(memberSwitch).toBeChecked();
  await memberSwitch.click();
  await expect.poll(()=>records.find(u=>u.id==='new').status).toBe('disabled');
  await expect(memberSwitch).not.toBeChecked();
  await expect(memberSwitch).toBeEnabled();
  await memberSwitch.click();
  await expect.poll(()=>records.find(u=>u.id==='new').status).toBe('active');
  await expect(memberSwitch).toBeChecked();
  for(const role of ['editor','viewer']){
    actor={...actor,role};
    calls=[];
    await page.goto('/users');
    await expect(page).toHaveURL(/\/instruments$/);
    await expect(page.getByRole('table',{name:'Користувачі'})).toHaveCount(0);
    expect(calls).not.toContain('listUsers');
    await cabinet.click();
    await expect(menu.getByRole('menuitem',{name:'Користувачі'})).toHaveCount(0);
    await menu.getByRole('menuitem',{name:'Профіль'}).click();
    const profile=page.getByRole('dialog',{name:'Кабінет'});
    await expect(profile.getByLabel('Логін')).toHaveAttribute('readonly','');
    await expect(profile.getByLabel('ID користувача')).toHaveAttribute('readonly','');
    await expect(profile.getByLabel('Роль')).toHaveClass(/pg-badge/);
    if(role==='viewer'){
      await expect(profile.getByLabel('Ім’я')).toHaveAttribute('readonly','');
      await expect(profile.getByRole('button',{name:'Зберегти',exact:true})).toHaveCount(0);
      await profile.getByRole('button',{name:'Закрити',exact:true}).click();
      expect(calls).not.toContain('updateName');
      await expect(page.locator('.pg-sidebar__nav a[href="/instruments"], .pg-sidebar__nav a[href="/text-editor"], .pg-sidebar__nav a[href="/images"]')).toHaveCount(3);
      await expect(page.getByRole('button',{name:'Магія',exact:true})).toBeVisible();
      await page.goto('/text-editor');
      await expect(page).toHaveURL(/\/text-editor$/);
      await expect(page.getByRole('heading',{name:'Текстовий редактор',exact:true}).first()).toBeVisible();
      await page.goto('/images');
      await expect(page).toHaveURL(/\/images$/);
      await expect(page.getByRole('heading',{name:'Зображення',exact:true}).first()).toBeVisible();
      await expect(page.getByRole('button',{name:'Зберегти результат',exact:true})).toBeVisible();
    }else{
      await profile.getByLabel('Ім’я').fill('Updated '+role);
      await profile.getByRole('button',{name:'Зберегти',exact:true}).click();
      await expect(profile).toHaveCount(0);
      await cabinet.click();
      await expect(page.getByText('Updated '+role,{exact:true})).toBeVisible();
      await page.keyboard.press('Escape');
    }
  }
});

test('release catalog loads and writes only audit through authenticated endpoint',async({page})=>{
  await page.route('**/api/auth',route=>route.fulfill({json:{user:{id:'1',username:'test',role:'editor',display_name:'Editor'}}}));
  let completed=false;
  const row={ids:['188'],name:'Test review',etalonId:'147, 148, 147, ,149',productUrl:'https://etalon.sport-atlet.ua/p/run/h=table',available:true,level:'no_signals',ready:true,hasUa:true,hasRu:true};
  await page.route('**/api/catalog-review-completion*',route=>{
    if(route.request().method()==='PUT'){
      expect(route.request().postDataJSON()).toEqual({id:'188',completed:true});
      completed=true;return route.fulfill({json:{id:'188',completed:true}});
    }
    return route.fulfill({json:{writable:true,completed:completed?['188']:[],rows:[row]}});
  });
  await page.goto('/catalog-review');
  await expect(page.getByRole('heading',{name:'Перевірка описів',exact:true}).first()).toBeVisible();
  await expect(page.locator('#pg-aside-panel')).toHaveCount(0);
  await expect(page.locator('[data-pg-action="aside-toggle"]')).toBeHidden();
  await expect(page.locator('.pg-shell')).toHaveAttribute('data-pg-aside-mode','floating');
  const panel=page.getByRole('tabpanel');
  const badge=panel.locator('[data-pg-column="level"] .pg-badge');
  await expect(badge).toHaveText('Без ознак');
  await expect(badge).toHaveCSS('white-space','nowrap');
  await expect(panel.locator('th[data-pg-column="productCount"]')).toHaveCount(0);
  await expect(page.locator('.pg-shell__footer .pg-pagination__status')).toHaveText('Показано 1 з 1 (3)');
  await panel.locator('[data-pg-row-id="188"] .pg-checkbox__row').click();
  await page.getByRole('tab',{name:'Виконані',exact:true}).click();
  await expect(panel.locator('[data-pg-row-id="188"]')).toBeVisible();
  await expect(panel.locator('th[data-pg-column="ID"] + th[data-pg-column="productCount"]')).toHaveText('К-сть');
  const count=panel.locator('[data-pg-row-id="188"] [data-pg-column="productCount"] .pg-badge');
  await expect(count).toHaveText('3');
  await expect(panel.locator('[data-pg-row-id="188"] [data-pg-column="productCount"] [data-pg-tooltip]')).toHaveCount(0);
  await expect(count).toHaveAttribute('aria-label','Кількість карток товарів: 3');
  await expect(page.locator('.pg-shell__footer .pg-pagination__status')).toHaveText('Показано 1 з 1 (3)');
  expect(completed).toBe(true);
});

test('catalog refresh recovers from 503 and preserves last successful rows',async({page})=>{
  await page.route('**/api/auth',route=>route.fulfill({json:{user:{id:'1',username:'test',role:'editor',display_name:'Editor'}}}));
  let failed=true, label='First review', reads=0, etalonId='147,148';
  await page.route('**/api/catalog-review-completion*',route=>{
    reads++;
    return failed?route.fulfill({status:503,json:{error:'Google Sheets temporarily unavailable'}}):route.fulfill({json:{writable:true,completed:[],rows:[{ids:['188'],name:label,etalonId,available:true,level:'no_signals',ready:true,hasUa:true,hasRu:true}]}});
  });
  await page.goto('/catalog-review');
  const refresh=page.getByRole('button',{name:'Оновити з Google Sheets',exact:true});
  await expect(refresh).toBeVisible();
  await expect(refresh).toBeEnabled();
  failed=false;await refresh.click();
  await expect(page.getByRole('tabpanel').locator('[data-pg-row-id="188"] [data-pg-column="name"]').getByText('First review',{exact:true})).toBeVisible();
  failed=true;await refresh.click();
  await expect(refresh).toBeEnabled();
  await expect(page.getByRole('tabpanel').locator('[data-pg-row-id="188"] [data-pg-column="name"]').getByText('First review',{exact:true})).toBeVisible();
  failed=false;label='Updated review';etalonId='147,148,149';await refresh.click();
  await expect(page.getByRole('tabpanel').locator('[data-pg-row-id="188"] [data-pg-column="name"]').getByText('Updated review',{exact:true})).toBeVisible();
  await expect(page.locator('.pg-shell__footer .pg-pagination__status')).toHaveText('Показано 1 з 1 (3)');
  expect(reads).toBeGreaterThanOrEqual(4);
});

test('unavailable card description is passive main-tone text, active copy remains a button',async({page})=>{
  await page.route('**/api/auth',route=>route.fulfill({json:{user:{id:'1',username:'test',role:'editor',display_name:'Editor'}}}));
  let hasUa=true;
  await page.route('**/api/catalog-review-completion*',route=>route.fulfill({json:{writable:true,completed:[],rows:[{ids:['188'],name:'Partial description',etalonId:'147,148',available:true,level:'no_signals',ready:false,hasUa,hasRu:false}]}}));
  await page.goto('/catalog-review');
  await page.locator('.pg-view-switch .pg-segment-switch__label[aria-label="Картка"]').click();
  const card=page.getByRole('region',{name:'Картка: До виконання'}).locator('[data-pg-row-id="188"]');
  await expect(card.getByRole('button',{name:'Скопіювати UA'})).toBeEnabled();
  await expect(card.getByRole('button',{name:'Скопіювати RU'})).toHaveCount(0);
  const missing=card.locator('.pg-button-group__unavailable');
  await expect(missing).toHaveText('Тексту поки нема');
  await expect(missing).toHaveCSS('color','rgb(17, 56, 85)');
  await expect(missing).toHaveCSS('background-color','rgba(0, 0, 0, 0)');
  hasUa=false;
  await page.getByRole('button',{name:'Оновити з Google Sheets',exact:true}).click();
  await expect(card.getByRole('button',{name:/Скопіювати/})).toHaveCount(0);
  await expect(missing).toHaveCount(1);
  await expect(missing).toHaveText('Тексту поки нема');
  const group=card.getByRole('group',{name:'Копіювання описів'});
  await expect(group.locator(':scope > *')).toHaveCount(1);
  const [slot,bounds]=await Promise.all([missing.boundingBox(),group.boundingBox()]);
  expect(Math.abs(slot.x+slot.width/2-bounds.x-bounds.width/2)).toBeLessThanOrEqual(1);
});

test('viewer cannot submit catalog audit even if snapshot erroneously advertises writable',async({page})=>{
  await page.route('**/api/auth',route=>route.fulfill({json:{user:{id:'1',username:'test',role:'viewer',display_name:'Viewer'}}}));
  let puts=0;
  await page.route('**/api/catalog-review-completion*',route=>{
    if(route.request().method()==='PUT'){puts++;return route.fulfill({status:403,json:{error:'Forbidden'}});}
    return route.fulfill({json:{writable:true,completed:[],rows:[{ids:['10000001'],name:'Read only',etalonId:'147',productUrl:'https://etalon.sport-atlet.ua/p/run/h=table',available:true,level:'high',ready:true,hasUa:true,hasRu:true}]}});
  });
  await page.goto('/catalog-review');
  await expect(page.getByRole('checkbox',{name:'Read only'})).toBeDisabled();
  expect(puts).toBe(0);
});
