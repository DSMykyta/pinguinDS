// MYKYTA — START: temporary article characteristic order correction
(() => {
  'use strict';
  const selector = '[data-order="4"] .groups[data-type="form"][data-purpose="option-toolbar"]';
  const processed = new WeakSet();

  function fixOrder() {
    for (const group of document.querySelectorAll(selector)) {
      if (processed.has(group)) continue;
      const children = Array.from(group.children);
      const top = children[0];
      const bottom = children.at(-1);
      if (!top?.matches('.line') || !bottom?.matches('.line') || top === bottom) continue;
      if (!children.some(el => el.matches('input[type="hidden"][data-name="table"][value="article"]'))) continue;
      const blocks = children.filter(el => el.matches('.block') && el.querySelector('input[data-name^="pr-"], select[data-name^="pr-"], textarea[data-name^="pr-"]'));
      if (blocks.length < 2 || children.some(el => !el.matches('.line, input[type="hidden"]') && !blocks.includes(el))) continue;
      if (children.filter(el => el.matches('.line')).length !== 2) continue;
      const ids = blocks.map(el => el.querySelector('[data-name^="pr-"]').getAttribute('data-name'));
      if (new Set(ids).size !== ids.length) continue;
      // Etalon creates a fresh group on each load/reload. Move existing nodes only once.
      processed.add(group);
      for (const block of blocks.slice().reverse()) {
        if (typeof group.moveBefore === 'function') group.moveBefore(block, bottom);
        else group.insertBefore(block, bottom);
      }
    }
  }

  let scheduled = false;
  const observer = new MutationObserver(records => {
    if (scheduled) return;
    if (!records.some(record => {
      const target = record.target;
      return (target instanceof Element && (target.matches(selector) || target.closest(selector))) ||
        Array.from(record.addedNodes).some(node => node instanceof Element && (node.matches(selector) || node.querySelector(selector)));
    })) return;
    scheduled = true;
    requestAnimationFrame(() => { scheduled = false; fixOrder(); });
  });
  observer.observe(document.documentElement, { childList: true, subtree: true });
  fixOrder();
})();
// MYKYTA — END
