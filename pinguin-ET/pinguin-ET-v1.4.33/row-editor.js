// Adapt Etalon Row::formAdd / Row::formEdit to the Work Workspace Dialog.
// The native form stays in its table cell so Etalon can update its row after saving.
(() => {
  'use strict';

  const root = document.documentElement;
  globalThis.PGETRowEditor = Object.freeze({
    owns(node) {
      const element = node instanceof Element ? node : node?.parentElement;
      return Boolean(element?.closest('.pget-row-editor'));
    },
  });
  globalThis.PGETNavItem.mountLayout();
  const formSelector = 'td.inner > :is(form.groups, .groups[data-type="form"])';
  const closeSelector = '[data-action="row-edit-close"], [data-action="row-add-close"], [data-action="row-copy-close"], [data-action="row-close"]';
  const openerSelector = '[data-action="row-edit"], [data-action="row-add"], [data-action="row-copy"], #pget-create-fab';
  const nestedOverlay = '.tingle-modal--visible, .modal.is-open[id^="modal-"][aria-hidden="false"]';
  const overlaySelector = '.pg-toast__host, .vnotify-container, ' + nestedOverlay;
  const photoLayer = globalThis.PGETPhotoLayer.create(document);
  // Native MicroModal image tools and Tingle pickers belong above the editor.
  const overlayHomes = new WeakMap();
  // Material Symbols Rounded, from Work's shared icon catalog (Apache-2.0).
  const paths = {
    "panel-left": "M200-120q-33 0-56.5-23.5T120-200v-560q0-33 23.5-56.5T200-840h560q33 0 56.5 23.5T840-760v560q0 33-23.5 56.5T760-120H200Zm440-80h120v-560H640v560Zm-80 0v-560H200v560h360Zm80 0h120-120Z",
    "refresh": "M480-120q-150 0-255-105T120-480q0-150 105-255t255-105q93 0 177.5 45T792-672v-128h80v280H592v-80h160q-37-72-109-116t-163-44q-117 0-198.5 81.5T200-480q0 117 81.5 198.5T480-200q95 0 173.5-54T760-392h84q-30 120-130.5 196T480-120Z",
    "delete": "M280-120q-33 0-56.5-23.5T200-200v-520h-40v-80h200v-40h240v40h200v80h-40v520q0 33-23.5 56.5T680-120H280Zm400-600H280v520h400v-520ZM360-280h80v-360h-80v360Zm160 0h80v-360h-80v360ZM280-720v520-520Z",
    "save": "M200-120q-33 0-56.5-23.5T120-200v-560q0-33 23.5-56.5T200-840h480l160 160v480q0 33-23.5 56.5T760-120H200Zm0-80h560v-446L646-760H200v560Zm280-40q50 0 85-35t35-85q0-50-35-85t-85-35q-50 0-85 35t-35 85q0 50 35 85t85 35ZM240-560h360v-200H240v200Zm-40 360v-560 560Z",
    "check": "m382-354 339-339q12-12 28-12t28 12q12 12 12 28.5T777-636L410-268q-12 12-28 12t-28-12L182-440q-12-12-11.5-28.5T183-497q12-12 28.5-12t28.5 12l142 143Z",
    "x": "M480-424 284-228q-11 11-28 11t-28-11q-11-11-11-28t11-28l196-196-196-196q-11-11-11-28t11-28q11-11 28-11t28 11l196 196 196-196q11-11 28-11t28 11q11 11 11 28t-11 28L536-480l196 196q11 11 11 28t-11 28q-11 11-28 11t-28-11L480-424Z",
    "layers": "M161-366q-16-12-15.5-31.5T162-429q11-8 24-8t24 8l270 209 270-209q11-8 24-8t24 8q16 12 16.5 31.5T799-366L529-156q-22 17-49 17t-49-17L161-366Zm270 8L201-537q-31-24-31-63t31-63l230-179q22-17 49-17t49 17l230 179q31 24 31 63t-31 63L529-358q-22 17-49 17t-49-17Zm49-64 230-178-230-178-230 178 230 178Zm0-178Z",
    "pencil": "M200-200h57l391-391-57-57-391 391v57Zm-40 80q-17 0-28.5-11.5T120-160v-97q0-16 6-30.5t17-25.5l505-504q12-11 26.5-17t30.5-6q16 0 31 6t26 18l55 56q12 11 17.5 26t5.5 30q0 16-5.5 30.5T817-647L313-143q-11 11-25.5 17t-30.5 6h-97Zm600-584-56-56 56 56Zm-141 85-28-29 57 57-29-28Z",
    "sliders": "M480-120q-17 0-28.5-11.5T440-160v-160q0-17 11.5-28.5T480-360q17 0 28.5 11.5T520-320v40h280q17 0 28.5 11.5T840-240q0 17-11.5 28.5T800-200H520v40q0 17-11.5 28.5T480-120Zm-320-80q-17 0-28.5-11.5T120-240q0-17 11.5-28.5T160-280h160q17 0 28.5 11.5T360-240q0 17-11.5 28.5T320-200H160Zm160-160q-17 0-28.5-11.5T280-400v-40H160q-17 0-28.5-11.5T120-480q0-17 11.5-28.5T160-520h120v-40q0-17 11.5-28.5T320-600q17 0 28.5 11.5T360-560v160q0 17-11.5 28.5T320-360Zm160-80q-17 0-28.5-11.5T440-480q0-17 11.5-28.5T480-520h320q17 0 28.5 11.5T840-480q0 17-11.5 28.5T800-440H480Zm160-160q-17 0-28.5-11.5T600-640v-160q0-17 11.5-28.5T640-840q17 0 28.5 11.5T680-800v40h120q17 0 28.5 11.5T840-720q0 17-11.5 28.5T800-680H680v40q0 17-11.5 28.5T640-600Zm-480-80q-17 0-28.5-11.5T120-720q0-17 11.5-28.5T160-760h320q17 0 28.5 11.5T520-720q0 17-11.5 28.5T480-680H160Z"
  };
  const dismissed = new WeakSet();
  let active = null;
  let opener = null;
  let recordName = '';
  let queued = false;
  let titleId = 0;

  function modeOf(form) {
    const href = form.getAttribute('data-href') || form.getAttribute('action') || '';
    const params = new URLSearchParams(href.split('/p/run/').at(-1));
    if (params.get('a[name]') !== 'rowSave') return null;
    return params.get('a[action]');
  }

  function moveForm(form, target, before = null) {
    if (typeof target.moveBefore === 'function') target.moveBefore(form, before);
    else target.insertBefore(form, before);
  }

  function restoreOverlayHome(node) {
    const home=overlayHomes.get(node);
    const parent=home?.parent?.isConnected?home.parent:document.body;
    const before=home?.next?.parentElement===parent?home.next:null;
    parent.insertBefore(node,before);
    overlayHomes.delete(node);
  }

  function restoreOverlays(editor) {
    for (const node of editor.overlays) {
      if (node.parentElement !== editor.dialog) continue;
      if (editor.parent?.dialog.isConnected) {
        editor.parent.overlays.add(node);
        editor.parent.dialog.append(node);
      } else {
        restoreOverlayHome(node);
      }
    }
    editor.overlays.clear();
  }

  function finish(editor, restoreForm) {
    editor.cleanup?.destroy();
    editor.bilingual?.destroy(restoreForm);
    restoreOverlays(editor);
    photoLayer.sync(editor.parent?.dialog || null);
    editor.nativeTabs?.removeAttribute('data-pget-workspace-tabs');
    for (const node of editor.form.querySelectorAll('[data-pget-workspace-action]')) {
      node.removeAttribute('data-pget-workspace-action');
    }
    if (restoreForm && editor.dialog.isConnected && editor.dialog.contains(editor.form)) {
      moveForm(editor.form, editor.cell, editor.dialog);
    }
    editor.dialog.close();
    editor.dialog.remove();
    if (active === editor) active = editor.parent;
    queueMicrotask(() => {
      if (active !== editor.parent || !editor.opener?.isConnected) return;
      if (!document.activeElement || document.activeElement === document.body) {
        editor.opener.focus({preventScroll: true});
      }
    });
  }

  function requestClose(editor) {
    if (editor.cleanup?.saving) return;
    const nativeClose = editor.form.querySelector(`:scope > .toolbar :is(${closeSelector})`);
    if (nativeClose) {
      if (!nativeClose.disabled) nativeClose.click();
      return;
    }
    // Keep the original form and unsaved values available for custom Etalon toolbars.
    dismissed.add(editor.form);
    finish(editor, true);
  }

  function element(tag, className) {
    const node = document.createElement(tag);
    node.className = className;
    return node;
  }

  function icon(name) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 -960 960 960');
    svg.setAttribute('aria-hidden', 'true');
    const path = document.createElementNS(svg.namespaceURI, 'path');
    path.setAttribute('d', paths[name]);
    svg.append(path);
    return svg;
  }

  function button(label, symbol, action, section = false) {
    const node = element('button', section ?
      'pg-button pg-workspace-layout__nav-item ' + globalThis.PGETNavItem.className :
      'pg-mini-button pget-row-editor__button');
    node.type = 'button';
    node.title = label;
    node.setAttribute('aria-label', label);
    const glyph = icon(symbol);
    glyph.classList.add('pg-icon');
    glyph.setAttribute('width', '20');
    glyph.setAttribute('height', '20');
    glyph.setAttribute('fill', 'currentColor');
    glyph.setAttribute('focusable', 'false');
    node.append(glyph);
    if (action) node.addEventListener('click', action);
    return node;
  }

  function setupSections(editor) {
    const tabs = editor.form.querySelector(':scope > .tabs > .header');
    const candidates = [...(tabs?.children || [])].filter(tab => tab.textContent.trim());
    if (candidates.length) {
      tabs.setAttribute('data-pget-workspace-tabs', '');
      editor.nativeTabs = tabs;
    }
    const items = candidates.length ? candidates : [null];
    editor.sections = items.map((tab, index) => {
      const label = tab?.textContent.trim() || 'Основне';
      const symbol = /налашт|settings/i.test(label) ? 'sliders' : index === 0 ? 'pencil' : 'layers';
      const item = button(label, symbol, () => {
        if (!tab) return;
        tab.click();
        editor.body.scrollTop = 0;
        syncSection(editor);
      }, true);
      const text = element('span', 'pg-workspace-layout__nav-label');
      text.textContent = label;
      item.append(text);
      editor.navItems.append(item);
      return {tab, item, label};
    });
    if (candidates.length && !candidates.some(tab => tab.classList.contains('show'))) candidates[0].click();
    syncSection(editor);
  }

  function syncSection(editor) {
    const current = editor.sections.find(section => section.tab?.classList.contains('show')) || editor.sections[0];
    for (const section of editor.sections) {
      if (section === current) section.item.setAttribute('aria-current', 'true');
      else section.item.removeAttribute('aria-current');
    }
    if (editor.sectionTitle.textContent !== current.label) editor.sectionTitle.textContent = current.label;
  }

  function recordToolbar(form) {
    const bar = form.querySelector(':scope > .toolbar');
    const label = [...(bar?.children || [])].find(node =>
      !node.matches('button, a, input') && !node.querySelector('button, a, input') && /^Row\s+(?:Edit|Add|Copy)\b.*(?:\bID\b|\bTable\b)/i.test(node.textContent.trim()));
    const neighbor = label?.nextElementSibling;
    const name = neighbor && !neighbor.matches('button, a, input') &&
      !neighbor.querySelector('button, a, input, select') && neighbor.textContent.trim() ? neighbor : null;
    return {bar, label, name};
  }

  function setupActions(editor, top, bottom, footer, metadata) {
    const {bar: toolbar} = metadata;
    if (!toolbar) return;
    const native = [...toolbar.querySelectorAll('button, a[data-action], a[href], a[onclick], input[type="submit"]')]
      .filter(control => control.getClientRects().length && getComputedStyle(control).visibility !== 'hidden');
    const actions = [
      ['Оновити', 'refresh', '[data-action="row-reload"], [data-action="row-edit-reload"]', top],
      ['Зберегти', 'save', '[data-action$="-save-all"], [data-action$="-save"], [onclick*="saveAllRow("], [type="submit"]:not([data-action*="-close"], [onclick*="saveAllRowClose("])', bottom],
      ['Зберегти й закрити', 'check', '[data-action$="-save-close-all"], [data-action$="-save-close"], [onclick*="saveAllRowClose("]', bottom],
      ['Видалити', 'delete', '[data-action="row-delete"], [data-action="row-edit-delete"]', footer],
    ];
    const project = (source, label, symbol, target) => {
      source.setAttribute('data-pget-workspace-action', '');
      const proxy = button(label, symbol, () => {
        if (source.isConnected && !source.disabled && source.getAttribute('aria-disabled') !== 'true') source.click();
      });
      if (symbol === 'delete') proxy.dataset.danger = 'true';
      if (symbol === 'save' || symbol === 'check') proxy.setAttribute('data-pget-product-save', '');
      target.append(proxy);
      editor.actions.push({source, proxy});
      return proxy;
    };
    for (const node of [metadata.label, metadata.name]) node?.setAttribute('data-pget-workspace-action', '');
    const nativeClose = toolbar.querySelector(closeSelector);
    nativeClose?.setAttribute('data-pget-workspace-action', '');
    for (const [label, symbol, selector, target] of actions) {
      const source = native.find(control => !control.hasAttribute('data-pget-workspace-action') && control.matches(selector));
      if (!source) continue;
      project(source, label, symbol, target);
    }
    const afterName = metadata.name?.nextElementSibling;
    const contextual = native.find(control => !control.hasAttribute('data-pget-workspace-action') &&
      (control === afterName || afterName?.contains(control)));
    if (contextual) {
      const label = contextual.title || contextual.getAttribute('aria-label') ||
        contextual.dataset.pgTooltip || 'Дії з назвою';
      const proxy = project(contextual, label, 'pencil', top);
      const originalIcon = [contextual, ...contextual.querySelectorAll('i, span')].find(node =>
        [...node.classList].some(name => name === 'la' || name === 'las' || name === 'lab'));
      if (originalIcon) {
        const glyph = element('span', 'pget-row-editor__native-icon');
        glyph.classList.add(...[...originalIcon.classList].filter(name => /^(?:la[bs]?|la-[\w-]+)$/.test(name)));
        glyph.setAttribute('aria-hidden', 'true');
        proxy.replaceChildren(glyph);
      }
    }
    if (native.every(control => control.hasAttribute('data-pget-workspace-action')) &&
        [...toolbar.children].every(node => node.hasAttribute('data-pget-workspace-action') ||
          (node.querySelector('[data-pget-workspace-action]') && !node.textContent.trim()))) {
      toolbar.setAttribute('data-pget-workspace-action', '');
    }
  }

  function open(form, mode) {
    const cell = form.parentElement;
    const dialog = element('dialog', 'pget-row-editor');
    if (globalThis.chrome?.runtime?.getURL) {
      dialog.style.setProperty('--pget-editor-grain', 'url("' + chrome.runtime.getURL('frost-grain.svg') + '")');
    }
    const header = element('div', 'pget-row-editor__header pg-workspace-layout__header');
    const topLeft = element('div', 'pg-workspace-layout__top-left');
    const heading = document.createElement('h2');
    heading.className = 'pg-workspace-layout__title';
    heading.id = 'pget-row-editor-title-' + ++titleId;
    dialog.setAttribute('aria-labelledby', heading.id);
    heading.tabIndex = -1;
    const field = form.querySelector('input[name="name"], input[name="title"], input[name="nameShort"], input[name^="name["], input[data-name="name"]');
    const metadata = recordToolbar(form);
    const name = metadata.name?.textContent.trim() || recordName || field?.value.trim();
    const id = cell.parentElement.dataset.id;
    heading.textContent = mode === 'insert' ? 'Створити запис' :
      name ? 'Редагувати «' + name + '»' : id ? 'Редагувати запис #' + id : 'Редагувати запис';

    const workspace = element('div', 'pg-workspace-layout');
    const toggle = button('Згорнути меню редактора', 'panel-left', () => {
      setCollapsed(workspace.dataset.pgNav === 'expanded');
    });
    function setCollapsed(collapsed) {
      workspace.dataset.pgNav = collapsed ? 'collapsed' : 'expanded';
      const label = collapsed ? 'Розгорнути меню редактора' : 'Згорнути меню редактора';
      toggle.setAttribute('aria-expanded', String(!collapsed));
      toggle.setAttribute('aria-label', label);
    }
    toggle.removeAttribute('title');
    toggle.classList.add('pg-workspace-layout__nav-toggle');
    topLeft.append(toggle);
    header.append(topLeft, heading);

    const nav = element('nav', 'pget-row-editor__nav pg-workspace-layout__nav');
    const navShadow = nav.attachShadow({mode: 'open'});
    globalThis.PGETNavItem.mount(navShadow, true);
    const navItems = element('div', 'pg-workspace-layout__nav-list');
    const errorStyle = document.createElement('style');
    errorStyle.textContent = '[data-pget-banned-tab]{color:#b1343b!important;box-shadow:inset 3px 0 #b1343b!important;}';
    navShadow.append(errorStyle,navItems);
    nav.id = heading.id + '-sections';
    toggle.setAttribute('aria-controls', nav.id);
    nav.setAttribute('aria-label', 'Розділи редактора');
    const body = element('div', 'pget-row-editor__body pg-workspace-layout__canvas');
    const sectionTitle = element('h3', 'pget-row-editor__section-title');
    body.append(sectionTitle);
    const rail = element('div', 'pget-row-editor__rail pg-workspace-layout__rail');
    const top = element('div', 'pg-workspace-layout__top-right');
    const bottom = element('div', 'pg-workspace-layout__bottom-right');
    const footer = element('div', 'pg-workspace-layout__footer');
    const bottomLeft = element('div', 'pg-workspace-layout__bottom-left');
    footer.append(bottomLeft);
    const close = button('Закрити', 'x');
    close.classList.add('pget-row-editor__close');
    top.append(close);
    rail.append(top, bottom);
    workspace.append(header, nav, body, footer, rail);
    setCollapsed(matchMedia('(max-width: 700px)').matches);
    dialog.append(workspace);
    cell.insertBefore(dialog, form);
    moveForm(form, body);
    const editor = {dialog, form, cell, opener, parent: active, overlays: new Set(), navItems, body, sectionTitle, actions: []};
    opener = null;
    recordName = '';
    active = editor;
    setupSections(editor);
    const cleanup = globalThis.PGETTextCleanup?.shouldOpen(form, mode);
    if (!cleanup) editor.bilingual = globalThis.PGETBilingualField.mount(form);
    close.addEventListener('click', () => requestClose(editor));
    dialog.addEventListener('cancel', event => {
      event.preventDefault();
      if (active !== editor || photoLayer.close(dialog) || dialog.querySelector(nestedOverlay)) return;
      requestClose(editor);
    });
    dialog.addEventListener('keydown', event => {
      if (event.key !== 'Escape' || event.defaultPrevented || active !== editor) return;
      if (photoLayer.isOpen(dialog) || dialog.querySelector(nestedOverlay)) {
        // Prevent the browser's default dialog cancel. The native gallery/modal
        // document handler still receives Escape and closes only its own layer.
        event.preventDefault();
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      requestClose(editor);
    });

    dialog.showModal();
    photoLayer.sync(dialog);
    if (cleanup) {
      editor.cleanup = globalThis.PGETTextCleanup.mount(editor, workspace, heading.textContent, () => requestClose(editor), () => button('Закрити', 'x', () => requestClose(editor)));
    } else {
      setupActions(editor, top, bottom, bottomLeft, metadata);
      heading.focus({preventScroll: true});
    }
  }

  function sync() {
    queued = false;
    const enabled = root.hasAttribute('data-pget-shell');
    while (active && (!enabled || !active.dialog.isConnected || !active.dialog.contains(active.form))) {
      finish(active, !enabled);
    }
    if (!enabled) return;

    const scope = active?.dialog || [...document.querySelectorAll('dialog:modal')].at(-1) || document;
    for (const form of scope.querySelectorAll(formSelector)) {
      const mode = modeOf(form);
      if (!['insert', 'update'].includes(mode) || dismissed.has(form) || !form.getClientRects().length) continue;
      open(form, mode);
      break;
    }

    photoLayer.sync(active?.dialog || null);
    if (!active) return;
    syncSection(active);
    for (const {source, proxy} of active.actions) {
      const disabled = !source.isConnected || source.disabled || source.getAttribute('aria-disabled') === 'true';
      if (proxy.disabled !== Boolean(disabled)) proxy.disabled = Boolean(disabled);
    }
    // Keep native pickers and notifications usable in the foremost editor.
    const overlays = new Set([...(active.parent?.overlays || []), ...document.body.children, ...document.querySelectorAll('.modal.is-open[id^="modal-"][aria-hidden="false"]')]);
    for (const node of overlays) {
      if (!node.isConnected || !node.matches(overlaySelector) || node.contains(active.dialog) || active.dialog.contains(node)) continue;
      if (!overlayHomes.has(node)) overlayHomes.set(node,{parent:node.parentElement,next:node.nextElementSibling});
      active.parent?.overlays.delete(node);
      active.overlays.add(node);
      active.dialog.append(node);
    }
    for (const node of active.overlays) {
      if (!node.matches('.tingle-modal, .modal[id^="modal-"]') || node.matches(nestedOverlay)) continue;
      if (node.parentElement === active.dialog) restoreOverlayHome(node);
      active.overlays.delete(node);
    }
  }

  function schedule() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(sync);
  }

  document.addEventListener('click', event => {
    // BaguetteBox captures its previous focus and focuses native gallery controls
    // synchronously on the image click. Portal before that click handler runs.
    if (active && active.dialog.contains(event.target)) photoLayer.sync(active.dialog);
    const trigger = event.composedPath().find(node => node instanceof Element && node.matches(openerSelector));
    if (trigger && (!active || active.dialog.contains(trigger)) && (event.isTrusted || !opener?.isConnected)) {
      opener = trigger;
      recordName = trigger.closest('tr')?.querySelector('[data-pget-name-text]')?.textContent.trim() || '';
    }
  }, true);

  new MutationObserver(changes => {
    if (changes.some(change => change.type === 'childList' || change.target === root ||
      change.target.matches('.tingle-modal, .modal[id^="modal-"], [data-pget-workspace-tabs] > *, [data-pget-workspace-action]'))) schedule();
  }).observe(root, {subtree: true, childList: true, attributes: true, attributeFilter: ['data-pget-shell', 'class', 'disabled', 'aria-disabled', 'aria-hidden']});
  schedule();
})();
