# Activity Audit — глобальна атрибуція та журнал дій

Статус: IMPLEMENTED / OPEN до live-приймання. 12.12.2026: спільне ядро, Catalog Review, Glossary writer та Accounts mutations у work. 

## Мета й межі

Єдиний серверний механізм фіксує підтверджені зміни робочих записів і керування акаунтами: хто, коли, у якому модулі, над якою сутністю та що змінив. Не записує всі кліки, введення, буфер обміну, перегляди чи екран. Читання та UI-анімації не є бізнес-мутаціями. Без паролів, password_hash, токенів, cookies, секретів, повних HTML-описів чи довільного тіла HTTP-запиту. Зміни — allowlist полів, мінімальні значення, безпечні метадані; для довгих текстів достатньо факту зміни/хешу. Не зберігати облікові дані в журналі.

## Ідентичність

Використовувати чинні `server/auth/session.js`, `server/auth/accounts.js`, `Users.id` як opaque string. Нові ID — послідовні тризначні числа 101–999 (у серверному контракті рядки); історичні opaque ID підтримуються читачем. Не змінювати видані ID без міграції посилань та сесій і не створювати другий реєстр авторизації. Actor визначає сервер через перевірену активну сесію та актуальну роль; клієнт не може передавати actor_id як авторитетне значення. Service Account є транспортом, а не особою. Системний імпорт — окремий явно зареєстрований principal; зовнішня ручна зміна Google Sheets не має підтвердженої атрибуції Pinguin.

Local work без входу: читання та демо зберегти; реальні мутації з обов'язковою атрибуцією вимагають підтвердженої сесії або явно дозволеного системного principal, не припускати admin і не вигадувати ID. Існуючий verifyLocalApiSession є основою для авторизованих локальних записів. Зміни прав і поведінки local work вводити поетапно.

## Поточний стан запису (проєкція)

Catalog Review: додати заголовок `audit_by` безпосередньо після `audit` за іменами колонок, а не фіксованою літерою. `audit=true` — записати Users.id того, хто підтвердив; `audit=false` — очистити поточний audit_by, але зберегти автора скасування в журналі. Повторне підтвердження вже встановленого стану — no-op, не перезаписувати автора. 255 історичних TRUE відновлено за прямим розпорядженням власника з підтвердженим Users.id; історичні timestamps невідомі, нові події перевірок не вигадано. Запис boolean та actor в одному batchUpdate, повторне читання обох значень. Reader/schema resolver працює за заголовками. Автор не замінює local_id групи. Поле audit_by містить тільки ідентифікатор, без username/display_name/email. Каталог доступний за Reader link у поточній архітектурі, тому навіть opaque actor ID може бути кореляційним ідентифікатором: перед live інтеграцією погодити видимість поля (приватне джерело/псевдонім) та доступ до книги. Не змінювати sharing автоматично.

## Центральний журнал

Зберігання — окремий durable аркуш ActivityLog приватної Users Database, доступний серверному writer; майбутнє адміністраторське читання тільки через сервер. Не публічна вкладка каталогу, не localStorage, не Vercel ephemeral FS, не Users sheet із доступними клієнтові секретами. Логічна append-only історія; обмежені права доступу, резервні копії, політика строку зберігання. Google Sheets не забезпечує незмінності від власника; не називати журнал tamper-proof.

Поля: event_id (UUID, стабільний на повтор операції), actor_id, timestamp (UTC server), module, action, entity_id (opaque), changes (allowlist), status. Для різних джерел target identity включає namespace/registry. Визначити action enum на сервері: catalog.audit.set, catalog.audit.clear, glossary.entry.add/edit/move, glossary.form.edit, glossary.e_additive.edit, account.create/status/name; доповнювати тільки за контрактом. Метадані не використовують довільний клієнтський текст як ім'я події.

## Узгодженість

Google Sheets batchUpdate атомарний в одній книзі, не між книгами. Приватний журнал і бізнес-таблиця мають різні межі транзакцій. Не писати лог тільки після зміни (ризик втрати автора після timeout). Протокол: durable intent з event_id перед мутацією; атомарна бізнес-зміна з actor і correlation marker там, де це підтримує джерело; readback; terminal event/стан committed. Відома відмова — failed; невідомий результат — pending/uncertain до перевірки, не failed і не автоматичний повтор. Для target без durable correlation marker відновлення має явно показувати неоднозначність, не вгадувати за збігом значення. Відсутність доступного журналу блокує нову атрибутовану мутацію до запису intent. Повтор запиту з event_id не створює подвійного бізнес-ефекту; конкурентні зміни, редагування напряму в Sheets і переміщення рядків потребують окремих гарантій. До приймання перевірити сценарії відмови кожної фази.

## Порядок інтеграції

1. Спільний server-side Activity Audit API, приватне сховище і schema, тести actor/role, redaction, event lifecycle, idempotency та reconciliation.
2. Catalog Review — audit_by, атомарний запис та перевірка; reader/viewer без запису; історичні TRUE невідомі.
3. Glossary writer (Terms, ServingForms, EAdditives), Accounts mutations (createUser/setUserStatus/updateName), збереження чинних дозволів.
4. Майбутні writer-и використовують спільний механізм, не власні журнали. Адміністраторський перегляд журналу й статистика за actor_id, module/action — після перевірки сховища/політики доступу. 

Джерела: [OWASP Logging Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html), [Google Sheets batchUpdate](https://developers.google.com/workspace/sheets/api/reference/rest/v4/spreadsheets/batchUpdate). Локальні джерела: server/auth/accounts.js, server/auth/session.js, server/integrations/local-api-proxy.js, server/integrations/catalog-review-store.js, server/integrations/glossary-writer.js, vite.config.js.

## Реалізація першого етапу

- `server/integrations/activity-audit.js`: спільний серверний API `createActivityAudit({append})`, адаптер `createSheetsActivityAudit({getAccessToken})`. Закритий allowlist дій і значень, UUID події, UTC, durable intent перед мутацією, append-only committed/uncertain. Без автоматичних повторів мутації. Ідентифікатор події стабільний між фазами; HTTP idempotency/reconciliation worker ще не реалізовані. No-op повтор audit не змінює автора.
- Сховище першого етапу — окремий аркуш `ActivityLog` у приватній Users Database, не аркуш Users. Права перевірено: власник + чинний Service Account writer; загального доступу немає. Це дозволяє не створювати другий секрет/книгу й не змінювати sharing. У журналі тільки opaque ID, action, target, boolean зміна, UTC, статус; жодних паролів. Адмінський UI та політика строку зберігання ще не реалізовані.
- Catalog Review: `audit_by` після audit, два updateCells в одному batchUpdate, note на audit_by містить UUID події для кореляції; readback перевіряє boolean, actor і note. Немає транзакції між двома книгами; при невідомому результаті зберігається intent/uncertain. При недоступному журналі нова мутація блокується. Історичний backfill за прямим розпорядженням власника не є новими подіями перевірки.
- Local work без входу лишається доступним для читання; реальний запис audit тільки після verifyLocalApiSession з admin/editor, за наявності Service Account. Ізольований UI-test не пише живі дані. Hosted права не розширено. Reader-link каталог містить лише явно погоджений opaque Users.id; sharing не змінено. Не експортувати приватний ActivityLog у каталог.

## Розширення глобального механізму

- Фактична міграція: у «Перевірка текстів» додано T / audit_by, заповнено 255 TRUE на підтверджений активний editor ID за прямою вказівкою власника. Усі audit збережено; FALSE без автора. ActivityLog створено (gid 1846202612), sharing не змінено. Старі timestamps не реконструйовано.
- `createGlossaryWriter`: intent і committed/uncertain для add/edit/delete/move Terms/Units/інваріантів, ServingForms, EAdditives. Entity ID = registry + ':' + stable ID, changes — тільки changed=true або from/to registry; raw тексти/назви не пишуться. Локальний production proxy передає чинну сесію, UI-test без реального actor не має live запису.
- `createAccounts`: журналюються createUser (role), setUserStatus (enabled), updateName (changed=true); використовується актуальний current account після повторної серверної перевірки. Ім'я, логін, паролі та хеші не записуються. Зміни прав не розширено; viewer може змінити лише власне display_name.
- Для glossary/accounts committed означає успішну відповідь атомарного batchUpdate, не окремий readback. При timeout невідомий результат лишається uncertain; у цих джерелах немає окремого correlation marker, тому автоматичне reconciliation ще не підтримується. Журнал не є повним forensic журналом або криптографічно незмінним.

## Вхід до акаунта

`account.login` — лише успішна явна автентифікація, власний Users.id, поле changes.last_login з точним серверним UTC timestamp; не пароль, IP, токен або cookie. `accounts.recordLogin()` використовує спільний Activity Audit, записує тільки Users.last_login і перевіряє актуальний auth_version. Verify/refresh не створюють події входу. Live-приймання OPEN; старі дати не відновлюються без доказів.

Viewer після зміни політики: account.name заборонено, account.login лишається службовою операцією; усі бізнес-мутації лише admin/editor за чинним allowlist.

12.12.2026: Users містить 101–105; власник переніс попередні UUID, 255 audit_by вже дорівнюють 104, ActivityLog не містить подій. Подальші нові акаунти мають тризначні ID; event_id лишається UUID незалежно від actor_id.
