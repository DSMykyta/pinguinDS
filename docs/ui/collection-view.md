# Data Collection — table and optional tiles

**Чинний погоджений контракт:** [П'ятизонний Shell, FAB, дії рядка, вибір і анімації](../approved-ui-rules.md). Нижче збережено дослідження й історію ітерацій; якщо старий опис суперечив новішій вимозі, застосовується погоджений контракт.

Status: interactive design review preview in Tools → «Макети даних», 2026-11-09. The outer Shell header, global search, context controls, navigation and tool tabs must **not be recreated**. The first screenshot defines a dense table/list below existing chrome; the second defines an optional card/tile layout for e.g. Brands.

## Architecture: one dataset, two presentations

- `src/ui/collection-view/`: shared `createCollectionView({ label, rows, columns, getRowId, renderTile?, renderCard?, modes?, initialMode?, modeStorageKey?, onModeChange? })`; it renders a native semantic `<table>` and (if supported) a responsive card layout from the **same row objects**. Sorting is shared, not implemented twice. It owns view-mode persistence through the shared preferences primitive, but not navigation, business data or the Shell.
- `src/ui/view-switch/`: the shared segmented radio switch with one sliding plate and SVG list/tile icons, supplied to the **existing** Shell header actions slot as needed. A page with table-only mode does not show a switch.
- `src/core/preferences.js`: existing Shell persistence is extended with generic JSON read/write and a validated stored-choice primitive. Feature IDs produce independent versioned keys (`pg:v1:tools-data-views:view`, future `pg:v1:brands:view`). The Shell sidebar and aside continue using their existing keys and contracts, now with the same primitive storage IO. CollectionView delegates storage IO to createStoredChoice; features provide only their stable key.
- `src/shell/page-outlet.js` exposes `setHeaderActions(node)` to a feature. The Shell supplies a single managed slot before existing search/context buttons and clears it on route changes. Tools removes these controls when a different tab is active. This is the only contextual header slot.
- `src/features/tools/data-views-demo.js` provides fictional sample Brands records; it does not ship a real Brands feature, backend, new page header or unrequested create/search buttons.

## Table style for many records

1. Native `table` with caption, `th scope=col` and `aria-sort` on the sorted header. Sorting buttons use full header text and toggle ascending/descending. A plain table, **not** `role=grid` (which would require keyboard focus management not used by this preview).
2. Compact, consistent row height (~46px), quiet 1px separators and restrained hover, primary name visually stronger, supporting text subdued. Right-align numeric columns, use `font-variant-numeric: tabular-nums`.
3. Sticky header inside a full-height scrollable table viewport; many columns scroll horizontally without clipping any data. The leading name column stays visible horizontally where supported. Keep keyboard-focus outlines and semantic headers.
4. Existing shared Menu and Checkbox supply real local record actions and selection. The Shell contains the single data-context search; aside provides sorting controls, while **bulk actions for selected records belong in the top Header**, to the left of the view switch.
5. Responsive narrow layout does not delete columns; horizontal scroll affords access to all. Do not fake table semantics with `div` grids.

## Optional tile style

- Same dataset and sort order. Responsive `repeat(auto-fill, minmax(...))` grid with shared decorative image fallbacks (monogram only behind the fallback), useful primary label, secondary category, count and status; no actual brand imagery is claimed.
- The tile renderer is a callback supplied by a feature, not a hardcoded Brands view in shared UI.
- The view switch sits in the **existing** header; native radio checked state identifies the selected mode. `table` is the default until the user chooses `tiles`. Each feature remembers its own choice; switching from another feature never changes it.
- Data set updates do not discard the mode. Preference persistence failure degrades to in-session selection with no errors.

## A11y and testing

- Sortable native tables: W3C [Table Pattern](https://www.w3.org/WAI/ARIA/apg/patterns/table/). Do not use the interactive [Grid Pattern](https://www.w3.org/WAI/ARIA/apg/patterns/grid/) without full grid keyboard support.
- E2E covers tab isolation, switch appearing only on the new tab, sort, DOM re-use, horizontal scrolling, narrow view, preference restore on reload, blocked localStorage, independent preference keys and Shell controls remaining unchanged. Also test dark theme and reduced motion.

This is a **design alignment tab**. Final production Brands implementation, API integration, production bulk operations, column personalization, and virtualization are future work after visual approval.

## Approved full-workspace revision (2026-11-09)

The table **is the workspace**, not a card within a page. Remove the illustrative H2, explanatory paragraphs, meta text, extra 40px Shell content padding, inner border/radius, and nested maximum height. The table viewport occupies all available workspace space below the **existing** header/tabs, with one scrollable region retaining vertical and horizontal scroll and a sticky header. Tiles occupy the same space, scrolling within it, with internal gap between tiles. All pages use the **same** Shell and Tabs layout. A collection fills its parent; normal article pages obtain standard padding from the shared Page component. No workspace mode switching is involved.

Sidebar and aside scrollable areas reuse `.pg-scrollbar` (8px thin, arrowless); the contextual aside links no longer have redundant arrow decorations. The shared style remains owned by `src/ui/scrollbar`; no new scrollbar implementation.

## Single universal workspace (2026-11-09)

A special workspace `flush/fill` mode is **forbidden and removed**. Shell always uses one full-height, unpadded content area. Tabs always share the same layout and entry animation. Generic `.pg-page` supplies conventional article padding; collections already fill their parent. No context-specific workspace attributes, separate transition, or alternative Shell handling.

## Data-controls implementation (2026-11-09)

Shared `createCollectionView` now includes:

- Opt-in `selectable`: one compact circular native checkbox per row plus a
  header checkbox that is checked only when all **visible page** rows are selected,
  mixed (`indeterminate`) when partially selected, and empty otherwise.
  Selection uses stable row IDs and survives page changes; features own bulk actions.
- Optional `rowActions` with the **existing** shared `createMenu`; no second
  action-menu mechanism. The Tools demo's View/Duplicate/Archive examples operate
  on local example records only.
- The shared `createPagination` at the bottom, one state for both table and tiles.
  Default 25 per page, size selector, numbered pages and accessible navigation.
- Exposed `setSort`, `setQuery`, `getSelectedIds`, `clearSelection` API;
  one filtered and sorted dataset, no copied models for the two views.
- `createViewSwitch` is a thin adapter to the shared legacy-inspired
  `createSegmentSwitch`, never two custom view buttons.
- The existing Shell search field accepts a page-scoped `onQuery` handler and
  is hidden for tabs without searchable content. The existing aside accepts
  optional page-owned controls; for data tables, it holds the real sort Select,
  direction segmented control. **Selection count (only 2+) and bulk actions appear in the existing Header slot to the left of the view switch, not in aside.**
- There is **one** Shell workspace layout and **one** tab-panel animation.
  No page-specific `flush` mode, `fill` switch or duplicate header exists.

This remains a **UI alignment preview**, not a production Brands route.

## Legacy footer, menu and checkbox corrections

- Header checkbox `−` is a clear action: if **any** row on the current page is selected, clicking it deselects all visible selected rows; if none, clicking selects the visible page. The checked state also clears selection. Individual checkboxes keep the generic circular appearance.
- **Актуальний порядок:** перша клітинка — checkbox + окрема кнопка edit, далі всі колонки даних, **останній стовпець — «Дії» (`⋯`)**. Меню дій — sticky справа, якщо це підтримує таблиця; воно ніколи не стоїть між checkbox і назвою.
- Action Menu uses the existing `createMenu` and shared popup positioning. The panel measures text and fits the longest label without horizontal scrolling, and both hovered/focused items and the open trigger have visible state.
- Pagination is rendered in the existing Shell footer via one optional `setFooterContent` callback. It uses the same `createPagination` instance for table and tiles, not a clone and not a separate work-area mode. The shared footer remains empty on unrelated tabs.

## Shared FAB composition — актуальний стан

The global fourth-corner FAB stays in the **Aside rail** and keeps its original actions. A second instance from the **same existing factory** is mounted **inside the Footer pagination**, aligned to the **far right edge of Footer** and configured by `setPageFabContext`. The centered page numbers do not move, the Footer FAB is not in Aside, and the original FAB is never replaced. No duplicate FAB/dial implementation exists.

## Table row controls: explicit placement contract (2026-11-09)

- The first cell groups the native compact selection checkbox and a separate **Edit** icon button immediately to its right. The edit action is opt-in through `onEditRow(row)`, and it changes data only in the calling feature. In the Tools preview it opens the existing shared Dialog/Input and saves a new brand name to local preview records.
- The `rowActions` menu is the **last cell after all record fields**, with its own trailing header `Дії`; it never occupies the column between the checkbox and the record name.
- Both the edit button and the trailing action-menu trigger reuse the global `.pg-mini-button` style in `ui/button/button.css`: a round 32×32px button following legacy `.btn-icon` (transparent idle, accent-tinted background/ink and subtle shadow on hover, maintained active/open and visible focus). Compact native checkboxes share a 32×32px hit target around their 24×24px selection box. This is an appearance shared by action buttons; the native checkbox retains its distinct selection semantics.
- Keep the first cell and primary name visible during horizontal scrolling; keep the final action cell attached to the right edge. Do not add independent feature CSS copies of the mini-control style.

## Contextual selection actions in the existing header (2026-11-09)

The existing Shell header-actions slot hosts the view switch in normal flow, while the shared `createSelectionActions` strip is absolutely anchored **to its left**. Selection data stays in `createCollectionView`; the action strip only responds to `onSelectionChange(ids)`, and each feature supplies its own action policies and handlers. Do not place these actions in aside, the pagination footer, or a new floating FAB.

For the Tools → Макети даних preview only:

- Zero selected: strip is hidden, inert and non-interactive.
- Exactly one selected: show **Дублювати** only, without a count. It duplicates just that sample record.
- Two or more selected: hide duplication; show count and **Архівувати**, **Відновити**, **Видалити**. The latter requires confirmation through existing Dialog. There is no close/cross control in this strip; deselection remains in table checkboxes.
- All operations update local preview records only; they never call a production API.
- Actions are reusable controls with role/accessibility names. Old aside sort controls remain; the duplicated aside archive/count controls have been removed.
- The existing shared `createRevealPanel({ direction: 'top' })` owns the entrance/exit; selection-actions CSS adds no bespoke entrance animation or width transition. The actions are out of the flex flow, so selecting/deselecting never moves the view switch, search, or aside toggle. The single/multiple groups each reuse `createRevealPanel()` and occupy exactly the same absolutely positioned, 100%-width rectangle. Their appearance transitions vertically, never horizontally or by changing their intrinsic width.
- Selection survives ordinary sort/page navigation. When selected records disappear from `setRows`, `onSelectionChange` updates the header strip.

Unit checks: `tests/selection-actions.test.js`. The demo's scenarios are one item → duplicate without count; two items → count and archive/restore/delete with confirmation; deselect all in table → hidden.

### Invariant: stable header control positions

The selection action strip must remain outside the measured header flex flow. Do not animate width/max-width or place it between the fixed view switch and search. Reuse the universal `ui/reveal-panel` motion; content ownership belongs to `ui/selection-actions`, layout anchoring to the feature's existing header-actions host. Any new page using selection actions must keep its persistent header controls stationary.


## Плитки: вибір, дії, відкриття (2026-11-09)

Плитка використовує **той самий** `selected` Set і `rowActions`, що таблиця. Вона отримує незалежний нативний checkbox та той самий `createMenu` з «…»; `syncSelection` відображає стан в обох режимах, `cleanupRows` очищає усі екземпляри. Якщо передано `onEditRow`, прозора доступна кнопка перекриває лише тіло плитки й викликає редагування на натискання або Enter/Space. Checkbox та меню розташовані над цією кнопкою й не викликають редагування. Зміна режиму таблиця/плитки не скидає виділення.


## Дві незалежні колекції у вкладках (2026-11-09)

Вкладки «Макети даних» (бренди) та «Медіатека» (19 локальних ілюстрацій із 3 полями) мають різні `createCollectionView` інстанси, тому вибір, сторінка, кількість записів, сортування, пошук і режим плиток ізольовані. Shell перепідключає **існуючі** headerActions, footerContent і FAB контексти активної колекції, не створюючи додаткових пагінаторів або FAB. Обидві колекції тестують ту саму таблицю/плитки; дані медіатеки локальні, без завантаження мережевих картинок.

Плиткові checkbox і меню «…» користуються власним стилем спільних компонентів; зайві білі блоки під кнопками прибрано.


## Стабільність колонок і реакція плиток (2026-11-09)

Універсальна таблиця використовує `table-layout: fixed`, назви колонок і дані залишаються на однакових позиціях при сортуванні та пагінації; прев’ю отримало окрему сталу ширину 112px. `setSort` і `setQuery` викликають рівно один `renderData` (через подію пагінації або безпосередньо), без подвійного remount. Спільні `.pg-collection-view__tile` легенько нахиляються при hover/focus-within; для reduced-motion трансформації немає.


## Область відкриття та нахил плитки (2026-11-10)

- Нахил визначається наведенням вказівника або **видимим клавіатурним фокусом** (`:focus-visible` на вкладених контролах), а не будь-яким `:focus-within`. Після вибору/зняття checkbox і виведення курсора плитка повертається до нейтрального положення без додаткового кліку чи blur. Стан вибору не визначає нахил. При `prefers-reduced-motion: reduce` нахил вимкнено.
- За замовчуванням доступна кнопка `onEditRow` перекриває всю плитку, як раніше. Якщо feature-рендерер позначить внутрішній **контейнер** атрибутом `data-pg-tile-open-target`, спільний `createCollectionView` вставить **ту саму** кнопку відкриття тільки в цей контейнер. Розташування й overlay-стилі належать `src/ui/collection-view`; жодних додаткових кнопок, модалок або власної анімації у feature.
- «Медіатека» позначає контейнер зображення. Тому натискання фото відкриває наявний Dialog редагування, а підпис і метадані залишаються звичайним виділюваним текстом: клік або перетягування по них не відкриває модалку. Checkbox і меню «⋯» залишаються незалежними.
- Регресійний тест: hover → checkbox on → checkbox off → mouseleave при збереженому фокусі; перевірка геометрії hit area, виділення підпису, відкриття по фото та reduced-motion.


## Стабільний hover і єдиний контур вибору (2026-11-10)

- Зовнішня `.pg-collection-view__tile` залишається нерухомою областю hit testing. Лише внутрішня `.pg-collection-view__tile-surface` нахиляється через наявну transition. Так курсор не «випадає» з hover при переміщенні від фото до чекбокса, трикрапки, тексту й країв картки.
- Відкрите меню `⋯` зберігає нахил поверхні до закриття меню, зокрема коли пункти меню показано у native top layer. Закриття меню й відведення курсора скидають нахил. Фокус мишею після зняття checkbox нахил не утримує; клавіатурний `:focus-visible` працює як і раніше.
- Вибір оформлений **однією** псевдоелементною рамкою `2px` з однаковою товщиною на чотирьох сторонах і тим самим радіусом; вона перекриває звичайну внутрішню `1px` рамку, не додає layout-відступу й не перехоплює pointer events. Не накладати додатковий `outline` на поверхню.
- Regression e2e: стабільність hover на `⋯` і пунктах відкритого меню, втрата нахилу за mouseleave після checkbox, рівність чотирьох товщин вибраної рамки, незмінність розміру й reduced-motion.
 

## Колекція як єдина модель стану та ощадливий рендеринг (2026-11-10)

**Сумісність:** розширюємо лише `createCollectionView()`, `createSelectionActions()` та наявний `createMenu()`. Shell, перемикач режимів, FAB і загальний лейаут не змінюються.

1. `sortedRows()` кешує відсортовані відфільтровані записи. Кеш інвалідується лише під час `setRows`, `setQuery`, `setSort`, а не при кожній зміні checkbox. Публічний `getRows()` повертає копію масиву.
2. На поточній сторінці рендериться лише **активне** представлення: таблиця або плитки. В іншому DOM не залишаються приховані рядки, checkbox, кнопки й Menu. `setMode` не скидає вибір, сортування чи сторінку; при перемиканні рендериться той самий набір ID.
3. `getSelectionSummary()` повертає `{total,inResults,onCurrentPage,outsideResults,outsidePage}`. Перше число — всі вибрані; `inResults` — ті, що відповідають поточному пошуку; `onCurrentPage` — вибрані на відкритій сторінці. `onSelectionChange(ids, summary)` передає другий, необов'язковий аргумент, сумісний зі старими callbacks. Сам вибір не стирається при фільтрації/пагінації.
4. `createSelectionActions().setSelection(ids, summary)` показує приховану пошуком кількість **тільки для 2+** в наявному лічильнику. Для одного вибраного лише «Дублювати» (без нового видимого лічильника, хрестика або плаваючої панелі).
5. `setDataState('ready'|'loading'|'error', message?)` керує доступним статусом колекції в чинному `empty` вузлі. Порожній набір, фільтр без результатів, завантаження й помилка розрізняються без нових компонентів. `setRows()` повертає `ready`.
6. Перед перебудовою запам'ятовується клавіатурний фокус на checkbox, Menu, edit або open кнопці рядка. Після перебудови фокус повертається на відповідний контроль, або найближчий на цій сторінці при видаленні. Спільне Menu закривається до виклику `onSelect`, щоб фокус не повертався на вже видалений DOM.
7. CSS Container Queries реагують на ширину **самої колекції**, а не тільки вікна браузера. Наявні hover/keyboard focus, reduced motion та анімація плитки лишаються її спільним правилом.

**Свідомо не додано без конкретного виробничого сценарію:** нову панель вибору всього набору, кастомний ARIA Grid, серверну модель завантаження, окрему віртуалізацію для `∞`, drag&drop та редактор колонок. Для реальних API/тисяч записів потрібні окремі виміри навантаження; не підміняти їх штучним лімітом чи новим режимом Shell.

**Уточнення клавіатурного фокуса:** нахил — лише pointer hover або відкритий `⋯`. Після `Escape` та виходу курсора він припиняється, навіть якщо native focus залишається на trigger. `:focus-visible` використовує незалежний спільний контур кнопки; таким чином клавіатура не втрачає видимий фокус, а плитка не зависає нахиленою.

## Фокус пагінації і компактний лічильник (2026-11-10)

`createPagination()` повертає клавіатурний фокус на ту саму дію після заміни кнопок. Коли кнопка на останній сторінці стає недоступною, фокус переходить до поточної сторінки. `setTotal` не викликає зайвий рендер за незмінної кількості, тому Footer не миготить при зміні плиток. Коли вибрані записи приховані пошуком, наявний лічильник показує компактне `N вибрано · M приховано` із повним поясненням в `aria-label`; координати елементів Header не змінюються.


## Тимчасові стани й збереження сторінки (2026-11-10)

`setDataState('loading'|'error')` не змінює поточну сторінку, її розмір чи загальну кількість в пагінації. Під час завантаження або помилки обидва представлення приховані. Завантаження показує лише індикатор; помилка зберігає видиме повідомлення. `setRows()` повертає `ready` і коригує номер сторінки лише за потреби, якщо кількість записів справді зменшилася. Після заміни даних сповіщення про selection summary оновлюється і тоді, коли загальна кількість вибраних ID не змінилася.

Поки колекція має стан `loading`, її кореневий елемент позначений `aria-busy="true"`; у стані `error` або `ready` — `false`. Чинний Footer пагінатор тимчасово `inert` для обох неготових станів, щоб користувач не змінював невидиму сторінку; після `setRows()` він автоматично відновлюється. Додатковий CSS та окремі кнопки не використовуються.

## Rounded table corners without clipping the workspace (2026-11-10)

**Source of truth:** the latest direct owner requirement replaces the former rounded `.pg-shell__content` appearance. The shared Shell Main has `border-radius: 0` on **every** page; it is not a collection-specific `fill/flush` state. The shell continues to own height, padding (zero on content host), and overflow containment for existing tab/page behavior.

The existing `.pg-collection-view__table-scroll` remains the **single native horizontal/vertical scroll container**, with the same accessible region, sticky header, sticky selected/name/action columns, and shared `pg-scrollbar`; never nest another scroll-card or reimplement scrollbars. The existing `table` already uses `border-collapse: separate; border-spacing: 0`.

Rounding now belongs to the table **cells**, not the Shell or a full-height clipping card: the first/last `thead th` own the two top corners, and the first/last `tbody tr:last-child td` own the two bottom corners. The corners follow sorting, filtering, pagination, narrower columns and their native sticky positions, including the trailing action column. Use a shared radius token and logical corner properties; do not create a second table component or duplicate row action styles. The body can scroll past the viewport, so the bottom corners are visible when the actual final rendered row is in view; an empty or loading state has no fake last row.

Acceptance: `.pg-shell__content` has computed radius `0px` for table, tiles and article tabs; a visible collection table has its two top and two last-row corners on correct edge cells; the scroll host has no extra clipping radius; switching modes does not change Shell geometry; footer pagination and pinned action menu remain functional. Check horizontal and vertical scrolling, desktop/mobile, short filtered datasets, dark mode and actual bottom-right scrollbar corner. No page-specific CSS override.

## Контракт hover і редагування назви (2026-11-10)

Погоджене правило для **спільного** `createCollectionView()`:

- Колонка вибору не змінює ширину: при `hover: hover` checkbox у рядку показується на `:hover` або `:focus-within`, а checkbox у шапці — на hover/focus шапки. **Як тільки є хоча б одне вибране значення**, усі checkbox таблиці, включно з головним, залишаються видимими. На touch/non-hover контролі завжди видимі, і клавіатурний focus завжди відкриває керування. Не застосовувати новий вигляд checkbox, лише поведінку видимості.
- Остання колонка залишається для існуючого Menu (крайня справа), але її заголовок не має видимого напису «Дії»: використовується доступна назва `aria-label`. Кнопка меню проявляється при hover рядка, focus або розкритому меню; touch-керування залишається доступним. Не переносити й не дублювати меню.
- Якщо `onEditRow` задано, існуючий `createIconButton({ icon: 'pencil' })` розташовується **поруч із значенням основної колонки** (`primary: true`, наприклад «Бренд»; якщо primary не вказано — перша колонка даних). Кнопка має незалежну hit area та keyboard focus. Текст не робиться посиланням/кнопкою, **звичайне виділення й копіювання мишею не викликає редактор**. Жодної кнопки редагування в checkbox-колонці.
- Назви й інші текстові значення використовують спільний [Tooltip](tooltip.md): підказка тільки при фактичному обрізанні тексту. Значення, яке повністю вміщується у свою область, не викликає tooltip. Виняток — явно позначені командні/icon-only елементи з `data-pg-tooltip-always`, їхні назви не видно у самому інтерфейсі.

Геометрія Shell/Main, sticky-колонок, одна спільна анімація вкладок, сортування, пагінація та стан вибору **не змінюються**. Усі правила належать `src/ui/collection-view`, а не локальному `features/tools`.

## Уточнена взаємодія: 2026-11-10 — назва замість олівця, focus без «липких» checkbox

Це правило замінює старі згадки про кнопку edit у клітинці checkbox або біля бренду:

- **Жодного олівця.** Назва у `primary`-колонці є клікабельним, доступним із клавіатури текстом. Single click/Enter/Space відкривають той самий `onEditRow`; перетягування мишею та подвійне натискання дозволяють виділяти й копіювати назву без модального вікна. Не створювати інший Dialog або ще одну кнопку.
- Після закриття Native Dialog браузер повертає focus на текст назви. Цей focus **не вважається hover для checkbox або меню всього рядка**. На desktop при нульовому виборі checkbox показується від `:hover` рядка або `:focus-within` **власної selection-cell**. Аналогічно меню видно від hover рядка, focus **actions-cell** або якщо вже відкрите. Focus назви ніколи не робить ці контролі постійно видимими.
- Якщо вибрано хоча б один запис, checkbox усіх рядків і шапки залишаються видимими; на touch вони видимі постійно. Tab до checkbox/menu має відкривати відповідний контроль незалежно від hover. CSS не змінює ширину колонок при зміні видимості.
- Перша та остання колонки мають ширину **44px** і використовують чинні checkbox та Menu; вертикальної розділювальної тіні біля «Дій» немає. Жодного зарезервованого місця під кнопку редагування.
- Кнопки перегортання сторінок — **тільки наявний `createPagination()` у `Shell footer`**, незалежно від висоти списку/режиму. Контейнери таблиці й сторінки заповнюють доступну висоту; локальний Table scroll не тягне пагінацію за останнім рядком.


## Одна система плиток і таблиць для брендів та медіатеки (2026-11-11)

Аудит `work` підтвердив: **обидві вкладки вже були незалежними екземплярами `createCollectionView()`**, тобто спільні таблиця/плитки, сортування, виділення, меню, пагінація, scrollbar і перемикач `createViewSwitch()` існували раніше. Виявлене дублювання було у композиції демо і CSS. Усунуті такі розходження:

- **Одна карткова оболонка:** кожен `renderTile` додає `pg-collection-view__card`. Рамка, радіус, hover, shadow, transition і reduced-motion належать лише `src/ui/collection-view/collection-view.css`. Функції бренду/медіатеки продовжують відповідати виключно за зображення/монограму, підпис, метадані. У feature CSS більше немає копій card chrome.
- **Один хост дій у шапці:** `pg-collection-view__header-actions` фіксує відносне позиціонування для `createSelectionActions`. Контекстні дії залишаються за межами flex-flow, тому перемикач режимів і пошук не зміщуються. Без другого перемикача чи анімації.
- **Одна композиція контекстів демо:** `src/features/tools/collection-page-controls.js` лише з'єднує вже наявні UI `createSelect`, `createSegmentSwitch`, `createStoredChoice`, `DEFAULT_PAGE_SIZES`, `createSelectionActions`, `CollectionView`. Повертає існуючі header/aside/search/FAB контексти, які далі монтує Shell. Не створює нового `Shell`, FAB, Pagination або логіки вибору.
- **Обидва режими зберігаються окремо:** ключ брендів `pg:v1:tools-data-views:view` (дефолт `table`), медіатеки `pg:v1:tools-media-library:view` (дефолт `tiles`). Обидва використовують один `createStoredChoice`; у межах вкладок і після reload режими незалежні.
- **Єдина панель сортування:** обидві вкладки мають спільні `Сортувати за` + `Напрямок сортування` (`А–Я / Я–А`). Натискання на заголовок таблиці та зміна в Aside синхронізуються з одним `setSort` колекції.
- **Одна композиція пошуку/кількості рядків:** на рівні feature змінюються тільки текст підказок/лейблів і власний `CollectionView`. `Pagination` і Footer FAB залишаються єдиними інстансами на колекцію.

**Навмисні відмінності:** у брендів є поля категорії, статусу, числових товарів тощо та редактор Workspace; у медіатеки — локальні SVG-прев'ю й невеликий редактор назви. Натискання **на фото** у медіатеці відкриває редагування, але підпис залишається виділюваним; у брендів редагування з плитки не має такого обмеження. Початкова кількість 25/10 записів на сторінці лишається окремою конфігурацією. Групові дії `Архівувати/Відновити` застосовні лише до брендів.

**Перевірки:** `tests/selection-actions.test.js`, `tests/e2e/media-library.spec.js`, `tests/e2e/collection-view.spec.js`. Тести захищають однакові card styles, header anchoring, окреме збереження режимів і синхронізацію напрямку сортування.

**Межа:** helper знаходиться в `src/features/tools`, тому не переносить демо-дані та Shell-контексти в універсальний `src/ui/collection-view`. Універсальний компонент залишається незалежним від типу записів та місця монтування.


## Щільність CollectionView — 2026-11-12

Згідно з [окремим контрактом](collection-density.md), `createCollectionView({density='compact',onDensityChange})` тепер має `getDensity()`/`setDensity()`. Зміна `data-pg-density` застосовує CSS variables до таблиці й плиток без `renderData()` та без нового режиму Main. `compact` повторює затверджений вигляд, `comfortable` збільшує міжряддя й відступи. Виробничі checkbox/Menu та 44px sticky колонки не змінені.

У «Макетах даних» і «Медіатеці» один адаптер `createCollectionPageControls()` розміщує існуючий `createSegmentSwitch` у Aside, а `createStoredChoice` зберігає щільність незалежно від `view`. Стан сорт/пошук/вибір/пагінація не змінюється. Тести: `tests/e2e/collection-density.spec.js`.


## Шапки та фільтри колонок (2026-11-13)

Шапка зберігає sticky-геометрію й нативні `th`/`button`. Неактивна стрілка відкривається на hover/focus; активна видима завжди; місце зарезервовано. Сортування має знайомий двостановий цикл.

`columns[].filterable: true` додає незалежну кнопку фільтра та панель значень: відкриття наведенням через 400 мс або явним натисканням, 200 мс для переходу курсора. Клік/фокус усередині утримує панель; Escape повертає фокус; outside click, зовнішня прокрутка, зміна режиму чи приховування вкладки закривають її. Touch показує кнопку постійно. Нативний popover використовує спільні `positionPopup`, `dismissOnOutsideScroll` і skin `pg-field__popup`; поля, checkbox, мінікнопки теж спільні.

Фільтри з різних колонок поєднуються через AND; значення однієї — через OR. Порожній вибір дає 0 записів, усі значення скидають обмеження колонки. Лічильники враховують пошук та інші колонки; власний фільтр не ховає доступні варіанти. Шапка залишається доступною при 0 результатів. Порядок: пошук → фільтри → сортування → пагінація; плитки користуються тими самими даними. Вибрані ID зберігаються.

API: `getFilters()` повертає незалежний об’єкт масивів; `setFilter(key, values)` приймає масив значень або `null` для скидання; `clearFilters()` скидає всі; опційний `onFiltersChange(filters)` повідомляє власника. `filterValue(row)` дозволяє читати скалярне значення з нестандартної колонки. Фільтри локальні для екземпляра, без прихованого persistence. `destroy()` звільняє панелі, контроли й таймери.

Дослідження та посилання: [шапки таблиць](../research/table-headers.md).

Перевірка реалізації: `npm run check` (72 модульні тести, конвенції, шапки файлів, іконки, production build). У справжньому браузері на `/tools` перевірено сортування чисел та активний індикатор, hover-відкриття без зміни порядку, mouse/keyboard checkbox, 0 результатів і відновлення, Escape/focus, спільний відбір таблиці/плиток, збереження вибору, ізоляцію вкладок, зовнішню прокрутку та світлу/темну теми. Написано 6 E2E сценаріїв; автоматичний локальний запуск зупиняється до тестів через відсутній Playwright Chromium. Браузерні ручні перевірки й успішний build не замінюють виконання цього E2E набору. Touch, мобільний viewport і reduced motion у цьому середовищі окремо не відтворено.

## Композиція фільтра колонки — експеримент 2026-11-27

- Спільний шар `ui/position/popup-surface.css` володіє поверхнею Field, Menu і Collection Header. Семантика, padding, розміри та lifecycle залишаються відповідальними за свої компоненти. Пробна анімація лише для фільтра, без зміни відкриття інших меню.
- Ширина фільтра вимірюється при відкритті за природним вмістом і обмежується 200–320px та viewport. Спільний `positionPopup` центрує панель горизонтально відносно trigger, вертикально — за межею шапки; на краях екрана діє clamp. Під час пошуку ширина не смикається.
- Видимий заголовок не дублюється; доступна назва dialog зберігається. «Всі» і «Скинути» відділені лінією, кожна опція має 36px мінімальної висоти й клікабельну всю ширину нативного label, включно з count. Checkbox 24/32 без змін.
- Існуючий mini IconButton отримує нейтральний contextual стан відкриття/hover, а main soft tone позначає тільки застосований фільтр. Зберігаємо окремі aria-expanded і data-pg-filtered.
- Popover використовує короткі opacity/translate переходи з чинних motion tokens, `display` та `overlay` allow-discrete де підтримуються; reduced motion і старі браузери мають безанімаційний fallback. Закрита панель одразу inert. Поверхня непрозора, без blur таблиці.
- Дані, правила mixed checkbox, миттєва фільтрація, пошук понад 10 значень, затримки hover 400/200ms та життєвий цикл колекцій не змінюються.

## Геометрія шапки — 2026-11-27

Заголовки та значення мають спільний текстовий край. Глобальний Sort Button (`pg-button--sort`) ставить стрілку після назви, для чисел — у наявний правий gutter. Стрілка 12px, gap 4px. Фільтр використовує глобальний Micro IconButton 24px (32px coarse pointer), без локального skin. Попередній контракт про leading sort mark замінено цією вимогою. Сортування за двома напрямками, aria-sort, фільтри та ширини колонок незмінні.

## Редагування окремої клітинки

Колонка з `editable: {type:'number'|'text', min, max, step}` і синхронним `onEditCell({row,column,value})` вмикає Floating Cell Editor. Подвійний клік, Enter або F2; редактор не змінює геометрію таблиці. Callback оновлює дані власника і повертає undefined/true при успіху, false або рядок помилки при відмові. CollectionView оновлює свою копію запису та повторно обчислює сортування після закриття. Решта клітинок і чинне редагування назви незмінні. Див. [Cell Editor](cell-editor.md).

## Спільна таблична основа (2026-11-29)

`.pg-table-surface` містить чинні компактні токени рядка, `.pg-table` і `.pg-table__caption` — нативну табличну геометрію, текст, межі, hover та кути. CollectionView застосовує ці самі класи, зберігаючи свої попередні класи, sticky, min-width, заголовки, сортування й щільність. Інструмент складу використовує основу без колекційних механізмів. Спільні правила не копіюються у feature CSS. [Контракт генератора](table-generator.md).

Документні клітинки підтримують `tbody th` і `th > strong` на тій самій поверхні `.pg-table`, пряме plaintext-only редагування без popup, спільну щільність і 70/30. Колекційні клітинки з popup залишаються без змін.

## Кути та заливка таблиці без шапки

Єдиний власник — спільна `.pg-table`. Верхні кути належать крайнім клітинкам першого рядка `thead`, а за відсутності шапки — першого `tbody tr`. Нижні кути належать крайнім клітинкам останнього рядка. Один рядок без шапки отримує всі чотири кути. Тон заголовка успадковують усі клітинки рядка, включно зі службовими. Між рядками таблиці — чинний суцільний горизонтальний border 1px від краю до краю. Лише між сусідніми редагованими клітинками є короткий вертикальний роздільник 1px з відступом 12px згори й знизу (`--pg-space-3`), без впливу на ширину клітинок і взаємодію. Останній рядок колекції без роздільника; документна таблиця зберігає нижню межу. Звичайні колекції з шапкою лишаються без змін. Не застосовувати overflow clipping до таблиці або Main.

Спільна таблична поверхня зберігає hover усіх клітинок та видимість рядкових контролів, поки її чинний row-menu має `data-pg-open='true'` (аналогічно механізму плиток). Focus відновленої кнопки меню після закриття не фіксує фон; у документній таблиці focus саме редагованого тексту продовжує підсвічування.

### Спільний state layer рядка

Замість заміни фону на `--pg-color-hover` спільна таблиця застосовує `color-mix(in srgb, base, var(--pg-color-text-primary) 3%)`, де base — поточний семантичний фон рядка або фон сторінки. Принцип [Material Design state layers](https://m3.material.io/foundations/interaction/states/state-layers); 3% — стримана локальна інтенсивність Pinguin, не новий глобальний hover-токен. Це непрозорий результат змішування, а не opacity рядка або додатковий DOM-шар. Hover, відкритий row-menu, focus редагування та drag використовують один стан без накопичення. Вибрана колекційна позиція також зберігає свій базовий колір. Інші компоненти не змінюються.

**Розділення груп:** спільний атрибут `data-pg-table-separator` позначає порожній структурний рядок. Крайні клітинки рядка одразу після separator отримують верхні кути, безпосередньо перед ним — нижні. Одиночний рядок між межами групи отримує обидві пари. Розділювачі без вертикальної лінії та кутів, власна нижня межа прозора; порядок визначається CSS sibling-селекторами, без JS-підрахунку геометрії. Рядки таблиці без separator працюють як раніше.

Колонка дій підтримує opt-in `data-pg-actions-count='2'` на col і клітинці: два чинні 32px mini controls та спільні 12px сумарного відступу. Shared row-controls забезпечує спільне розкриття на hover, focus та відкритому меню. Колекції з однією дією зберігають ширину 44px.

Розкриття рядкових дій анімується єдиним opacity-переходом на групі (або standalone menu), `--pg-motion-effects-fast-duration` / `--pg-motion-effects-ease`. Ручка використовує той самий row-controls. Не анімувати вкладені дії повторно, не змінювати геометрію та anchor. Focus/відкрите меню/drag утримують видимість; reduced motion миттєвий, touch без приховування.

Уточнення розкриття дій: `:focus-within` на колонці дій замінено на `:has(:focus-visible)`. Звичайний pointer focus після закриття меню більше не утримує видимість. Клавіатурний focus, hover, відкрите меню та активний drag зберігають розкриття; fade 150ms і touch-контракт незмінні. Не прибирати focus вручну в Menu.

Порожні розділювачі не малюють власних горизонтальних меж. Нижня межа звичайного рядка залишається видимою. Висота рядка, hover, дії та заокруглення не змінюються; правило автоматично реагує на зміну порядку й типу.

**Уточнення групованих документів:** opt-in `tbody[data-pg-grouped]` використовує `syncTableGroupEdges(rows)` у порядку моделі. Позначки `data-pg-group-start/end` встановлюються після вставлення (у тому числі batch), видалення, зміни типу, reset/restore та commit drag. Заокруглення залишаються тими самими 16px у спільному CSS; не залежать від кількості видимих комірок, colspan або моменту CSS sibling invalidation. У grouped rows вертикальне вирівнювання від верхнього краю: перший рядок тексту та ручка/дії не рухаються при зростанні поля. Звичайні колекції не змінюються.

Inline document cells підтримують той самий `data-pg-state='error'` і `--pg-color-input-error`, що Field. Власник семантичної валідації встановлює стан та aria-invalid; спільна таблиця лише фарбує текст, без додаткової рамки або зміни розміру.

Розділювач — чистий проміжок: прозорий border-block-end зберігає геометрію, але не перетинає верхні кути наступної групи. Верхня межа першого separator також не малюється. Hover і дії не змінено.

`errorPresentation: {tone, description, recovery}` — необов’язкові дані стану відсутності джерела, не окремий дизайн. Декорація поза потоком; стан не резервує висоту. `footerContent` завжди від'єднаний до монтування виключно в Shell Footer. Pagination ніколи не є дочірнім вузлом CollectionView. Feature визначає, чи монтувати Footer при відсутньому джерелі; порожній результат пошуку не змінює стан джерела.


## Затверджений стандарт порожніх колекцій (2026-11-29)

- **A `unavailable`:** джерела/таблиці немає (`setDataState('error')`). Текст поверх чинної анімованої CloudGradient зі входу по центру всієї панелі. Приховати таблицю, пошук, refresh, Aside/сортування/щільність, FAB, Footer і лічильник. За необхідності лише реальні дії відновлення джерела всередині повідомлення.
- **B `loading`:** джерело ще завантажується (`setDataState('loading')` або ще не передано `rows`). По центру чинний Material Loading Indicator із BusyOverlay (ті самі форми, колір, розмір і keyframes; без модального блокування), без хмари, видимого тексту та керування колекцією. Назва операції (включно з message) доступна через aria-label. Валідний порожній набір не є відсутнім джерелом.
- **C `no-results`:** завантажений набір порожній (`setRows([])`) або пошук/фільтри дали 0. Використовує глобальний `createEmptyState()`; для порожнього набору повідомлення «Немає записів». Зберегти шапку таблиці, пошук, сортування, фільтри, щільність та Footer; текст із тією самою CloudGradient центрований у вільній області під шапкою. Очищення пошуку повертає рядки.
- `ready`: звичайна колекція, без cloud/loader.

`getPresentation()`, `hasCollectionControls()` та `onPresentationChange` — єдиний контракт для Shell-контексту. Пагінація тільки в Footer. Ніяких змін layout Shell, Main, Tabs, нових скінів чи копії шейдера; абсолютна хмара не бере участі в layout. При приховуванні Aside його збережена pin-перевага не змінюється. Глосарій і демо колекцій споживають цей контракт.

`onPresentationChange(next, previous, controlsChanged)` повідомляє зміни стану; Shell перепідключає контексти лише за `controlsChanged`. Перехід ready ↔ no-results не перемонтовує пошук, зберігає фокус і не закриває контекст.

## Перехід ready ↔ no-results (2026-11-29)

Спільний CollectionView використовує короткий opacity crossfade тіла таблиці/плиток і порожнього стану (чинні Effects Normal 210ms та Effects Ease). Шапка, scrollport, фільтр, Footer і Shell не анімуються і не змінюють розмір. Модель, фільтрація, aria, пагінація та focus оновлюються синхронно. Вихідний візуальний шар обмежений видимою частиною тіла, inert, aria-hidden, pointer-events:none; не є другою інтерактивною таблицею. Хмара зберігає чинний renderer до завершення fade-out. Повторна зміна або destroy відміняє попередній ефект і звільняє ресурси. Reduced motion — без переходу. Не анімувати звичайне сортування, пагінацію чи кожне натискання клавіші, якщо стан не змінився.

## Ручне оновлення наявної колекції — 2026-11-30

Ручне асинхронне оновлення даних: `createIconButton({variant:'mini', icon:'refresh'})` + `setButtonLoading(button,true)` перед запитом і `setButtonLoading(button,false)` у `finally`. Спільний Material 3 Expressive морфінг 18px у центрі; не обертати іконку refresh, не створювати окремий spinner і не обмежуватися native disabled. Повторна активація блокується, фокус і геометрія зберігаються, іконка відновлюється після успіху або помилки. У Глосарії та E-добавках наявні дані не приховуються під час запиту й зберігаються при відмові; стан B із Material Loader застосовується за відсутності snapshot. Див. [Button](button.md).


## Колонки з кількома значеннями — 30.11.2026

Спільний механізм фільтрації приймає скаляр або масив значень колонки, зокрема через `filterValue(row)`. Кожне значення — окремий пункт фасета; комбінації не стають новими пунктами. OR між значеннями однієї колонки, AND між колонками. Лічильник рахує кожен запис один раз для кожного його значення; повтори у масиві не збільшують кількість. Порожній масив означає «Порожньо». Обидва вигляди, setFilter, скидання та контекстні лічильники використовують цю єдину логіку. Розбір формату зовнішнього джерела належить його parser; UI не вгадує розділювачі у довільному тексті.

## Опційна компактна ширина колонки

Декларативний `columns[].width` (додатне число CSS px) задає ширину комірки шапки в чинному `table-layout: fixed`; інші колонки отримують решту місця. Явний розмір знімає лише стандартні min/max обмеження цієї колонки, не змінює sticky-поведінку, щільність або ширини інших колекцій. [MDN: table-layout](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/table-layout).

## Фіксована кількість плиток (опційно)

`createCollectionView({tileColumns:5})` задає кількість колонок спільної CSS Grid. Без параметра зберігається auto-fill. Фіксована сітка не зменшує число колонок на вузьких екранах: існуючий scrollport забезпечує горизонтальну прокрутку, мінімальні ширини й відступи залишаються з чинних токенів щільності. `createCollectionPageControls({fixedDensity:'compact'})` вимикає перемикач і читання/запис локальної переваги щільності для конкретної колекції.


Для всіх фото-слотів колекцій використовувати [Image Fallback](image-fallback.md). Справжнє фото/локальне прев’ю має пріоритет. Декоративний fallback не змінює дані, не є логотипом бренду чи фотографією товару.

## Hover +2,5% і Photo Charm (30.11.2026)

Спільна внутрішня tile-surface при hover і відкритому меню зберігає підняття і scale(1.025), без нахилу. Зовнішній hit area, grid tracks, розміри карток у потоці та контур вибору не змінюються; активна плитка має локальний z-index. На touch без відкритого меню та reduced-motion transform відсутній. Клавіатурний focus зберігає власний контур. Фото в плитках використовують спільний createDisplayPhoto з Photo Charm, без окремого feature-ефекту; таблиці зберігають компактні мініатюри.

E-добавки також використовують наявний `data-pg-tile-open-target`, як Медіатека: тільки фото відкриває Dialog; текстова частина поза кнопкою. Badge +N у photo overlay зберігає незалежну підказку.

## Рішення власника: без нахилу, зовнішнє кольорове сяйво, розподіл фото

Попередні історичні вимоги щодо tilt скасовано. У спільному CollectionView немає rotate для картки; залишається scale(1.025) і translateY(-1px) без зміни зовнішньої геометрії. Непрозора картка закриває aura всередині, зовнішнє кольорове сяйво видиме лише при hover. Фото заповнює область без внутрішніх відступів: cover, без додаткового шару заповнення. На кожний відсортований/відфільтрований список створюється спільний fallback plan; renderTile(row,{fallbackSrc}) отримує призначення за ID, включно з межами пагінації. За наявності 40 унікальних файлів у будь-яких 40 послідовних позиціях немає повтору, тому сітка на п'ять колонок не повторює сусідні заглушки. Табличні клітинки не використовують декоративних заглушок. Див. [Image Fallback](image-fallback.md), [Photo Charm](photo-charm.md).

## Compact mobile records (≤640px)

Звичайні CollectionView таблиці мають єдине вертикальне подання записів: primary field як заголовок, решта полів як label/value, наявні фото, Badge, Checkbox, RowMenu і редактори не дублюються. Сортування й фільтри використовують ті самі th/controls; кнопка «Стовпці» у контекстних діях розкриває їх, у desktop вони завжди видимі. Не змінюється обраний table/tiles, query, sort, selected IDs, pagination або джерело. Фіксована кількість плиток адаптується на телефоні. Двоколонкові document tables залишають native table з компактнішими control rails і переносом editable-тексту; групи, badges, drag, меню та експорт залишаються чинними.

Дослідження: [Apple Lists and tables](https://developer.apple.com/design/human-interface-guidelines/lists-and-tables), [SwiftUI Tables](https://developer.apple.com/documentation/swiftui/tables), [Android adaptive layout](https://developer.android.com/design/ui/mobile/guides/layout-and-content/layout-and-nav-patterns). У Pinguin не викидаємо другорядні колонки: показуємо всі значення в одному вертикальному записі. Браузерне приймання OPEN.

### Ореол поверх контейнерів

Photo Charm монтує ореол повністю видимого фото у native top layer з вирізом за скругленим контуром картки. Ореол може виходити за межі сітки поверх сусідніх блоків. Вміст самої картки обрізано за її скругленою рамкою. Прокрутка прибирає ореол, а фото в зоні перекриття вкладок не активує його. Геометрія і кліки плитки збережені. Очищення при зміні даних і destroy.

Ореол не активується для фото, частково схованого за межами scrollport, навіть якщо текст картки ще видимий. При прокрутці він зникає й повертається лише після реального руху миші над повністю видимою фотографією. Розмиття повністю видимої фотографії, як і раніше, може виходити за межі контейнера.

### Уточнення компактного запису

На телефоні показуємо primary + два найважливіші поля (за замовчуванням перші два; опційно `columns[].mobileSummary`). Інші комірки розкриває той самий mini IconButton із чинною disclosure-анімацією, без нового дизайну. Стан розкриття за стабільним ID зберігається при фільтрації, пагінації й зміні ширини; видалені ID очищаються. Поля, що збігаються з пошуковим запитом, залишаються видимими навіть у згорнутому записі. Desktop показує всі комірки, кнопка розкриття прихована. Глосарій також монтує спільні контекстні дії для доступу до сортування/фільтрів. На телефонній ширині document controls доступні без hover, у тому числі при вузькому вікні з мишею.

Для document tables на ≤640px зовнішні control rails мають по `--pg-control-size`; третя постійна команда видалення переноситься в чинне Menu, без дублювання. [Контракт генератора](table-generator.md).

Глобальний стандарт порожніх областей: [EmptyState](empty-state.md). Хмара не замінює реальний стан завантаження.

## Центрування контролів у клітинках (2026-12-04)

`column.align` підтримує `start`, `center`, `end`. Якщо render повертає лише кнопку, компактний Checkbox, LinkGroup або групу таких елементів без звичайного тексту, CollectionView автоматично центрує клітинку, якщо align не задано явно. `align:'center'` також центрує заголовок і порожні значення; текстові й числові дані без контролів зберігають попереднє вирівнювання. Badge і групи Badge (включно з actionable Badge) автоматично не центруються, лишаються біля лівого краю. Геометрія й оформлення контролів не змінюються. Штатні крайні колонки Checkbox/Menu зберігають розміри та sticky поведінку.

## Стабільні ключі колонок (04.12.2026)
Візуальний порядок масиву columns не визначає ідентичність. `column.key`, `row[column.key]`, `getRowId` є контрактом для всіх взаємодій. Джерельні CSV/Sheets нормалізує адаптер за [єдиним контрактом](sheet-columns.md).

## Спільний контент плитки
`.pg-collection-view__card-content` — чинні геометрія й типографіка плиток E-добавок, перенесені до CollectionView для повторного використання у Brands: h3 в один рядок, p до трьох рядків, спільні токени. Не створювати feature-specific дублікати.

Спільні `.pg-collection-view__card-photo` та `.pg-collection-view__card-id` повторно використовують попередню геометрію E-добавок (без зміни вигляду). Опційний `column.searchValue(row)` додає приховані синоніми до існуючого пошуку без окремої видимої колонки.

## Одиночне представлення `card` (08.12.2026)

Опційний режим `card` із `renderCard(row,{signal})` використовує канонічну поверхню картки, спільний ViewSwitch і той самий Pagination із фіксованим одним записом. Повернення до таблиці відновлює попередній pageSize. Універсальний stage центрований і не прокручується. BodyTransition підтримує вертикальний просторовий перехід зі спільними motion tokens, інертним вихідним шаром і reduced motion. Feature визначає вміст та підтверджує бізнес-операцію до заміни запису; незмінний запис не запускає перехід.

### Галерейна геометрія `card`

Одна активна квадратна картка, реальні сусідні записи зліва/справа (якщо існують), 85% масштабу, 48% непрозорості, inert/aria-hidden. Пагінація і підтверджений audit використовують спільний BodyTransition: вихід ліворуч/вхід праворуч, зворотна навігація навпаки; відстань виміряна за центрами сусідніх карток. Квадрат вписується у workspace; мінімальний розмір за вмістом дозволяє довгим назвам переноситися. Заголовок, відступи та header/content належать універсальному режиму, не feature. Reduced motion вимикає перехід, не приховує сусідів.

### Колір і фон галереї

Одиночні картки мають непрозору поверхню із 14% чинного secondary-base поверх surface та контур із 65% secondary-on-soft поверх surface; стандартна тінь виділяє активну картку. Плитки й таблиці не змінюються. Один спільний CloudGradient tertiary/page позаду stage, поза його DOM і вихідними копіями, зберігає фазу при переходах між картками. При виході з режиму або знищенні колекції renderer звільняється; reduced motion та невидимі вкладки обслуговує існуючий CloudGradient. Footer може мати навігацію без page-size FAB: Shell ховає FAB при null-контексті, не ховаючи Pagination. Під час виходу всього footer зберігається попередня reveal-анімація.

## Постійне подання колекцій

Для `modes.length > 1` передати обов’язковий стабільний версійований `modeStorageKey` до `createCollectionView`. `initialMode` — лише дефолт, збережений дозволений режим має пріоритет і читається до створення ViewSwitch та Pagination. `setMode()` і перемикач використовують один шлях збереження; зміни даних, сортування, фільтрів і навігація не скидають вибір. Невідоме значення або недоступний localStorage не блокує UI. У режимі card pageSize=1 навіть при відновленні після reload. Однорежимні колекції не читають і не записують вибір. `CollectionPageControls` лише передає ключ/дефолт, зберігає щільність окремо і не створює другий власник режиму.

Існуючі ключі без міграції: `pg:v1:e-additives:view`, `pg:v1:brands:brands:view`, `pg:v1:brands:lines:view`, `pg:v1:tools-data-views:view`, `pg:v1:tools-media-library:view`. Новий `pg:v1:catalog-review:pending:view`. «Виконані» лише table. Збереження локальне в межах origin та профілю браузера; не синхронізується між localhost, preview, production або пристроями. Не створювати локальні механізми persistence. Приймання OPEN до браузерних тестів.

## Дія активної картки

Опційний `renderCardAction(row,{signal,card})` у CollectionView монтує штатний контроль поза карткою, ліворуч від stage; він не потрапляє в анімаційні копії. За вузької області контроль переходить під stage. Обидва приглушені сусіди видимі, якщо існують. Якщо попередній запис є, дія займає окремий ряд під лівим preview, не перекриваючи його. Бізнес-умови доступності й обробники визначає feature, життєвий цикл належить CollectionView.

### Розділення навігації та видалення
Звичайна пагінація лишає записи в dataset; CollectionView зіставляє активну картку й обох сусідів за стабільними ID, а shared BodyTransition.reposition переміщує їх між слотами від виміряних координат із чинними motion tokens. Не створюється змахуваний exit для запису, який лишився в dataset, навіть при фільтрації. Лише вилучення активного запису з dataset створює інертну копію саме цієї картки, змахування догори та зникнення; сусідні картки не вилучаються. Reduced motion вимикає анімації, але зберігає результат. За короткої/вузької області зовнішня дія має окреме місце поза stage. Приймання OPEN до браузерних тестів.

### Додаткові стовпці
Колонки з optional:true спочатку приховані. setColumnVisible(key, visible) змінює заголовок і клітинки таблиці, зберігає запит і сторінку. Пошук охоплює також приховані поля. Приховування скидає сортування та фільтр цієї колонки. Основна колонка завжди видима.
