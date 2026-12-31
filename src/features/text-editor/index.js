/**
 * ╔════════════════════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — TEXT EDITOR                                                                         ║
 * ╠════════════════════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Текстовий редактор і перевірка описів дієтичних добавок.                                ║
 * ║ ЗАЛЕЖНОСТІ: Rich Text Editor, Tabs, Claim Rules і спільне джерело Google Sheets.                    ║
 * ║ ПУБЛІЧНИЙ API: mount(host, context).                                                                 ║
 * ║ ПРИНЦИП: Один документ і редактор, підказки не змінюють вміст або HTML.                             ║
 * ╚════════════════════════════════════════════════════════════════════════════════════════════════════╝
 */

import { scanSafetyWithClaims, getSafetyIssue } from '../../core/product-safety.js';
import { loadClaimRules } from '../../core/claim-rules-source.js';
import { showConfirmDialog, showDialog } from '../../ui/dialog/dialog.js';
import { EDITOR_COPY_SHORTCUTS } from '../../ui/rich-text-editor/copy.js';
import { createRichTextEditor } from '../../ui/rich-text-editor/rich-text-editor.js';
import { mountClaimDiagnostics } from '../../ui/rich-text-editor/claim-diagnostics.js';
import { createIconButton, setButtonLoading } from '../../ui/button/button.js';
import { configureToolbar } from '../../ui/toolbar/toolbar.js';
import { createTabs } from '../../ui/tabs/tabs.js';
import { showToast } from '../../ui/toast/toast.js';
import { TABS } from './manifest.js';
import './text-editor.css';

const DRAFT_KEY = 'pg:v1:text-editor:draft';

function readDraft(storage) {
  try {
    const value = JSON.parse(storage().getItem(DRAFT_KEY) || 'null');
    return typeof value?.content === 'string' && ['html', 'markdown'].includes(value.format)
      ? value : { content: '', format: 'html' };
  } catch {
    return { content: '', format: 'html' };
  }
}

function ensureStatus(message, state) {
  message.dataset.pgRuleState = state;
  message.textContent = {
    loading: 'Завантажую правила для описів дієтичних добавок…',
    ready: '',
    unavailable: 'Правила Google Sheets недоступні. Локальні заборони P0 діють; загальні твердження не перевірено.',
  }[state];
  message.hidden = state === 'ready';
}

export function mount(host, { localNavigation, registerLocalTabs, setSearchContext, setHeaderActions, setAsideContext, signal }) {
  const page = document.createElement('section');
  page.className = 'pg-text-editor';
  const asideControls = document.createElement('div');
  asideControls.className = 'pg-text-editor__aside';
  const status = document.createElement('p');
  status.className = 'pg-text-editor__status';
  status.setAttribute('role', 'status');
  const headerActions = document.createElement('div');
  configureToolbar(headerActions, { variant: 'plain', density: 'compact' });
  const refresh = createIconButton({
    label: 'Оновити правила', icon: 'magic-wand', action: 'refresh-claim-rules',
    variant: 'mini', tooltip: true,
    onClick: () => void refreshRules(true),
  });
  const reset = createIconButton({
    label: 'Очистити текст', icon: 'refresh', action: 'reset-text-editor',
    variant: 'mini', tooltip: true, onClick: resetEditor,
  });
  reset.setAttribute('aria-haspopup', 'dialog');
  const info = createIconButton({
    label: 'Інформація про копіювання', icon: 'info', action: 'text-editor-copy-help',
    variant: 'mini', tooltip: true,
    onClick: () => {
      const content = host.ownerDocument.createElement('div');
      const shortcuts = host.ownerDocument.createElement('ul');
      for (const { keys, label } of [
        { keys: 'Ctrl+C (⌘C на Mac)', label: 'Копіювати виділення в поточному форматі' },
        ...EDITOR_COPY_SHORTCUTS,
      ]) {
        const row = host.ownerDocument.createElement('li');
        const key = host.ownerDocument.createElement('kbd');
        key.textContent = keys;
        row.append(key, ' — ' + label);
        shortcuts.append(row);
      }
      const menu = host.ownerDocument.createElement('p');
      menu.textContent = 'У меню правої кнопки можна вибрати формат. «Копіювати як…» копіює виділення або весь документ, якщо нічого не виділено.';
      const draft = host.ownerDocument.createElement('p');
      draft.textContent = 'У режимі коду Ctrl+C копіює чернетку як є. Для очищеного HTML поверніться до візуального редактора й скопіюйте звідти.';
      content.append(shortcuts, menu, draft);
      void showDialog({ title: 'Як копіювати текст', content });
    },
  });
  info.setAttribute('aria-haspopup', 'dialog');
  headerActions.append(reset, refresh, info);
  const results = document.createElement('div');
  results.hidden = true;
  asideControls.append(status, results);

  let diagnostics = null;
  let resetting = false;
  let disposed = false;
  let revision = 0;
  let dirty = false;
  let saveTimer;
  let scanTimer;
  const view = host.ownerDocument.defaultView;
  const storage = () => view.sessionStorage;
  const editor = createRichTextEditor({
    ...readDraft(storage),
    label: 'Опис товару',
    layout: 'contained',
    onNotify: (message, type) => showToast(message, { type }),
    getCopyIssue: text => getSafetyIssue(text)?.reason,
    onChange() {
      dirty = true;
      view.clearTimeout(saveTimer);
      saveTimer = view.setTimeout(saveDraft, 350);
      scheduleScan();
    },
    onModeChange: scheduleScan,
  });

  function scheduleScan() {
    view.clearTimeout(scanTimer);
    if (diagnostics) scanTimer = view.setTimeout(() => diagnostics?.refresh(), 125);
  }

  function saveDraft() {
    if (!dirty) return;
    dirty = false;
    try {
      if (!editor.getText().trim()) {
        storage().removeItem(DRAFT_KEY);
      } else {
        const format = editor.getFormat();
        const content = format === 'markdown' ? editor.getSource() : editor.getHTML();
        storage().setItem(DRAFT_KEY, JSON.stringify({ format, content }));
      }
    } catch { /* Editing stays available when session storage is blocked or full. */ }
  }

  async function resetEditor() {
    if (resetting || disposed || signal?.aborted) return;
    resetting = true;
    try {
      const confirmed = await showConfirmDialog({
        title: 'Очистити редактор?',
        message: 'Текст і збережена чернетка будуть очищені.',
        confirmText: 'Очистити', destructive: true,
      });
      if (!confirmed || disposed || signal?.aborted) return;
      editor.clear();
      saveDraft();
      showToast('Редактор очищено.', { type: 'success' });
      editor.focus();
    } finally {
      resetting = false;
    }
  }

  async function refreshRules(force = false) {
    const current = ++revision;
    view.clearTimeout(scanTimer);
    diagnostics?.destroy();
    diagnostics = mountClaimDiagnostics({ editor, results, scan: value => scanSafetyWithClaims(value) });
    results.hidden = false;
    diagnostics.refresh();
    setButtonLoading(refresh, true);
    ensureStatus(status, 'loading');
    try {
      const rules = await loadClaimRules({ force });
      if (disposed || signal?.aborted || current !== revision) return;
      diagnostics?.destroy();
      diagnostics = mountClaimDiagnostics({ editor, results, scan: value => scanSafetyWithClaims(value, rules) });
      results.hidden = false;
      ensureStatus(status, 'ready');
      diagnostics.refresh();
    } catch {
      if (disposed || signal?.aborted || current !== revision) return;
      ensureStatus(status, 'unavailable');
      showToast('Правила Google Sheets недоступні. Локальні P0 працюють.', { type: 'warning' });
    } finally {
      if (!disposed && !signal?.aborted && current === revision) setButtonLoading(refresh, false);
    }
  }

  const events = new AbortController();
  // Keep the copy in this browser tab, including ordinary reloads.
  view.addEventListener('pagehide', saveDraft, { signal: events.signal });
  page.append(editor.element);
  const tabs = createTabs({
    idPrefix: 'pg-text-editor',
    label: 'Текстовий редактор',
    navHost: localNavigation,
    items: TABS.map(tab => ({ ...tab, content: page })),
  });
  host.replaceChildren(tabs.element);
  registerLocalTabs(tabs);
  setSearchContext(false);
  setHeaderActions(headerActions);
  setAsideContext({ title: 'Перевірка тексту', controls: asideControls, links: [] });
  void refreshRules();

  return () => {
    disposed = true;
    revision++;
    events.abort();
    view.clearTimeout(saveTimer);
    view.clearTimeout(scanTimer);
    saveDraft();
    diagnostics?.destroy();
    editor.destroy();
  };
}
