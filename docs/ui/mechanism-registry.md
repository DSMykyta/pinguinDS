# Реєстр механізмів Pinguin Next

Єдина карта власників активного коду `work` (без runtime-реєстрації: модулі не залежать від цього документа). Перед будь-якою новою реалізацією знайти за призначенням і синонімами, відкрити чинний API, CSS, тести та відповідний legacy/архів. Розширити наявного власника, якщо семантика збігається. Якщо відрізняється — зафіксувати причину в контракті, зареєструвати новий механізм і перевірити, що він не повторює поведінку або стилі. Реєстр змінюється в тому самому коміті. Власники, а не дублікати фабрик; діючі механізми не імпортують реєстр.

Автоматична перевірка `tests/mechanism-registry.test.js` контролює наявність кожного активного нетестового файла src у реєстрі та відсутність застарілих записів. Семантичний збіг потребує огляду людиною/агентом — тест не вміє визначати його автоматично. Зміни поведінки та нові production-споживачі вже зареєстрованого механізму також фіксуються в його розділі або пов'язаному канонічному контракті в тому самому коміті. Не дублювати записи шляхів файлів; індекс файлів і опис поведінки — різні рівні перевірки. Під час аудиту історії звіряти актуальний код, не відновлювати скасовані рішення.

## Активні власники

### src/app — Маршрути, типи сторінок, реєстр сторінок

- `src/app/page-registry.js`
- `src/app/page-types.js`
- `src/app/release-app.js`
- `src/app/router.js`

### src/core — Тема та збереження налаштувань

- `src/core/auth-api.js`
- `src/core/access-policy.js`
  - Глобальна політика viewer: спільні дані read-only, локальні інструменти й FAB доступні, без Google Sheets переходів, серверні canMutate; [контракт](account.md#viewer--тільки-перегляд).
- `src/core/claim-rules.js`
- `src/core/claim-rules-source.js`
- `src/core/product-safety.js`
  - P0: внутрішній незнімний набір заборон і кількісних меж, використовує той самий Claim Rules matcher, чинні Badge/Reveal та copy/audit guards. [Контракт](claim-rules.md#p0--внутрішній-контроль-речовин).
- `src/core/clipboard.js`
- `src/core/e-additives.js`
- `src/core/brands.js`
- `src/core/glossary.js`
- `src/core/morphology.js`
- `src/core/glossary-rules.js`
- `src/core/composition-grammar.js`
- [Граматика складів](../research/composition-grammar.md): індекс і обмежені ботанічні конструкції, опційний snapshot, OPEN до live даних.
- `src/core/release-mode.js`
- `src/core/sheet-access.js`
- `src/core/sheet-columns.js`
- `src/core/preferences.js`
- `src/core/pwa.js`
- [Встановлення PWA](pwa.md): єдиний власник browser prompt та standalone-переходів; Sidebar використовує чинний IconButton. Без Service Worker та кешування.
- **Постійне подання колекцій (08.12.2026):** `CollectionView` є єдиним власником вибору table/tiles/card через `createStoredChoice`. Для кожної колекції з двома або більше режимами обов’язковий стабільний `modeStorageKey`; зберігається при кожній зміні, відновлюється до першого render. Не дублювати у feature чи ViewSwitch. Ключі незалежні за сторінкою/вкладкою, існуючі ключі збережені. [Контракт](collection-view.md#постійне-подання-колекцій).
- `src/core/theme.js`
- `src/core/yield-to-paint.js`

### src/features/account — Кабінет поточного користувача

- `src/features/account/account-dialog.js`
- `src/features/account/role-badge.js`
- `src/features/account/users-manifest.js`
- `src/features/account/users-page.js`
- [Контракт](account.md): чинний Auth verify, Sidebar IconButton, Menu («Профіль», «Вийти»), Dialog, Input; лише власний профіль, без окремого транспорту та CSS.

### src/features/brands — Окрема сторінка /brands між текстами й зображеннями

- `src/features/brands/manifest.js`
- `src/features/brands/index.js`
- [Контракт Brands](brands.md): окремий аркуш, спільний транспорт, CollectionView та CollectionPageControls, таблиця і плитки, спільний PhotoCharm; без локальних стилів.

### src/features/e-additives — Незалежний перегляд E-добавок

- `src/features/e-additives/index.js`
- [Контракт E-добавок](e-additives.md): незалежний snapshot, CollectionView, ручне оновлення з Button Loading.
- `src/features/e-additives/e-additives.css`

### src/features/glossary — Реєстр термінів, локальний імпорт, перегляд та редактор

- `src/features/glossary/index.js`
- `src/features/glossary/manifest.js`
- `src/features/glossary/page.js`
- `src/features/glossary/record-dialog.js`
- [Контракт Глосарію](glossary.md): CollectionView, ручне оновлення з Button Loading, Workspace/FormDialog для записів.

### src/features/serving-forms — Реєстр форм випуску

- `src/features/serving-forms/index.js`
- `src/features/serving-forms/record-dialog.js`
- [Контракт](serving-forms.md): спільний snapshot Glossary, CollectionView, FormDialog; чинне відмінювання та синоніми, без нового CSS.

### src/features/instruments — Окрема робоча сторінка таблиць

- `src/features/instruments/index.js`
- `src/features/instruments/manifest.js`

### src/features/text-editor — Робочий редактор і перевірка описів

- `src/features/text-editor/index.js`
- `src/features/text-editor/manifest.js`
- `src/features/text-editor/text-editor.css`
- [Контракт перевірки описів](claim-rules.md): чинні Tabs і Rich Text Editor; чернетка в поточній вкладці, джерело BannedClaims; стандартний Aside з Disclosure та лічильниками різних збігів; круглі кнопки очищення, оновлення правил і довідки у шапці, спільні Dialog і Toast, спільна поверхня Tooltip при наведенні на підсвічену фразу.

### src/features/catalog-review — Тимчасова черга редакторського аудиту (OPEN)

- `src/features/catalog-review/catalog-review.css`
- `src/features/catalog-review/index.js`
- `src/features/catalog-review/manifest.js`
- `src/features/catalog-review/catalog.json`
- `src/features/catalog-review/reviews.json`
- [Контракт](catalog-review.md): існуючі Tabs, CollectionView, Checkbox, Badge, Link, Pagination, Clipboard; feature CSS лише для групування бейджів і посилань, без нового табличного UI. Ідентичність 12.12.2026: постійний восьмизначний `local_id`, вихідні XML ID у `offer_ids`, `etalon_id` окремий; нові імпорти не перегенеровують ключі.

### src/features/table-generator — Незалежний документ складу

- `src/features/table-generator/index.js`
- `src/features/table-generator/capabilities.js`
- `src/features/table-generator/language-control.js`
- `src/features/table-generator/model.js`
- `src/features/table-generator/draft.js`
- `src/features/table-generator/templates.js`
- `src/features/table-generator/serving-language.js`
- `src/features/table-generator/serving-validation.js`
- `src/features/table-generator/mass.js`
- `src/features/table-generator/essential-amino-acids.js`
- `src/features/table-generator/nutrient-mass-share.js`
- `src/features/table-generator/nutrition-quantity.js`
- `src/features/table-generator/nutrition-labels.js`
- `src/features/table-generator/sugar-claims.js`
- `src/features/table-generator/nutrition-references.js`
- `src/features/table-generator/nutrition-claims.js`
- `src/features/table-generator/nutrition-checks.js`
- `src/features/table-generator/nutrition-quality.js`
- `src/features/table-generator/row-hints.js`
- `src/features/table-generator/row-hint-badges.js`
- `src/features/table-generator/correction-suggestions.js`
- `src/features/table-generator/export.js`
- `src/features/table-generator/copy-result.js`
- `src/features/table-generator/magic-clipboard.js`
- `src/features/table-generator/magic-parser.js`
- `src/features/table-generator/magic-dialog.js`
- `src/features/table-generator/magic-dialog.css`
- [Контракт «Магії»](table-magic.md)
- [Масова частка, EAA та похідні Badge](table-row-hints.md)
- [Контракт генератора](table-generator.md): UA/RU/EN, словникова діагностика та Corrections за ready snapshot, VerticalReel для окремих збігів, Reveal Panel для Badge та доступності копіювання, connected XS ButtonGroup дії `tertiary/soft`.
- [Запланована інтеграція словників Sheets (не runtime)](../research/sheets-rule-integration.md)

### src/features/login-demo — Спільна форма входу та її work-only демонстрація, споживач CloudGradient

- `src/features/login-demo/index.js`
- `src/features/login-demo/login-demo.css`
- `src/features/login-demo/manifest.js`

### src/features/tools — Демонстрації, споживачі UI (не власники глобальних механізмів)

- `src/features/tools/advanced-field-demo.css`
- `src/features/tools/advanced-field-demo.js`
- `src/features/tools/badge-demo.css`
- `src/features/tools/badge-demo.js`
- `src/features/tools/button-demo.css`
- `src/features/tools/button-demo.js`
- `src/features/tools/complex-structures-demo.css`
- `src/features/tools/complex-structures-demo.js`
- `src/features/tools/data-views-demo.css`
- `src/features/tools/data-views-demo.js`
- `src/features/tools/dialog-demo.css`
- `src/features/tools/dialog-demo.js`
- `src/features/tools/field-demo.css`
- `src/features/tools/field-demo.js`
- `src/features/tools/focus-carousel-demo.css`
- `src/features/tools/focus-carousel-demo.js`
- `src/features/tools/holographic-foil-demo.css`
- `src/features/tools/holographic-foil-demo.js`
- `src/features/tools/scroll-fade-demo.js`
- `src/features/tools/scroll-fade-demo.css`
- `src/features/tools/stamp-demo.js`
- `src/features/tools/stamp-demo.css`
- `src/features/tools/image-field-demo.css`
- `src/features/tools/image-field-demo.js`
- `src/features/tools/index.js`
- `src/features/tools/input-demo.css`
- `src/features/tools/input-demo.js`
- `src/features/tools/link-demo.css`
- `src/features/tools/link-demo.js`
- `src/features/tools/listbox-demo.css`
- `src/features/tools/listbox-demo.js`
- `src/features/tools/manifest.js`
- `src/features/tools/media-library-demo.css`
- `src/features/tools/media-library-demo.js`
- `src/features/tools/menu-demo.css`
- `src/features/tools/menu-demo.js`
- `src/features/tools/photo-charm-fallback.svg`
- `src/features/tools/photo-gallery-demo.css`
- `src/features/tools/photo-gallery-demo.js`
- `src/features/tools/rich-text-editor-demo.css`
- `src/features/tools/rich-text-editor-demo.js`
- `src/features/tools/section-navigator-demo.css`
- `src/features/tools/section-navigator-demo.js`
- `src/features/tools/thinking-progress-demo.css`
- `src/features/tools/thinking-progress-demo.js`
- `src/features/tools/toast-demo.css`
- `src/features/tools/toast-demo.js`
- `src/features/tools/wave-progress-demo.css`
- `src/features/tools/wave-progress-demo.js`

### src/main.js — Entry point і lifecycle глобальних сервісів

- `src/main.js`

### src/shell/aside — Aside, глобальний FAB

- `src/shell/aside/aside.css`
- `src/shell/aside/aside.js`
- `src/shell/aside/fab.css`
- `src/shell/aside/fab.js`

### src/shell — Shell, outlet, повідомлення маршруту

- `src/shell/page-outlet.js`
- `src/shell/route-message.js`
- `src/shell/shell-view.js`
- `src/shell/shell.js`
- [Compact toolbar](../shell.md): ≤640px HeaderActions/Search/Aside trigger і FAB переміщуються у чинний Footer, без дублювання; Aside відкривається над ним.
- **Одиночна вкладка:** спільні Tabs відкривають її вміст без кнопки і без панелі, а Sidebar показує маршрут прямим посиланням. За двох і більше вкладок панель і мобільна група з’являються автоматично. Налаштування на рівні окремої сторінки не потрібне.
- [Мобільний drawer](../shell.md): Shell реєструє Tabs через PageOutlet, керує backdrop/stacking/inert/focus, Sidebar приймає tablist активного маршруту. Без feature-specific breakpoint для вкладок.

### src/shell/route-message.css — Композиція Shell / feature

- `src/shell/route-message.css`

### src/shell/search — Пошук

- `src/shell/search/search.css`
- `src/shell/search/search.js`
- Compact Search ≤640px: один input, спільна Button-дія для розкриття, активний запит у згорнутому стані, Enter/outside click не очищають фільтр. [Контракт Shell](../shell.md).

### src/shell/shell.css — Композиція Shell / feature

- `src/shell/shell.css`

### src/shell/sidebar — Sidebar

- `src/shell/sidebar/sidebar.css`
- `src/shell/sidebar/sidebar.js`
- **Мобільні меню з підпунктами (≤1080px, погоджено 2026-12-02).** Заголовок групи компактний і згортає її через спільний `createDisclosure()` із тією самою стрілкою та поведінкою, що в Aside таблиць, без локального перевизначення. Для згорнутої групи показується кількість підпунктів після крапки-посередині (`·`); у розгорнутій групі лічильник прихований. Вкладені пункти використовують чинний `pg-button--nav-item`: без іконок і додаткового лівого відступу, з легшим текстом та підсвіткою на всю ширину рядка. Підсвітка підпунктів починається й закінчується там само, де підсвітка звичайних пунктів. Згортання групи не закриває Sidebar.
- Правило спільне для всіх маршрутів із мобільними підпунктами, зокрема «Інструментів» і «Демонстрацій». Усі групи залишаються компактними заголовками зі стрілкою незалежно від активного маршруту. Активна група використовує реальні вкладки; в інших групах підпункти з тих самих маніфестів відкривають потрібну вкладку маршруту. Одиночний маршрут без підпунктів, як-от «Демо входу», є компактним посиланням без стрілки й іконки. Не дублювати живі вкладки й не створювати окремий компонент для нових меню. Десктоп і розмиття Sidebar не змінюються. [Контракт навігації](../page-navigation.md#мобільна-піднавігація--рішення-2026-11-30).

### src/styles — Design tokens, Motion Physics, глобальний selection та foundation

- `src/styles/foundation.css`
- `src/styles/tokens.css`

### src/ui/split-button — Основна дія + меню Material 3

- `src/ui/split-button/split-button.js`
- `src/ui/split-button/split-button.css`
- [Контракт](split-button.md)

### src/ui/badge — Пасивні індикатори Dot, Numeric, Text, Split; overlay та статуси

- `createBadgeSummary()` — обов'язковий глобальний API компактних списків бейджів: перше значення та `+N` з копійованим Tooltip; E-добавки, XML catalog-review, демо Badge Summary. [Контракт](badge.md).

- `src/ui/badge/badge.css`
- `src/ui/badge/badge.js`
- [Контракт і дослідження](badge.md): Corrections використовує декоративну підкладку чинного Text Badge `danger/soft` за Range; без нового skin, текст лишається editable.

### src/ui/button-group — Групи кнопок і навігаційні групи

- `src/ui/button-group/button-group.css`
- `src/ui/button-group/button-group.js`
- [ButtonGroup](button-group.md): опційний `disabledLabel` для пасивного тексту у слоті недоступної action-дії.

### src/ui/button — Кнопки, варіанти та іконкові дії

- `src/ui/button/button.css`
- `src/ui/button/button.js`
- [Hold to Confirm](hold-to-confirm.md): opt-in шарм `mountButtonHoldConfirm()` на чинних Button/IconButton; визначена заливка, скасування, доступна альтернатива через Confirm; демо Button. Не є Loading або новим skin.
- [Контракт Button](button.md) та [інвентар](button-inventory.md). Явний `foreground:'white'` для solid — спільний опційний API; копіювання картки catalog-review, демо Button, state layers від semantic solid ([кольори](semantic-colors.md)). `setButtonLoading` / `withButtonLoading`: сім центрованих морф-фігур Material 3, 22px або 18px mini; reduced motion — статична фігура. Production: активна кнопка Dialog (включно з Workspace Refresh), `refresh-glossary` і `refresh-e-additives` у Header, копіювання описів catalog-review (картка й таблиця, від запиту до Clipboard); демо: `button-demo.js`. Регресії refresh: `tests/e2e/material-loading.spec.js` ([984648ec](https://github.com/DSMykyta/pinguinV5/commit/984648ec4d486dff77fba418d58365c6ec0edec7)).

### src/ui/cell-editor — Floating Cell Editor, редагування без reflow

- `src/ui/cell-editor/cell-editor.css`
- `src/ui/cell-editor/cell-editor.js`
- [Контракт](cell-editor.md)

### src/ui/checkbox — Множинний вибір, indeterminate

- `src/ui/checkbox/checkbox.css`
- `src/ui/checkbox/checkbox.js`

### src/ui/empty-state — Глобальний порожній стан робочих областей

- `src/ui/empty-state/empty-state.js`
- `src/ui/empty-state/empty-state.css`
- [Обов’язковий контракт](empty-state.md): текст поверх чинної tertiary CloudGradient, CollectionView та PhotoGallery, без декоративних фото в редакторах.

### src/ui/cloud-gradient — Спільна одноколірна WebGL-хмара входу та вітання

- `src/ui/cloud-gradient/cloud-gradient.css`
- `src/ui/cloud-gradient/cloud-gradient.js`

### src/ui/code-surface — Оформлення коду

- `src/ui/code-surface/code-surface.css`

### src/ui/drag-reorder — Вертикальне перетягування реальних елементів

[Контракт](drag-reorder.md)

- `src/ui/drag-reorder/drag-reorder.js`
- `src/ui/drag-reorder/drag-reorder.css`

### src/ui/collection-view — Таблиці, плитки, сортування, фільтри, щільність, автоматичне центрування кнопок/Checkbox (бейджі ліворуч)

- `src/ui/collection-view/collection-filters.js`
- `src/ui/collection-view/collection-header.js`
- `src/ui/collection-view/collection-view.css`
- Document table compact: 40px зовнішні рейки, єдиний Delete переноситься в наявний Menu/Toolbar на ≤640px. [Контракт](table-generator.md).
- `src/ui/collection-view/collection-view.js`
- Компактні записи ≤640px: primary + `mobileSummary`, решта полів через чинний mini IconButton/disclosure; збіги пошуку видимі, desktop і модель незмінні. Глосарій використовує той самий columns toggle. [Контракт](collection-view.md).
- [Compact records](collection-view.md): один DOM таблиці, primary + label/value, disclosure чинних column controls; document tables зберігають два editable стовпці.
- `src/ui/collection-view/collection-page-controls.js`
- `src/ui/collection-view/table-group-layout.js`
- **Зовнішня дія галереї:** `renderCardAction(row,{signal,card})` — один спільний слот активного запису, нерухомий відносно переходу; обидва сусіди лишаються видимими, звичайне гортання використовує BodyTransition.reposition за ID, змахування — тільки для вилученої активної картки; feature визначає бізнес-умови, кнопки та завершення. Catalog-review використовує чинні XS/L ButtonGroup, success/soft і Tooltip недоступності audit; L/XL мають спільний розмір шрифту 24/32px ([ButtonGroup](button-group.md)). [Контракт](collection-view.md#дія-активної-картки).
- [Контракт CollectionView](collection-view.md): A/B/C, спільний EmptyState / Material Loader, opacity crossfade тіла зі збереженням шапки та фокуса; ручне оновлення наявних даних — Button Loading у Header.

### src/ui/compound-field — Двомовне поле та Select + Input зі split-геометрією

- `src/ui/compound-field/compound-field.css`
- `src/ui/compound-field/compound-field.js`
- `src/ui/compound-field/language-charm.js`
- [Контракт](compound-field.md): Language Charm — перевірка кириличного алфавіту та точних збігів глосарію на наявному мовному Badge; латиниця дозволена, споживачі CompoundField, Глосарій, Форми випуску та демо.
- `pg-compound-field-stack` є опційною одноколонковою розкладкою форми в Workspace: 50% ширини області вмісту, 100% на екранах ≤720px. `createFieldStack()` використовується для полів редакторів Глосарію, Форм випуску, Е-добавок і записів у «Макетах даних». Медіасекції, зокрема «Фото» в Е-добавках, монтуються окремо на повну ширину. Розмір і навігація спільного Dialog не змінюються.

### src/ui/combobox — Поле з пошуком і варіантами

- `src/ui/combobox/combobox.css`
- `src/ui/combobox/combobox.js`

### src/ui/data-row — Спільний рядок даних

- `src/ui/data-row/data-row.css`
- `src/ui/data-row/data-row.js`
- Поточний (`aria-current=true`) і вибраний (`data-pg-selected=true`) рядки використовують один штатний фон `--pg-color-selected`. PhotoGallery синхронізує стан вибору з Checkbox; зняття вибору залишає підсвіченим лише поточне фото.

### src/ui/busy-overlay — Блокувальний стан тривалої операції

Native top layer, світлий за темою veil і спільні Material loading keyframes. `createMaterialLoader({label})` перевикористовує той самий індикатор без top layer/veil для стану B порожніх колекцій. За замовчуванням візуальний стан з'являється після 200ms незавершеної операції, блокування взаємодії діє від початку. Переклад складу використовує `runWithBusyOverlay(task,{variant:'thinking',delay:0})` із чинним ThinkingProgress біля верхнього краю viewport; решта операцій за замовчуванням `material`. Не підмінює Dialog чи прогрес кнопки.

- `src/ui/busy-overlay/busy-overlay.css`
- `src/ui/busy-overlay/busy-overlay.js`
- `mountMaterialLoading(region,{label,delay})` — спільний неблокувальний стан порожньої області на основі чинного `createMaterialLoader`: aria-busy від початку, видимий індикатор та aria-describedby лише після спільної затримки 200ms, очищення таймера при успіху/помилці/скасуванні. PageOutlet для всіх маршрутів і початкова перевірка сесії. Без додаткових скінів.

### src/ui/dialog — Модалки, підтвердження, lifecycle, overlay

[Atmospheric Glass](dialog.md#atmospheric-glass--2026-11-27): спільне темне скло, чотири хмарні градієнти, розріджене зерно, 80s transform/opacity на native backdrop, decision без просторового руху; колір і motion у `src/styles/tokens.css`, без live blur.

- `src/ui/dialog/dialog.css`
- `src/ui/dialog/dialog.js`
- `src/ui/dialog/frost-grain.svg`

### src/ui/field — Оболонка полів, label, validation

- `src/ui/field/field.css`
- `src/ui/field/field.js`
- `src/ui/field/support.js`
- Dropzone: розширення вниз, нерухомий верхній рядок та рівні відступи компактних аксесуарів за спільними токенами. [Контракт Field](field.md).
- Другорядне пояснення, зокрема причина захисту поля «Категорія» у Глосарії, передається параметром `info` до спільного Field: іконка праворуч від підпису, підказка при наведенні й фокусі, опис доступний допоміжним технологіям. Зразок: «Ціна товару» в демонстрації Field. Використовувати той самий механізм у Input, Select і Listbox; важливі інструкції й помилки лишаються видимими під полем.

### src/ui/focus-carousel — Горизонтальний scroll snap та фокус від позиції — опційне зациклення й автопрокрутка

- `src/ui/focus-carousel/focus-carousel.css`
- `src/ui/focus-carousel/focus-carousel.js`

### src/ui/form-dialog — Форма в Dialog

- `src/ui/form-dialog/form-dialog.js`

### src/ui/holographic-foil — Голографічне змішування, спектр, відблиск і нахил від курсора

- `src/ui/holographic-foil/holographic-foil.css`
- `src/ui/holographic-foil/holographic-foil.js`
- [Ticket motion](holographic-foil.md#ticket-motion--2026-12-12-замінює-попередні-параметри-руху): ±6°, 1100px, 1.018, 220ms; оптичний матеріал не змінено.

### src/ui/icon — Material Symbols та API іконок

- `src/ui/icon/apache-2-license.txt`
- `src/ui/icon/icon.js`
- `src/ui/icon/material-symbols.js`

### src/ui/image-fallback — Спільний декоративний fallback для фото

- `src/ui/image-fallback/image-fallback.js`
- `src/ui/image-fallback/image-policy.js`
- [Контракт Image Fallback](image-fallback.md): один пул файлів власника, стабільний випадковий вибір за ключем запису в поточній сесії; E-добавки, Макети даних і Медіатека. Композиція createDisplayPhoto використовує чинний PhotoCharm для плиток; компактні мініатюри залишаються img. Редактор E використовує PhotoGallery лише зі збереженим photo_url. Не підмінює ImageField.

### src/ui/image-field — Вибір фото, preview, object URL

- `src/ui/image-field/image-field.css`
- `src/ui/image-field/image-field.js`

### src/ui/input — Поле, пароль, rotating placeholder, історія

- `src/ui/input/input.css`
- `src/ui/input/input.js`
- `src/ui/input/password-input.js`
- `src/ui/input/placeholder-history.js`
- `src/ui/input/rotating-placeholder.js`
- [Контракт Input](input.md): opt-in `inlineStatus`, `setStatus`, нейтралізація native autofill через shared Field.
- `createInlineInput()` — однорядковий редагований текст без рамки, відступів, фону або зміни геометрії у focus/hover. Нативне введення, успадкована типографіка; демо «Елементи», назви файлів PhotoGallery. [Контракт InlineInput](input.md#inlineinput--текст-без-видимого-режиму-редагування).

### src/ui/link — Крапкові посилання, контекстний рядок, URL-провайдер Tooltip та глобальні мультипосилання

- `src/ui/link/link.css`
- `src/ui/link/link.js`
- [Контракт і дослідження](link.md): `createLink()`, `externalLinkHint`, `createLinkGroup({links,label,signal})` — mini IconButton `link` (secondary/soft), інтерактивна спільна TooltipSurface, групи й підписи, нативні посилання. Демо «Мультипосилання» в «Елементи»; споживач catalog-review. Не дублювати механізм у feature.

### src/ui/listbox — Вибір зі списку, chips

- `src/ui/listbox/listbox.css`
- `src/ui/listbox/listbox.js`
- При відкритті Listbox без стрілки клавіатури жоден варіант не стає активним автоматично. Фокус лишається на пошуку або списку; вибране значення зберігає позначку. Навігація стрілками й наведення підсвічують варіант окремо від вибору.

### src/ui/menu — Меню, submenu, контекстні дії

- `src/ui/menu/menu.css`
- `src/ui/menu/menu.js`

### src/ui/number-field — Числове поле та stepper

- `src/ui/number-field/number-field.css`
- `src/ui/number-field/number-field.js`

### src/ui/page — Загальна геометрія сторінки

- `src/ui/page/page.css`
- `src/ui/page/page.js`
- `createPageView({contained:true})` передає точну залишкову висоту body як size container для компонентів із власною прокруткою; використовувати разом із чинним `Tabs` scroll:contained. Без зміни геометрії Shell.

### src/ui/pagination — Пагінація, прямий перехід через трикрапку, спільний Footer

- `src/ui/pagination/pagination.css`
- `src/ui/pagination/pagination.js`
- [Compact Pagination](pagination.md): prev/current-total jump/next, 44px, чинний NumberField і page-size FAB; необов’язковий additionalTotal у дужках, CollectionView getRowWeight.

### src/ui/photo-gallery — Глобальна галерея, файли, URL, головне фото, порядок і undo

- `src/ui/photo-gallery/photo-gallery.js`
- `src/ui/photo-gallery/photo-gallery-model.js`
- `src/ui/photo-gallery/photo-gallery.css`
- [Контракт PhotoGallery / ImageShow](photo-gallery.md): спільні екземпляри без товарної залежності, адаптер upload, успадкування варіантів, демо «Фото». Велике фото не відкриває дубль при наведенні; мініатюри зберігають ImageShow. `sectionHeading:true` прибирає повторні заголовки у секції Workspace «Фото»; лічильник і бейдж «Головне» залишаються.

### src/ui/image-show — Глобальне opt-in збільшення фото біля курсора

- `src/ui/image-show/image-show.js`
- `src/ui/image-show/image-show.css`
- [Контракт ImageShow](photo-gallery.md): один popup на документ, 1000 мс, viewport clamp, PopupSurface, HMR dispose.

### src/ui/photo-charm — Розмитий відбиток зображення

- [Контракт Photo Charm](photo-charm.md): default і compact slot; синхронізація aura з успішно завантаженим Image Fallback.

- `src/ui/photo-charm/photo-charm.css`
- `src/ui/photo-charm/photo-charm.js`

### src/ui/position — Popup positioning, scroll dismissal, visible option

[CSS-first позиціонування та fallback](anchor-positioning.md) — єдиний геометричний контракт.

- `src/ui/position/dismiss-on-scroll.js`
- `src/ui/position/ensure-option-visible.js`
- `src/ui/position/popup-surface.css`
- `src/ui/position/position-popup.js`

### src/ui/radio-group — Одиничний вибір

- `src/ui/radio-group/radio-group.css`
- `src/ui/radio-group/radio-group.js`

### src/ui/reveal-panel — Плавне розкриття/приховування

- `src/ui/reveal-panel/reveal-panel.css`
- `src/ui/reveal-panel/reveal-panel.js`

### src/ui/rich-text-editor — Редактор HTML/Markdown, toolbar, history, paste, stats

- `src/ui/rich-text-editor/actions.js`
- `src/ui/rich-text-editor/claim-diagnostics.css`
- `src/ui/rich-text-editor/claim-diagnostics.js`
- `src/ui/rich-text-editor/commands.js`
- `src/ui/rich-text-editor/copy.js`
- `src/ui/rich-text-editor/history.js`
- `src/ui/rich-text-editor/html.js`
- `src/ui/rich-text-editor/markdown.js`
- `src/ui/rich-text-editor/mode.js`
- `src/ui/rich-text-editor/paste.js`
- `src/ui/rich-text-editor/rich-text-editor.css`
- `src/ui/rich-text-editor/rich-text-editor.js`
- `src/ui/rich-text-editor/source-syntax.js`
- `src/ui/rich-text-editor/stats.js`
- `src/ui/rich-text-editor/toolbar.js`

### src/ui/stamp — Перфорована статична форма поштової марки

- `src/ui/stamp/stamp.js`
- `src/ui/stamp/stamp.css`
- [Контракт](stamp.md): demo-only, кандидат четвертого подання; CollectionView не змінено для Stamp.

### src/ui/scroll-fade — Динамічні градієнтні краї прокрутки

- `src/ui/scroll-fade/scroll-fade.js`
- `src/ui/scroll-fade/scroll-fade.css`
- [Контракт](scroll-fade.md): plain/anchored/self, без скла; contained RichTextEditor, Listbox (panel/tray), Combobox, Menu, CollectionView (фільтри/плитки/низ таблиці) та демо «Ефекти».

### src/ui/scrollbar — Глобальний scrollbar, синхронізована вертикальна смуга на краю Shell

- `src/ui/scrollbar/scrollbar.css`
- `src/ui/scrollbar/scrollbar.js`

### src/ui/section-navigator — Переходи між секціями, жести

- `src/ui/section-navigator/navigation-gestures.js`
- `src/ui/section-navigator/pull-state.js`
- `src/ui/section-navigator/section-navigator.css`
- `src/ui/section-navigator/section-navigator.js`

### src/ui/segment-switch — Сегментований перемикач із рухомою пластиною

- `src/ui/segment-switch/segment-switch.css`
- `src/ui/segment-switch/segment-switch.js`

### src/ui/select — Спільний Select

- `src/ui/select/select.css`
- `src/ui/select/select.js`

### src/ui/selection-actions — Дії над вибраними записами

- `src/ui/selection-actions/selection-actions.css`
- `src/ui/selection-actions/selection-actions.js`

### src/ui/vertical-reel — Спільна вертикальна заміна іконки або тексту

- `src/ui/vertical-reel/vertical-reel.css`
- `src/ui/vertical-reel/vertical-reel.js`

### src/ui/disclosure — Незалежне згортання груп

- `src/ui/disclosure/disclosure.css`
- `src/ui/disclosure/disclosure.js`

### src/ui/size-transition — Анімація зміни розміру

- `src/ui/size-transition/size-transition.js`
- `src/ui/size-transition/body-transition.js`
- `src/ui/size-transition/body-transition.css`
- Чинний crossfade CollectionView винесено в `createBodyTransition`: той самий effects-normal duration/easing, інертний вихідний шар, cleanup/reduced motion. Споживачі — CollectionView і PhotoGallery.

### src/ui/slider — Доступний range

- `src/ui/slider/slider.css`
- `src/ui/slider/slider.js`

### src/ui/switch — On/off, async commit/rollback

- `src/ui/switch/switch.css`
- `src/ui/switch/switch.js`
- [Choice controls](choice-controls.md): `showLabel:false` — без видимого підпису чи тексту стану в клітинці; та сама геометрія, клавіатурний доступ і rollback.

### src/ui/tabs — Вкладки, спільний перехід панелей

- `src/ui/tabs/tabs.css`
- `src/ui/tabs/tabs.js`
- [Глобальна адаптивна піднавігація](../page-navigation.md): `setNavigationHost` переміщує один tablist зі збереженням state/DOM; на ≤1080px вертикальні підпункти використовують спільний nav-item, на desktop ButtonGroup.

### src/ui/tag-field — Редагування тегів

- `src/ui/tag-field/tag-field.css`
- `src/ui/tag-field/tag-field.js`

### src/ui/textarea — Багаторядкове поле

- `src/ui/textarea/textarea.css`
- `src/ui/textarea/textarea.js`

### src/ui/thinking-progress — Індикатор думання

- `src/ui/thinking-progress/thinking-progress.css`
- `src/ui/thinking-progress/thinking-progress.js`
- [Контракт](thinking-progress.md): демо та production-переклад складу через BusyOverlay, не стан B порожньої колекції.

### src/ui/toast — Сповіщення, стек, зникання

- `src/ui/toast/toast.css`
- `src/ui/toast/toast.js`

### src/ui/toolbar — Панель дій

- `src/ui/toolbar/toolbar.css`
- `src/ui/toolbar/toolbar.js`

### src/ui/tooltip — Глобальні підказки, overflow, popup

- `src/ui/tooltip/tooltip.css`
- `src/ui/tooltip/tooltip.js`
- [Автозакриття Tooltip](tooltip.md): після виходу за межі тригера та поверхні, незалежно від завершеного виділення; короткий перехід між поверхнями збережено.
- [Єдина поверхня Tooltip](tooltip.md): `createTooltipSurface` для пасивної підказки і native action Corrections; один skin, без pill або feature-specific стилів.

### src/ui/view-switch — Перемикання вигляду колекції

- `src/ui/view-switch/view-switch.css`
- `src/ui/view-switch/view-switch.js`

### src/ui/wave-progress — Хвильовий прогрес

- `src/ui/wave-progress/wave-progress.css`
- `src/ui/wave-progress/wave-progress.js`

### src/ui/workspace-layout — Розміщення робочої області

- `src/ui/workspace-layout/workspace-layout.css`
- `src/ui/workspace-layout/workspace-layout.js`
- У Workspace Dialog на ≤700px компактна смуга іконок розгортається чинною кнопкою в бічну панель із повними назвами розділів і спільними токенами розмиття Sidebar. Це той самий список секцій, а не окреме меню. Вибір секції, клік поза панеллю та Escape закривають панель і повертають фокус на кнопку. Фон самої модалки й десктопне згортання не змінюються.

## Спільні контракти

- [Motion Physics](motion.md) — spatial/effects; [семантичні кольори](semantic-colors.md), [реєстр кнопок](button-inventory.md), [спільний UI](overview.md), [legacy-шарми](../legacy-behavior-research.md).
- [Focus Carousel](focus-carousel.md) — фокус від положення в scrollport, незалежний від Section Navigator.
- [Holographic Foil](holographic-foil.md) — окремий оптичний матеріал, не дублює CloudGradient або PhotoCharm.

## Глобальні серверні механізми — дизайн

- [Activity Audit](../activity-audit.md) — IMPLEMENTED / OPEN: `server/integrations/activity-audit.js` — єдина серверна атрибуція від Accounts/Session, audit_by, приватний ActivityLog, durable intent/committed/uncertain. Споживачі: Catalog Review, Glossary writer, Accounts mutations та явний login (last_login).

## Припарковані механізми (не імпортувати)

[Архів 13.11.2026](../../trash/2026-11-13-decorative-effects/README.md): AnimatedGradient (радіальні рухомі поля), Sparkles (іскри), CloudGradient Aurora (багатоколірна експериментальна хмара). Активна одноколірна CloudGradient — спільний renderer для входу й вітання. Перед новим аналогічним ефектом перевірити архів і причину відключення. Відновлення тільки за відповідним запитом, не автоматично.

## Legacy

Гілка legacy — джерело старих механізмів, не активна реалізація. [Карта шармів та перенесення](../legacy-behavior-research.md). Реєстр покриває активний src та відомий архів декоративних ефектів; не стверджує, що кожну стару legacy-функцію перенесено.

ServingForms: єдиний `servingFormKey()` у `src/core/glossary.js`; `aliases_uk/ru/en` (M:O), спільний індекс та граматика порцій. [Контракт](glossary.md).

### src/features/images — робочі зображення

- [Контракт](images.md): дві вкладки legacy, спільні компоненти, локальний Canvas та експорт. PhotoGallery selectable — незалежний активний запис і множинний вибір; звичайний режим не змінено. Спільний fetchImageFile також використано для URL галереї.

- `src/features/images/manifest.js`
- `src/features/images/index.js`
- `src/core/image-files.js`
- `src/features/images/image-rendering.js`
- `src/features/images/image-filenames.js`
- `src/features/images/image-export.js`
- `src/features/images/image-editor.js`
- `src/features/images/image-comparison.js`
- `src/features/images/images.css`

## Глобальна ідентичність колонок
[Контракт ідентичності колонок](sheet-columns.md): спільний resolver заголовків та канонічна проєкція для реєстрів, CSV, writer; UI column.key незалежний від порядку. [Аудит і статус міграції](../research/sheet-column-identity.md).

- [Спільна картка](collection-view.md): `.pg-collection-view__card-content` для E-добавок та Brands, одна геометрія і типографіка.

### Контекстні дії зображень

- `createAsideFab`: `fabAccessory` — готовий штатний corner IconButton над прямою дією; Shell володіє позицією, без окремого FAB у feature.
- Глобальний Field не резервує порожній рядок feedback; реальні видимі повідомлення залишаються у потоці. Select/Listbox не мають нового compact-параметра; усі поля редактора використовують стандартну геометрію.
- PhotoGallery `reset()` очищає фото, вибір, URL, помилки, undo та скасовує поточний URL-запит. Порівняння використовує `createRevealPanel()` для верхнього видалення та нижнього масштабу з чинними motion tokens.

**Глобальне правило Loader (05.12.2026):** жоден індикатор завантаження не супроводжується видимим текстом. MaterialLoader, ThinkingProgress, WaveProgress та Button loading зберігають доступні назви; CollectionView у стані loading вставляє тільки MaterialLoader. Повідомлення про помилки й порожні результати не змінюються. Назви демонстрацій компонентів не є текстом індикатора.

- Довідка E-номерів: чинні `IconButton`, `showDialog`, `mountMaterialLoading`, `createLink`; звичайний Google Docs через `loadEAdditiveGuide` і чинний авторизований endpoint з фіксованим document ID; без таблиці. Без локального CSS та вшитого тексту довідки.

- Довідка E-номерів: при недоступній операції читання документа дозволено окремий Markdown-експорт лише загальнодоступних довідкових фактів; не fallback для приватних даних або відмови авторизації. Спільний Dialog, без CSS.

- `createAsideFab().hasActions()` — видимість лише за явної функціональної дії/вибору; контекстні посилання не стають FAB-командами. `fabAction.disabled` блокує штатну кнопку до готовності. /users використовує прямий FAB для створення.

- Accounts: `server/auth/accounts.js` — послідовна видача постійного тризначного Users.id (101–999), атомарна резервація ID та логіна, сумісний reader legacy ID; [контракт](account.md#числові-id-акаунтів--12122026).
