// Compose Work's Field, Mini Button and Badge around Etalon's original controls.
(() => {
  'use strict';
  const {createFieldFrame, createIconButton, createBadge, mountStyles} = globalThis.PGETWorkFields;
  const translateSelector = '.line > button[onclick*="translateField("]';
  const locales = {
    uk: {label: 'укр', badge: 'UA'},
    ru: {label: 'рус', badge: 'RU'},
  };
  let sequence = 0;
  let stylesMounted = false;

  function language(button) {
    const to = button.textContent.split('→').at(-1).trim().toLowerCase();
    if (/^(?:укр|uk|ua)\.?$/u.test(to)) return 'uk';
    if (/^(?:рус|рос|ru)\.?$/u.test(to)) return 'ru';
    return null;
  }

  function mount(form) {
    const pairs = new Map();
    const events = new AbortController();

    function apply(block) {
      if (pairs.has(block) || block.closest('form.groups, .groups[data-type="form"]') !== form) return;
      const label = block.querySelector(':scope > .header')?.textContent.trim();
      if (!label) return;
      const rows = [...block.querySelectorAll(':scope > ' + translateSelector)].map(button => ({
        button, row: button.parentElement, language: language(button),
        input: button.parentElement.querySelector(':scope > input[data-l]'),
      }));
      if (rows.length !== 2 || !rows.every(row => row.language && row.input?.type === 'text') ||
          rows[0].language === rows[1].language || rows[0].input.dataset.l === rows[1].input.dataset.l) return;

      if (!stylesMounted) {
        mountStyles();
        stylesMounted = true;
      }

      const group = document.createElement('div');
      group.className = 'pg-compound-field pg-compound-field--bilingual';
      group.setAttribute('role', 'group');
      group.setAttribute('aria-label', label);
      const controls = document.createElement('div');
      controls.className = 'pg-compound-field__controls';
      group.append(controls);

      // Native slug rows can sit between the translated inputs. Keep their order.
      const adjacent = rows[0].row.nextElementSibling === rows[1].row;
      if (adjacent) {
        block.insertBefore(group, rows[0].row);
        controls.append(...rows.map(row => row.row));
      }
      for (const row of rows) {
        const {input, button} = row;
        const from = row.language === 'uk' ? 'ru' : 'uk';
        const peer = rows.find(other => other.language === from);
        row.peer = peer.input;
        row.id = input.getAttribute('id');
        row.lang = input.getAttribute('lang');
        row.inputClass = input.classList.contains('pg-field__control');
        const proxy = createIconButton({
          label: 'Перекласти ' + locales[from].label + ' → ' + locales[row.language].label,
          icon: 'translate', variant: 'mini', tooltip: true,
          onClick() {
            if (!proxy.disabled && button.isConnected) button.click();
          },
        });
        proxy.setAttribute('data-pget-work-field-action', '');
        row.proxy = proxy;
        const {element: badge} = createBadge({
          variant: 'text', value: locales[row.language].badge, decorative: true,
        });
        const frame = createFieldFrame({
          label: label + ' (' + locales[row.language].label + ')', control: input,
          controlId: row.id || 'pget-bilingual-input-' + ++sequence, labelPresentation: 'sr-only',
          leading: proxy, trailing: badge,
        });
        row.frame = frame;
        input.lang = row.language;
        input.setAttribute('data-pget-adopted-input', '');
        button.setAttribute('data-pget-workspace-action', '');
        if (adjacent) row.row.append(frame.field);
        else {
          row.wrapper = group.cloneNode(true);
          row.wrapper.firstElementChild.append(frame.field);
          row.row.append(row.wrapper);
        }
      }
      const status = document.createElement('p');
      status.className = 'pg-field-support pg-compound-field__status';
      status.setAttribute('role', 'status');
      (adjacent ? group : rows.at(-1).wrapper).append(status);
      const pair = {group, adjacent, rows, status};
      pairs.set(block, pair);
      syncPair(pair);
    }

    function syncPair({rows, status}) {
      const busy = rows.some(row => row.button.classList.contains('work'));
      const message = busy ? 'Переклад…' : '';
      if (status.textContent !== message) status.textContent = message;
      for (const row of rows) {
        const {frame, input, button, peer, proxy} = row;
        const disabled = input.disabled;
        const invalid = input.matches('[aria-invalid="true"], .error, .invalid') ||
          Boolean(input.closest('.block.error'));
        const inactive = disabled || input.readOnly || button.disabled || busy || !peer.value.trim();
        if (proxy.disabled !== inactive) proxy.disabled = inactive;
        if (frame.field.dataset.pgDisabled !== String(disabled)) frame.setDisabled(disabled);
        if (frame.field.dataset.pgState !== (invalid ? 'error' : 'ready')) frame.setError(invalid);
        if (frame.field.dataset.pgReadonly !== String(input.readOnly)) frame.setReadOnly(input.readOnly);
      }
    }

    function scan() {
      for (const button of form.querySelectorAll(translateSelector)) {
        const block = button.closest('.block');
        if (block) apply(block);
      }
    }

    scan();
    form.addEventListener('input', event => {
      const pair = pairs.get(event.target.closest?.('.block'));
      if (pair) syncPair(pair);
    }, {signal: events.signal});
    const observer = new MutationObserver(records => {
      let needsScan = false;
      const changed = new Set();
      for (const record of records) {
        if (record.type === 'childList') {
          needsScan ||= [...record.addedNodes].some(node => node instanceof Element &&
            (node.matches(translateSelector) || node.querySelector(translateSelector)));
        } else {
          const pair = pairs.get(record.target.closest('.block'));
          if (pair) changed.add(pair);
        }
      }
      for (const pair of changed) syncPair(pair);
      if (needsScan) scan();
    });
    observer.observe(form, {subtree: true, childList: true, attributes: true,
      attributeFilter: ['class', 'disabled', 'readonly', 'aria-invalid']});

    return {
      destroy(restore) {
        observer.disconnect();
        events.abort();
        if (restore) {
          for (const {group, adjacent, rows} of pairs.values()) {
            for (const {row, frame, input, button, id, lang, inputClass, wrapper} of rows) {
              row.append(input);
              frame.field.remove();
              wrapper?.remove();
              if (!inputClass) input.classList.remove('pg-field__control');
              if (id === null) input.removeAttribute('id');
              else input.setAttribute('id', id);
              if (lang === null) input.removeAttribute('lang');
              else input.setAttribute('lang', lang);
              input.removeAttribute('data-pget-adopted-input');
              button.removeAttribute('data-pget-workspace-action');
              if (adjacent && group.parentElement) group.before(row);
            }
            group.remove();
          }
        }
        pairs.clear();
      },
    };
  }

  globalThis.PGETBilingualField = Object.freeze({mount});
})();
