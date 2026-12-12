/**
 * ╔═════════════════════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — SHARED BUTTON DEMO                                                                  ║
 * ╠═════════════════════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Перевіряє Icon+Text, Loading і Hold to Confirm на існуючих кнопках.                 ║
 * ║ ЗАЛЕЖНОСТІ: Button, Icon, SplitButton, Dialog.                                      ║
 * ║ ПУБЛІЧНИЙ API: createButtonDemo().                                                                 ║
 * ║ ПРИНЦИП: Демонструє спільні стилі; ніколи не створює іншої фабрики чи стилів кнопки.               ║
 * ╚═════════════════════════════════════════════════════════════════════════════════════════════════════╝
 */

import { createIcon } from '../../ui/icon/icon.js';
import { createSplitButton } from '../../ui/split-button/split-button.js';
import { createIconButton, createSortButton, setButtonColor, withButtonLoading, mountButtonHoldConfirm } from '../../ui/button/button.js';

import { showConfirmDialog } from '../../ui/dialog/dialog.js';

export function createButtonDemo() {
  const element = document.createElement('section');
  element.className = 'pg-tools-button-demo';
  const title = document.createElement('h3');
  title.textContent = 'Спільні кнопки — pg-button, createIconButton(), createSortButton(), createSplitButton(), withButtonLoading()';
  const hint = document.createElement('p');
  hint.textContent = 'Іконка до або після тексту; Loading показує мінливі фігури в центрі тієї ж кнопки. Hold to Confirm: утримуйте до повного заповнення та відпустіть.';
  const row = document.createElement('div');
  row.className = 'pg-tools-button-demo__row';
  const status = document.createElement('p');
  status.className = 'pg-tools-button-demo__status';
  status.setAttribute('role', 'status');
  status.textContent = 'Натисніть «Loading» для демонстрації.';

  function textButton(label, icon, position, variant = 'outline') {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'pg-button pg-button--' + variant;
    const text = document.createElement('span');
    text.textContent = label;
    button.append(...(position === 'start'
      ? [createIcon(icon), text]
      : [text, createIcon(icon)]));
    return button;
  }

  const left = textButton('Іконка зліва', 'check', 'start');
  const right = textButton('Іконка справа', 'external-link', 'end', 'secondary');
  left.addEventListener('click', () => { status.textContent = 'Іконка перед текстом.'; });
  right.addEventListener('click', () => { status.textContent = 'Іконка після тексту.'; });

  const loading = textButton('Loading', 'check', 'start', 'primary');
  loading.dataset.pgAction = 'button-loading-demo';
  const compact = createIconButton({
    label: 'Loading компактної кнопки',
    icon: 'search',
    action: 'button-loading-mini-demo',
    variant: 'mini',
  });
  const pending = new Set();

  function demoDelay() {
    return new Promise(resolve => {
      const task = { id: null, finish: null };
      task.finish = () => {
        clearTimeout(task.id);
        pending.delete(task);
        resolve();
      };
      task.id = setTimeout(task.finish, 1400);
      pending.add(task);
    });
  }
  async function demonstrate(button) {
    status.textContent = 'Триває демонстраційне завантаження…';
    await withButtonLoading(button, demoDelay);
    if (element.isConnected) status.textContent = 'Демонстраційне завантаження завершено.';
  }
  loading.addEventListener('click', () => { void demonstrate(loading); });
  compact.addEventListener('click', () => { void demonstrate(compact); });

  const sort = createSortButton({ label: 'Сортування', onSort: direction => {
    sort.setDirection(direction);
    status.textContent = direction === 'asc' ? 'За зростанням' : 'За спаданням';
  } });
  const micro = createIconButton({ label: 'Компактна дія', icon: 'sliders', variant: 'micro',
    onClick: () => { status.textContent = 'Компактна дія'; } });
  const split = createSplitButton({
    label: 'Зберегти', icon: 'save', menuLabel: 'Варіанти збереження',
    items: [
      { label: 'Зберегти як', value: 'save-as', icon: 'pencil' },
      { label: 'Створити копію', value: 'copy', icon: 'layers' },
      { label: 'Експортувати', value: 'export', icon: 'external-link' },
    ],
    onAction: () => { status.textContent = 'Демо: зберегти.'; },
    onSelect: (value, item) => { status.textContent = 'Демо: ' + item.label + '.'; },
  });
  const tertiaryWhite = textButton('Tertiary / white', 'copy', 'start');
  setButtonColor(tertiaryWhite, { tone: 'tertiary', appearance: 'solid', foreground: 'white' });
  tertiaryWhite.addEventListener('click', () => { void demonstrate(tertiaryWhite); });
  const hold = textButton('Утримуйте для підтвердження', 'check', 'start');
  setButtonColor(hold, { tone: 'danger', appearance: 'soft' });
  hold.dataset.pgAction = 'button-hold-confirm-demo';
  const holdController = mountButtonHoldConfirm(hold, {
    onConfirm: () => { status.textContent = 'Демо: дію підтверджено.'; },
    confirmAlternative: () => showConfirmDialog({
      title: 'Підтвердити дію?',
      message: 'Це лише демонстрація шарму кнопки.',
      confirmText: 'Підтвердити',
      cancelText: 'Скасувати',
    }),
  });
  row.append(left, right, loading, compact, sort.element, micro, split.element, tertiaryWhite, hold);
  element.append(title, hint, row, status);
  return {
    element,
    destroy() {
      for (const task of [...pending]) task.finish();
      holdController.destroy();
      split.destroy();
      element.remove();
    },
  };
}
