/**
 * ╔════════════════════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — TABLE GENERATOR                                                                     ║
 * ╠════════════════════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Композиція редактора складу і контекстних дій.                                        ║
 * ║ ЗАЛЕЖНОСТІ: Model, shared table, Drag Reorder, editable text, Menu, Button, Icon.                                  ║
 * ║ ПУБЛІЧНИЙ API: createTableGenerator().                                                             ║
 * ║ ПРИНЦИП: Немає feature CSS, власного Shell або дубльованих UI-компонентів.                         ║
 * ╚════════════════════════════════════════════════════════════════════════════════════════════════════╝
 */

import { createTableModel } from './model.js';
import { getRowTranslationSegments } from './templates.js';
import { getGlossaryStatus,subscribeGlossaryStatus,loadGlossary,translateGlossaryDetailed } from '../../core/glossary.js';
import { showMagicDialog } from './magic-dialog.js';
import { isBasisHeader, normalizeServingSpacing } from './serving-language.js';
import { getServingIssue } from './serving-validation.js';
import { getQuantityIssue } from './nutrition-quantity.js';
import { resolveTableCapabilities } from './capabilities.js';
import { getTableRowHints } from './row-hints.js';
import { createRowHintBadges } from './row-hint-badges.js';
import { createCorrectionSuggestions } from './correction-suggestions.js';
import { createLanguageControl } from './language-control.js';
import { createTableDraft } from './draft.js';
import { getTableResult } from './export.js';
import { copyTableResult, getCopyIssue } from './copy-result.js';
import { showConfirmDialog } from '../../ui/dialog/dialog.js';
import { showToast } from '../../ui/toast/toast.js';
import { createIconButton, setButtonColor } from '../../ui/button/button.js';
import { createButtonGroup } from '../../ui/button-group/button-group.js';
import { createDisclosure } from '../../ui/disclosure/disclosure.js';
import { createIcon } from '../../ui/icon/icon.js';
import { createBadge } from '../../ui/badge/badge.js';
import { createMenu } from '../../ui/menu/menu.js';
import { configureToolbar } from '../../ui/toolbar/toolbar.js';
import { createRevealPanel } from '../../ui/reveal-panel/reveal-panel.js';
import { createSegmentSwitch } from '../../ui/segment-switch/segment-switch.js';
import { mountTextReel } from '../../ui/vertical-reel/vertical-reel.js';
import { mountDragReorder } from '../../ui/drag-reorder/drag-reorder.js';
import { syncTableGroupEdges } from '../../ui/collection-view/table-group-layout.js';

export function createTableGenerator(overrides) {
  const capabilities = resolveTableCapabilities(overrides);
  const model = createTableModel(capabilities);
  const controller = new AbortController();
  const { signal } = controller;
  const draft = createTableDraft({
    model, getStorage: () => window.localStorage,
    onError(error) {
      console.warn('Table draft:', error);
      showToast('Не вдалося прочитати або зберегти чернетку таблиці. Перевірте сховище браузера.', { type: 'warning' });
    },
  });
  window.addEventListener('pagehide', () => draft.flush(), { signal });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) draft.flush();
  }, { signal });
  const element = document.createElement('div');
  element.className = 'pg-table-surface';
  const table = document.createElement('table');
  table.className = 'pg-table';
  table.dataset.pgControlRails = 'outside';
  table.setAttribute('aria-label', 'Таблиці');
  const columns = document.createElement('colgroup');
  const leading = document.createElement('col');
  const nameColumn = document.createElement('col');
  const amountColumn = document.createElement('col');
  const trailing = document.createElement('col');
  leading.className = trailing.className = 'pg-table__control-column';
  trailing.dataset.pgActionsCount = '2';
  columns.append(leading, nameColumn, amountColumn, trailing);
  const body = document.createElement('tbody');
  body.dataset.pgGrouped = '';
  table.append(columns, body);
  element.append(table);
  const rows = new Map();
  const compact = window.matchMedia('(max-width: 640px)');
  const hasRowHints = true; // P0 is always active.
  function syncRowHints() {
    if (!hasRowHints) return;
    const hints = getTableRowHints(model.getSnapshot().entries, capabilities, model.getLanguage());
    for (const [id, record] of rows) record.syncHints(hints.get(id));
  }
  const unsubscribeRowHints = hasRowHints ? model.subscribe(syncRowHints) : null;
  function refreshLayout() {
    // Hidden tab panels report zero width. Preserve the last valid geometry.
    if (!element.isConnected || element.closest('[hidden]') || element.clientWidth <= 0) return;
    const available = Math.max(0, element.clientWidth - leading.getBoundingClientRect().width - trailing.getBoundingClientRect().width);
    if (!available) return;
    const share = compact.matches ? .64 : .7;
    nameColumn.style.width = available * share + 'px';
    amountColumn.style.width = available * (1-share) + 'px';
  }
  const resize = new ResizeObserver(refreshLayout);
  resize.observe(element);
  function syncCompactRows() {
    for (const record of rows.values()) record.syncCompactActions();
    refreshLayout();
  }
  compact.addEventListener('change', syncCompactRows);
  const reorder = mountDragReorder({
    container: body, itemSelector: 'tr',
    onMove: ({ item, to }) => {
      if (!model.moveEntry(item.dataset.pgEntryId, to)) return false;
      updateAvailability();
      return true;
    },
  });

  function updateAvailability() {
    // Read model order, including a committed drag before the physical DOM move.
    syncTableGroupEdges(model.getSnapshot().entries.map(entry => rows.get(entry.id)?.row).filter(Boolean));
    syncRowHints();
    const ingredientIds=model.getIngredientRowIds();
    for(const [id,record] of rows)record.syncTranslationStatus(ingredientIds.has(id));
    separator.disabled = !model.canAdd('separator');
    for (const [id, { remove, menu }] of rows) {
      remove.disabled = !model.canRemove(id);
      menu.setItemDisabled('separator', !model.canSetKind(id, 'separator'));
    }
  }

  function removeRow(id) {
    const record = rows.get(id);
    if (!record || rows.size === 1) return;
    reorder.cancel();
    const next = record.row.nextElementSibling ?? record.row.previousElementSibling;
    if (!model.removeEntry(id)) return;
    record.disposeControls();
    record.menu.destroy();
    record.controller.abort();
    record.row.remove();
    rows.delete(id);
    updateAvailability();
    const focusTarget = next?.querySelector('[contenteditable]:not([hidden])') ?? next?.querySelector('[data-pg-drag-handle]');
    focusTarget?.focus({ preventScroll: true });
    focusTarget?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    return true;
  }

  function appendEntry(entry, before = null, sync = true) {
    reorder.cancel();
    const rowController = new AbortController();
    const signal = rowController.signal;
    const row = body.insertRow();
    if (before) body.insertBefore(row, before);
    let current = entry;
    row.dataset.pgEntryId = entry.id;
    row.dataset.pgEntryKind = entry.kind;
    row.toggleAttribute('data-pg-table-separator', entry.kind === 'separator');
    row.toggleAttribute('data-pg-table-heading', entry.kind === 'heading');
    const rail = row.insertCell();
    rail.className = 'pg-collection-view__selection-cell';
    const handle = createIconButton({
      label: 'Перемістити рядок', icon: 'swap-vert', variant: 'mini',
      action: 'move-row', tooltip: true,
    });
    handle.dataset.pgDragHandle = '';
    handle.setAttribute('aria-keyshortcuts', 'ArrowUp ArrowDown');
    const leadingControls = document.createElement('div');
    leadingControls.className = 'pg-collection-view__row-controls';
    leadingControls.append(handle);
    rail.append(leadingControls);

    function cell(key, label) {
      let td = row.insertCell();
      const content = document.createElement('span');
      let multiline = entry.inputMode === 'field';
      content.className = 'pg-collection-view__cell-content';
      content.contentEditable = 'plaintext-only';
      content.setAttribute('role', 'textbox');
      content.setAttribute('aria-label', label);
      content.setAttribute('aria-multiline', 'false');
      content.textContent = entry[key];
      const textReel = mountTextReel(content);
      const suggestions=key==='name'?createCorrectionSuggestions({target:content,reel:textReel,onApply({start,end,source,suggestion}){
        const old=content.textContent;
        if(getGlossaryStatus()!=='ready'||old.slice(start,end)!==source||current.name!==old)return;
        const next=old.slice(0,start)+suggestion+old.slice(end);
        const updated=model.updateEntry(entry.id,{name:next});
        if(!updated)return;
        current=updated;textReel.replace(next,{animate:false});
        updateAvailability();
        content.focus({preventScroll:true});
        const selection=content.ownerDocument.getSelection();
        if(content.firstChild)selection?.collapse(content.firstChild,start+suggestion.length);
      }}):null;
      const hintBadges = createRowHintBadges();
      let cellLayout = hintBadges ? document.createElement('span') : null;
      if (cellLayout) cellLayout.className = 'pg-table__cell-layout';
      function validateLanguage(state) {
        const servingCell = key === (state.layout === 'two' ? 'value' : 'name');
        const language = model.getLanguage();
        const issue = content.hidden ? null : isBasisHeader(state)
          ? (servingCell ? getServingIssue(state, language, capabilities) : null)
          : key === 'value' ? getQuantityIssue(state, language, capabilities) : null;
        const invalid = Boolean(issue);
        if (invalid) {
          td.dataset.pgState = 'error';
          content.setAttribute('aria-invalid', 'true');
          content.dataset.pgTooltip = issue.message;
        } else {
          delete td.dataset.pgState;
          content.removeAttribute('aria-invalid');
          delete content.dataset.pgTooltip;
        }
      }

      // Ordinary document cells remain editable at all times. Native input,
      // selection and IME events never rerender the row during normal typing.
      content.addEventListener('beforeinput', event => {
        if (!multiline && ['insertParagraph', 'insertLineBreak'].includes(event.inputType)) event.preventDefault();
      }, { signal });
      content.addEventListener('keydown', event => {
        if (!multiline && event.key === 'Enter' && !event.isComposing && !event.ctrlKey) event.preventDefault();
      }, { signal });
      content.addEventListener('input', () => {
        const value = multiline ? content.innerText.replace(/\r\n?/g, '\n') : content.innerText.replace(/[\r\n]+/g, ' ');
        // Normalize a multiline paste without accepting markup into the model.
        if (!multiline && (content.textContent !== value || content.childElementCount)) {
          content.textContent = value;
          const selection = content.ownerDocument.getSelection();
          if (selection && content.contains(selection.anchorNode)) selection.collapse(content, content.childNodes.length);
        }
        current = model.updateEntry(entry.id, { [key]: value }) || current;
        name.validateLanguage(current);
        amount.validateLanguage(current);
        if(key==='name'){
          const ids=model.getIngredientRowIds();
          for(const [id,record] of rows)record.syncTranslationStatus(ids.has(id));
        }
      }, { signal });
      // Repair spacing after editing, never move the caret during typing.
      if (capabilities.servingSpacing && key === 'value') content.addEventListener('blur', () => {
        if (content.hidden || !isBasisHeader(current)) return;
        const normalized = normalizeServingSpacing(current.value);
        if (normalized === current.value) return;
        textReel.cancel();
        content.textContent = normalized;
        current = model.updateEntry(entry.id, { value: normalized }) || current;
        validateLanguage(current);
      }, { signal });

      function render(state) {
        textReel?.cancel();
        const empty = state.kind === 'separator';
        const heading = state.kind === 'heading';
        const wide = heading || (!empty && state.layout !== 'two');
        const collapsed = wide && key === 'value';
        const tag = ['header', 'subheader'].includes(state.kind) ? 'th' : 'td';
        if (td.localName !== tag) {
          const next = document.createElement(tag);
          td.replaceWith(next);
          td = next;
        }
        td.colSpan = wide && key === 'name' ? 2 : 1;
        td.toggleAttribute('data-pg-cell-collapsed', collapsed);
        content.hidden = empty || collapsed;
        if (empty || collapsed) delete td.dataset.pgAction;
        else td.dataset.pgAction = 'cell-edit-inline';
        multiline = state.inputMode === 'field';
        content.setAttribute('aria-multiline', String(multiline));
        // Values are preserved by the model even when a mode hides a cell.
        content.textContent = state[key];
        let node = textReel?.element ?? content;
        if (state.italic && !empty) {
          const em = document.createElement('em');
          em.append(node); node = em;
        }
        if (state.kind === 'header' || (state.bold && !empty && !heading)) {
          const strong = document.createElement('strong');
          strong.append(node); node = strong;
        }
        if (heading && key === 'name') {
          const title = document.createElement('h3');
          title.append(node); node = title;
        }
        const trailingTarget = cellLayout && !empty && !heading &&
          (wide ? key === 'name' : key === 'value');
        if (trailingTarget) {
          // Preserve direct strong/em semantics and their existing tests.
          const layoutTag = node.localName === 'strong' || node.localName === 'em' ? node.localName : 'span';
          if (cellLayout.localName !== layoutTag) cellLayout = document.createElement(layoutTag);
          cellLayout.className = 'pg-table__cell-layout';
          cellLayout.replaceChildren(...(layoutTag === 'span' ? [node] : Array.from(node.childNodes)), hintBadges.element);
          td.replaceChildren(cellLayout);
        } else td.replaceChildren(node);
        validateLanguage(state);
      }
      render(entry);
      return { content, render, textReel, validateLanguage,
        syncTranslationStatus(isIngredient,state=current){
          const language=model.getLanguage();
          const parts=content.hidden||getGlossaryStatus()!=='ready'?[]:getRowTranslationSegments({...state,name:content.textContent},language,isIngredient);
          textReel.setUntranslated(parts);
          suggestions?.sync(parts);
        },
        syncHints(hints) { hintBadges?.render(hints); },
        destroyHints() { suggestions?.destroy(); hintBadges?.destroy(); },
      };
    }
    const name = cell('name', 'Назва');
    const amount = cell('value', 'Кількість');

    function apply(patch) {
      const next = model.updateEntry(entry.id, patch);
      if (!next) return;
      current = next;
      row.dataset.pgEntryKind = next.kind;
      row.toggleAttribute('data-pg-table-separator', next.kind === 'separator');
      row.toggleAttribute('data-pg-table-heading', next.kind === 'heading');
      name.render(next);
      amount.render(next);
      menu.setCheckedRadio(next.kind === 'heading' ? null : next.kind);
      syncFormatting();
      updateAvailability();
    }
    function setKind(kind) { apply({ kind, bold: false }); }

    const formatItems = [
      { id: 'bold', label: 'Жирний', icon: 'format-bold' },
      { id: 'italic', label: 'Курсив', icon: 'format-italic' },
      { id: 'heading', label: 'Заголовок H3', icon: 'format-h3' },
      { id: 'merged', label: "Об’єднати", icon: 'fit-page' },
      { id: 'single', label: 'Одна колонка', icon: 'crop-portrait' },
    ];
    function toggleFormat(id) {
      if (current.kind === 'separator') return;
      if (id === 'heading') apply({ kind: current.kind === 'heading' ? 'data' : 'heading', bold: false });
      else if (id === 'bold' || id === 'italic') apply({ [id]: !current[id] });
      else apply({ layout: current.layout === id ? 'two' : id });
    }
    const formatting = document.createElement('div');
    configureToolbar(formatting, { variant: 'floating', density: 'compact' });
    formatting.setAttribute('role', 'toolbar');
    formatting.setAttribute('aria-label', 'Форматування рядка');
    const formatButtons = new Map();
    for (const item of formatItems) {
      const button = createIconButton({
        label: item.label, icon: item.icon, action: item.id,
        variant: 'mini', tooltip: true, onClick: () => toggleFormat(item.id),
      });
      formatting.append(button);
      formatButtons.set(item.id, button);
    }
    formatting.addEventListener('keydown', event => {
      if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
      const enabled = [...formatButtons.values()].filter(button => !button.disabled);
      if (!enabled.length) return;
      const index = enabled.indexOf(document.activeElement);
      const next = event.key === 'Home' ? 0 : event.key === 'End' ? enabled.length - 1 :
        (index + (event.key === 'ArrowRight' ? 1 : -1) + enabled.length) % enabled.length;
      event.preventDefault();
      enabled[next].focus();
    }, { signal });
    function insert(position) {
      const added = model.insertEntry(entry.id, position);
      if (!added) return;
      appendEntry(added, position === 'above' ? row : row.nextElementSibling);
    }
    const insertion = document.createElement('div');
    configureToolbar(insertion, { variant: 'floating', density: 'compact' });
    insertion.setAttribute('role', 'group');
    insertion.setAttribute('aria-label', 'Створення рядка');
    for (const [position, label, icon] of [
      ['above', 'Створити вгорі', 'arrow-up'],
      ['below', 'Створити внизу', 'arrow-down'],
    ]) {
      insertion.append(createIconButton({
        label, icon, action: 'insert-' + position, variant: 'mini', tooltip: true,
        onClick: () => insert(position),
      }));
    }
    const actionRow = document.createElement('div');
    actionRow.className = 'pg-menu__section-row';
    actionRow.append(formatting, insertion);
    const inputMode = createSegmentSwitch({
      label: 'Режим вводу', compact: true, fit: true, value: entry.inputMode,
      options: [{ label: 'Строка', value: 'row' }, { label: 'Поле', value: 'field' }],
      onChange: value => apply({ inputMode: value }),
    });
    function syncFormatting() {
      const implicit = ['header', 'heading'].includes(current.kind);
      const empty = current.kind === 'separator';
      const active = { bold: implicit || current.bold, italic: current.italic,
        heading: current.kind === 'heading', merged: current.layout === 'merged', single: current.layout === 'single' };
      for (const item of formatItems) {
        const button = formatButtons.get(item.id);
        button.disabled = empty || (item.id === 'bold' && implicit) ||
          (current.kind === 'heading' && ['merged', 'single'].includes(item.id));
        button.setAttribute('aria-pressed', String(!empty && active[item.id]));
      }
      inputMode.setDisabled(empty);
    }
    const actions = row.insertCell();
    actions.className = 'pg-collection-view__actions-cell';
    actions.dataset.pgActionsCount = '2';
    const menu = createMenu({
      label: 'Дії рядка', align: 'end', preferredWidth: 292, interaction: 'settings',
      sections: [actionRow, inputMode.element], sectionDividers: false,
      items: [
        { label: 'Заголовок', value: 'header', type: 'radio', checked: entry.kind === 'header' },
        { label: 'Підзаголовок', value: 'subheader', type: 'radio', checked: entry.kind === 'subheader' },
        { label: 'Звичайний', value: 'data', type: 'radio', checked: entry.kind === 'data' },
        { label: 'Порожній', value: 'separator', type: 'radio', checked: entry.kind === 'separator' },
      ],
      onSelect: setKind,
    });
    menu.trigger.replaceChildren(createIcon('ellipsis'));
    menu.trigger.classList.add('pg-mini-button');
    menu.trigger.setAttribute('aria-label', 'Дії рядка');
    menu.element.classList.add('pg-collection-view__row-menu');
    const remove = createIconButton({
      label: 'Видалити рядок', icon: 'x', variant: 'mini', tone: 'danger', appearance: 'ghost',
      action: 'delete-row', tooltip: true, onClick: () => removeRow(entry.id),
    });
    remove.dataset.pgToneIdle = 'neutral';
    remove.setAttribute('aria-keyshortcuts', 'Control+Delete');
    const rowControls = document.createElement('div');
    rowControls.className = 'pg-collection-view__row-controls';
    rowControls.append(menu.element, remove);
    actions.append(rowControls);
    // One delete button, one handler. On phones it belongs to the existing
    // insertion/action toolbar inside the row menu instead of a second rail.
    function syncCompactActions() {
      const target = compact.matches ? insertion : rowControls;
      if (remove.parentElement === target) return;
      const focused = document.activeElement === remove;
      target.append(remove);
      if (focused) {
        if (!compact.matches || !remove.closest('[hidden],[inert]')) remove.focus({preventScroll:true});
        else menu.trigger.focus({preventScroll:true});
      }
    }
    syncCompactActions();
    rows.set(entry.id, { row, menu, remove, controller: rowController, syncCompactActions,
      syncHints(hints) {
        const wide = current.layout !== 'two' || current.kind === 'heading';
        name.syncHints(wide ? hints : undefined);
        amount.syncHints(wide ? undefined : hints);
      },
      syncTranslationStatus(isIngredient){name.syncTranslationStatus(isIngredient);},
      syncLanguage(next, animate = true) {
        const isIngredient=model.getIngredientRowIds().has(next.id);
        if (current.name !== next.name) {
          const detail=translateGlossaryDetailed(current.name,model.getLanguage());
          if((isIngredient||next.kind==='data'&&next.layout==='two')&&detail.text===next.name){
            name.textReel.replaceParts(next.name,detail.segments,{animate});
          }else name.textReel.replace(next.name, { animate });
        }
        name.syncTranslationStatus(isIngredient,next);
        if (current.value !== next.value) amount.textReel.replace(next.value, { animate });
        current = next;
        name.validateLanguage(next);
        amount.validateLanguage(next);
      },
      disposeControls() { name.textReel.destroy(); amount.textReel.destroy(); name.destroyHints(); amount.destroyHints(); actionRow.remove(); inputMode.destroy(); },
    });
    syncFormatting();
    if (sync) updateAvailability();
    return entry.kind === 'separator' ? handle : name.content;
  }
  const controls = document.createElement('div');
  const add = document.createElement('button');
  add.type = 'button';
  add.className = 'pg-button pg-button--list-item';
  add.dataset.pgAlign = 'start';
  add.append(createIcon('plus'), document.createTextNode('Новий рядок'));
  function addRow(kind = 'data') {
    const entry = model.addEntry({ kind });
    if (!entry) return false;
    const target = appendEntry(entry);
    target.focus({ preventScroll: true });
    target.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    return true;
  }
  add.addEventListener('click', () => addRow(), { signal });
  add.setAttribute('aria-keyshortcuts', 'Control+Enter');
  const separator = document.createElement('button');
  separator.type = 'button';
  separator.className = 'pg-button pg-button--list-item';
  separator.dataset.pgAlign = 'start';
  separator.append(createIcon('minus'), document.createTextNode('Розділювач'));
  separator.addEventListener('click', () => addRow('separator'), { signal });
  separator.setAttribute('aria-keyshortcuts', 'Control+Shift+Enter');
  function appendTemplate(type) {
    reorder.cancel();
    const added = model.addTemplate(type);
    if (!added || !added.length) return;
    for (const entry of added) appendEntry(entry, null, false);
    updateAvailability();
    const first = added.find(entry => entry.kind !== 'separator');
    if (first) rows.get(first.id)?.row.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
  const rowGroup = document.createElement('div');
  rowGroup.className = 'pg-aside__list';
  const rowDisclosure = createDisclosure({ label: 'Рядки', content: rowGroup, expanded: true });
  const ingredients = document.createElement('button');
  ingredients.type = 'button';
  ingredients.className = 'pg-button pg-button--list-item';
  ingredients.dataset.pgAlign = 'start';
  ingredients.append(createIcon('science'), document.createTextNode('Інгредієнти'));
  ingredients.addEventListener('click', () => appendTemplate('ingredients'), { signal });
  rowGroup.append(add, separator, ingredients);
  const templateGroup = document.createElement('div');
  templateGroup.className = 'pg-aside__list';
  const templateDisclosure = createDisclosure({ label: 'Заповнення', content: templateGroup, expanded: true });
  const templateToolbar = document.createElement('div');
  configureToolbar(templateToolbar, { variant: 'floating', density: 'compact' });
  templateToolbar.setAttribute('role', 'group');
  templateToolbar.setAttribute('aria-label', 'Шаблони заповнення');
  for (const [type, label, icon] of [
    ['warning', 'Додати попередження', 'triangle-alert'],
    ['composition', 'Додати різний склад', 'call-split'],
    ['nutrition', 'Додати харчову цінність', 'nutrition'],
    ['vitamins', 'Додати вітаміни', 'local-pharmacy'],
    ['aminos', 'Додати амінокислоти', 'pill'],
  ]) {
    const button = createIconButton({ label, icon, action: 'template-' + type, variant: 'mini', tooltip: true });
    button.addEventListener('click', () => appendTemplate(type), { signal });
    templateToolbar.append(button);
  }
  templateGroup.append(templateToolbar);
  controls.className = 'pg-aside__list';
  const resultGroup = document.createElement('div');
  configureToolbar(resultGroup, { variant: 'plain', density: 'compact' });
  resultGroup.setAttribute('role', 'group');
  resultGroup.setAttribute('aria-label', 'Результат');
  const getResult = () => getTableResult(model.getSnapshot(), capabilities);
  let copying = false;
  async function copyResult(format) {
    if (copying || signal.aborted) return;
    copying = true;
    try {
      await copyTableResult({
        result: getResult(), format,
        clipboard: navigator.clipboard,
        notify: (message, options) => { if (!signal.aborted) showToast(message, options); },
      });
    } finally {
      copying = false;
    }
  }
  const copyGroup = createButtonGroup({
    label: 'Копіювання',
    variant: 'connected', appearance: 'tonal', size: 'xs', selection: 'none',
    items: [
      { id: 'html', label: 'Склад', onClick: copyResult },
      { id: 'br', label: '1 порція', onClick: copyResult },
    ],
  });
  const copyButtons = new Map([...copyGroup.element.children].map(button => {
    const format = button.dataset.pgGroupItem;
    setButtonColor(button, { tone: 'tertiary', appearance: 'soft' });
    button.dataset.pgAction = 'copy-' + format;
    button.dataset.pgTooltip = format === 'html' ? 'Копіювати HTML складу' : 'Копіювати склад на 1 порцію';
    return [format, button];
  }));
  resultGroup.append(copyGroup.element);
  const resultReveal = createRevealPanel({ element: resultGroup, direction: 'top' });
  function syncCopyActions() {
    const result = getResult();
    let available = false;
    for (const [format, button] of copyButtons) {
      button.disabled = Boolean(getCopyIssue(result, format));
      available ||= !button.disabled;
    }
    resultReveal.setVisible(available);
  }
  const unsubscribeCopyActions = model.subscribe(syncCopyActions);
  syncCopyActions();
  const templateDivider = document.createElement('hr');
  templateDivider.className = 'pg-aside__divider';
  controls.className = 'pg-aside__groups';
  controls.append(rowDisclosure.element, templateDivider, templateDisclosure.element);
  // The active tool owns page shortcuts, even when no cell has focus.
  // The listener is removed on unmount; hidden tabs and other editors keep theirs.
  function onShortcut(event) {
    if (event.defaultPrevented || event.isComposing ||
        event.repeat || !event.ctrlKey || event.altKey || event.metaKey ||
        !element.isConnected || element.closest('[hidden], [inert]') ||
        !element.getClientRects().length || document.querySelector('dialog[open]') ||
        body.dataset.pgDragState === 'active') return;
    const target = event.target;
    const local = element.contains(target) || controls.contains(target) || resultGroup.contains(target);
    if (!local && target.closest?.('input, textarea, select, [contenteditable], [role="textbox"], [role="combobox"], [role="dialog"], [role="menu"], [role="listbox"], [popover]')) return;
    if (event.key === 'Enter') {
      event.preventDefault();
      const kind = event.shiftKey ? 'separator' : 'data';
      if (!model.canAdd(kind)) return;
      for (const { menu } of rows.values()) menu.close();
      addRow(kind);
    } else if (event.key === 'Delete' && !event.shiftKey) {
      // Never guess from the last row. A focused row wins; otherwise the
      // row directly under the pointer is an explicit target.
      const focused = target.closest?.('tr[data-pg-entry-id]');
      const hovered = body.querySelector('tr[data-pg-entry-id]:hover');
      const row = focused && body.contains(focused) ? focused : hovered;
      if (!row || !body.contains(row)) return;
      event.preventDefault();
      removeRow(row.dataset.pgEntryId);
    }
  }
  document.addEventListener('keydown', onShortcut, { signal });
  function clearRows() {
    for (const { menu, controller: rowController, disposeControls } of rows.values()) {
      disposeControls();
      rowController.abort();
      menu.destroy();
    }
    rows.clear();
    body.replaceChildren();
  }
  let resetting = false;
  const refresh = createIconButton({
    label: 'Оновити таблицю', icon: 'refresh', action: 'reset-table', variant: 'mini',
    tooltip: true, onClick: async () => {
      if (resetting || signal.aborted) return;
      resetting = true;
      try {
        const confirmed = await showConfirmDialog({
          title: 'Оновити таблицю?',
          message: 'Усі введені рядки та збережена чернетка будуть очищені.',
          confirmText: 'Очистити', destructive: true,
        });
        if (!confirmed || signal.aborted) return;
        reorder.cancel();
        clearRows();
        const initial = model.reset();
        const target = appendEntry(initial);
        if (draft.flush()) showToast('Таблицю очищено.', { type: 'success' });
        target.focus({ preventScroll: true });
        target.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      } finally {
        resetting = false;
      }
    },
  });
  let importing = false;
  async function openMagic() {
    if (importing || languageControl?.isBusy() || signal.aborted) return;
    importing = true;
    let firstId;
    try {
      const decision = await showMagicDialog({
        language: model.getLanguage(),
        capabilities,
        onImport(fields) {
          if (signal.aborted) return false;
          const change = model.importEntries(fields);
          if (!change) return false;
          firstId = change.firstId;
          reorder.cancel();
          if (change.replacesPlaceholder) clearRows();
          for (const entry of change.added) appendEntry(entry, null, false);
          updateAvailability();
          return true;
        },
      });
      if (decision === 'confirm' && !signal.aborted) {
        const row = rows.get(firstId)?.row;
        row?.querySelector('[contenteditable]:not([hidden])')?.focus({ preventScroll: true });
        row?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
        showToast('Рядки додано до таблиці.', { type: 'success' });
      }
    } catch (error) {
      console.error('Table Magic:', error);
      if (!signal.aborted) showToast('Не вдалося відкрити імпорт складу.', { type: 'error' });
    } finally {
      importing = false;
    }
  }
  const headerActions = document.createElement('div');
  configureToolbar(headerActions, { variant: 'plain', density: 'compact' });
  const languageControl = capabilities.languageSwitch ? createLanguageControl({
    model, signal, lockNodes: [element, controls, headerActions],
    beforeChange: async () => {
      reorder.cancel();
      return getGlossaryStatus()==='ready';
    },
    syncRow: (entry, animate) => rows.get(entry.id)?.syncLanguage(entry, animate),
    onError(error) {
      console.error('Table language:', error);
      showToast('Не вдалося змінити мову складу.', { type: 'error' });
    },
  }) : null;
  headerActions.append(resultGroup);
  const languageSlot=document.createElement('span');
  languageSlot.hidden=true;
  if(languageControl){languageSlot.append(languageControl.element);headerActions.append(languageSlot);}
  headerActions.append(refresh);
  const glossaryNotice=document.createElement('div');
  glossaryNotice.hidden=true;
  glossaryNotice.dataset.pgGlossaryNotice='';
  glossaryNotice.style.marginInlineStart='auto';
  const noticeToolbar=document.createElement('div');
  configureToolbar(noticeToolbar,{variant:'plain',density:'compact'});
  const notice=createBadge({variant:'text',tone:'warning',value:'Глосарій недоступний'});
  notice.element.setAttribute('role','status');
  const retryGlossary=createIconButton({label:'Повторити підключення глосарія',icon:'refresh',action:'retry-glossary',variant:'mini',tooltip:true,onClick:()=>{void loadGlossary({force:true});}});
  noticeToolbar.append(notice.element,retryGlossary);glossaryNotice.append(noticeToolbar);
  function syncGlossaryStatus(){
    const state=getGlossaryStatus();
    languageSlot.hidden=state!=='ready';
    glossaryNotice.hidden=state!=='unavailable';
    updateAvailability();syncCopyActions();
  }
  for (const entry of model.getSnapshot().entries) appendEntry(entry, null, false);
  updateAvailability();
  // Existing shared snapshot, including the approved Corrections registry.
  const unsubscribeGlossary=subscribeGlossaryStatus(syncGlossaryStatus);
  syncGlossaryStatus();
  if(getGlossaryStatus()!=='ready')void loadGlossary();
  return Object.freeze({
    element,
    getSnapshot: model.getSnapshot,
    getResult,
    headerActions,
    resultActions: resultGroup,
    glossaryNotice,
    refreshLayout,
    getAsideContext: () => ({
      title: 'Таблиці',
      controls,
      fabAction: { label: 'Магія', icon: 'science', popup: 'dialog', onActivate: openMagic },
    }),
    destroy() {
      draft.destroy();
      reorder.destroy();
      resize.disconnect();
      compact.removeEventListener('change', syncCompactRows);
      unsubscribeGlossary();
      controller.abort();
      glossaryNotice.remove();
      clearRows();
      languageControl?.destroy();
      rowDisclosure.destroy();
      templateDisclosure.destroy();
      headerActions.remove();
      unsubscribeCopyActions();
      unsubscribeRowHints?.();
      copyGroup.destroy();
      resultReveal.destroy();
      resultGroup.remove();
      element.remove();
      controls.remove();
    },
  });
}
