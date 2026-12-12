# Stamp — перфорована карткова оболонка

Статус: спільний UI та демонстрація, без production-інтеграції; приймання OPEN.

[Референс dqnamo Stamp](https://www.dqnamo.com/lab/stamp) — статична рамка для зображення або довільного вмісту. Геометрія: 12 горизонтальних і 15 вертикальних трикутних вирізів, глибина 2.4%, співвідношення 4:5, до 14rem, внутрішній відступ 13px. Відтворюємо принцип polygon, не React, не ілюстрацію та не зовнішню бібліотеку. Тема та тінь використовують токени Pinguin. Stamp визначає лише форму; PhotoCharm і HolographicFoil залишаються окремими оптичними механізмами.

`createStamp({ horizontalPerforations:12, verticalPerforations:15, perforationDepth:2.4, label })` повертає `{ element, surface, content, destroy }`. Вміст вставляє власник через content.append. `getStampClipPath(options)` — чиста функція: H 4–32, V 4–40, depth 0–10, скінченні числа. Clip-path fallback — прямокутна поверхня. Без таймерів, власного фокуса, обробників чи анімації. CSS hooks --pg-stamp-width, --pg-stamp-aspect-ratio, --pg-stamp-padding, --pg-stamp-paper, --pg-stamp-ink; підвищена глибина збільшує безпечний відступ.

Демо: /tools → «Елементи». Можливий четвертий формат CollectionView — лише кандидат, не активований. Якщо затверджено, розширювати наявний CollectionView/ViewSwitch, спільні ID/фільтри/сортування/виділення/пагінація та persistence. Не створювати окрему модель колекції.
