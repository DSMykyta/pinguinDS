# Hold to Confirm — шарм кнопок

Статус: opt-in, приймання OPEN до браузерної перевірки.

## Дослідження

- [dqnamo — Hold to Confirm](https://www.dqnamo.com/lab/hold-to-confirm): утримання 1600 мс, заповнення зліва направо, відкат при ранньому відпусканні, завершення й окреме вікно Undo. Оригінал — React/Motion; не переносимо залежності або skin.
- [WCAG 2.5.2 Pointer Cancellation](https://www.w3.org/WAI/WCAG22/Understanding/pointer-cancellation.html): завершення на відпусканні з можливістю скасувати до цього моменту.
- [WCAG 2.1.1 Keyboard](https://www.w3.org/WAI/WCAG22/Understanding/keyboard.html): альтернативна активація без вимоги точного часу.
- Реєстр V6: Button Loading відображає запит, Dialog Confirm приймає рішення, Section Navigator має визначений прогрес жесту. Жоден не виконує opt-in утримання кнопки; чинні власники залишаються незмінними.

## Контракт

`mountButtonHoldConfirm(button, { duration = 1600, resetAfter = 1800, onConfirm, confirmAlternative })` → `{ cancel, destroy }`.

Приймає чинний native `button[type=button]` з класом pg-button або pg-icon-button. Власник передає дію через onConfirm, не через click; confirmAlternative — асинхронний/синхронний callback, що повертає true тільки після явної згоди (у демо — чинний showConfirmDialog). Не застосовувати до toggle, tabs, submit або navigation. Повторне монтування відхиляється. Destroy обов'язковий при демонтажі.

- idle → holding → ready → confirmed → idle. Заливка росте горизонтально, раннє відпускання повертає її до нуля. Ready не виконує дію: тільки відпускання всередині після порога. Вихід за межі, pointercancel, lost capture, blur, Escape, приховування вкладки, disabled/loading скасовують жест. Другий pointer не запускає дію.
- Нативний click миші/дотику блокується; клавіатурна/assistive активація відкриває альтернативне підтвердження, без необхідності утримувати клавішу. Дія виконується максимум раз за цикл; confirmed означає прийняте підтвердження, не успіх серверної операції.
- Кнопка зберігає DOM, розміри, фокус, skin і accessible name; aria-description додає інструкцію. Заливка використовує напівпрозорий чинний foreground, без нової палітри. Reduced motion: статичний початок і повне заповнення в ready, без плавного відкату.
- Loading має пріоритет. Undo та бізнес-операція належать споживачеві; не додаємо глобальну чергу видалень або фіктивне Undo.
- Демо: /tools → «Елементи» → спільні кнопки, без зміни реальних операцій видалення. Тести: короткий клік, повний жест, вихід, клавіатурна альтернатива, cleanup, loading.

Відхилення від референсу: підтвердження на відпусканні, доступна нетаймована альтернатива, заливка з поточного кольору; timed Undo не входить до кнопкового шарму.
