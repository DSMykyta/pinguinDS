/*
 * ╔════════════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — SCROLL FADE
 * ╠════════════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Динамічні краї на існуючих scrollports.
 * ║ ЗАЛЕЖНОСТІ: DOM, ResizeObserver, MutationObserver, scroll-fade.css.
 * ║ ПУБЛІЧНИЙ API: getScrollFadeHeights(), mountScrollFade().
 * ║ ПРИНЦИП: Один власник fade; native scroll і DOM вмісту незмінні.
 * ╚════════════════════════════════════════════════════════════════════════════════════════════╝
 */

const mounted = new WeakSet();
const clamp = (value, limit) => Math.min(limit, Math.max(0, value));

export function getScrollFadeHeights({ scrollTop, scrollHeight, clientHeight }, maxFadeHeight = 76) {
  const range = Math.max(0, scrollHeight - clientHeight);
  const limit = Math.min(maxFadeHeight, clientHeight / 2);
  const position = clamp(scrollTop, range);
  return range > 1 && limit > 0
    ? { top: position <= 1 ? 0 : clamp(position, limit),
        bottom: range - position <= 1 ? 0 : clamp(range - position, limit) }
    : { top: 0, bottom: 0 };
}

export function mountScrollFade(frame, { scrollers, maxFadeHeight = 76, topAnchor, bottomAnchor, edges = 'both' } = {}) {
  const self = scrollers?.length === 1 && scrollers[0] === frame && !topAnchor && !bottomAnchor;
  if (!frame || !Array.isArray(scrollers) || !scrollers.length ||
      scrollers.some(node => !node || (!self && node === frame) || !frame.contains(node)) ||
      [topAnchor, bottomAnchor].some(node => node && !frame.contains(node)) ||
      !Number.isFinite(maxFadeHeight) || maxFadeHeight < 0 || !['both', 'bottom'].includes(edges)) {
    throw new TypeError('Invalid ScrollFade configuration');
  }
  if (mounted.has(frame)) throw new Error('ScrollFade already mounted');
  const view = frame.ownerDocument.defaultView;
  const abort = new AbortController();
  const keys = ['--pg-scroll-fade-top', '--pg-scroll-fade-bottom', '--pg-scroll-fade-gutter-left', '--pg-scroll-fade-gutter-right', '--pg-scroll-fade-offset', '--pg-scroll-fade-viewport'];
  const old = keys.map(key => [frame.style.getPropertyValue(key), frame.style.getPropertyPriority(key)]);
  const attributes = [[frame, 'data-pg-scroll-fade', self ? 'self' : topAnchor || bottomAnchor ? 'anchored' : 'plain'],
    ...(topAnchor ? [[topAnchor, 'data-pg-scroll-fade-anchor', 'top']] : []),
    ...(bottomAnchor ? [[bottomAnchor, 'data-pg-scroll-fade-anchor', 'bottom']] : [])];
  const previous = attributes.map(([node, attr, value]) => {
    const prior = node.getAttribute(attr);
    node.setAttribute(attr, value);
    return prior;
  });
  let pending = null;
  let destroyed = false;
  let geometryDirty = true;
  function invalidate() { geometryDirty = true; refresh(); }
  function update() {
    pending = null;
    if (destroyed) return;
    // A self overlay must never keep a removed list's old scroll extent alive.
    // Collapse both paint boxes before measuring a changed layout.
    if (self && geometryDirty) {
      for (const key of [keys[0], keys[1], keys[4], keys[5]]) frame.style.setProperty(key, '0px');
    }
    geometryDirty = false;
    const active = scrollers.find(node => !node.hidden && node.clientHeight > 0);
    const { top, bottom } = active ? getScrollFadeHeights(active, maxFadeHeight) : { top: 0, bottom: 0 };
    let left = 0, right = 0;
    if (active && !topAnchor && !bottomAnchor) {
      const css = view.getComputedStyle(active);
      const borderLeft = parseFloat(css.borderLeftWidth) || 0;
      const borderRight = parseFloat(css.borderRightWidth) || 0;
      left = Math.max(0, active.clientLeft - borderLeft);
      right = Math.max(0, active.offsetWidth - active.clientWidth - borderLeft - borderRight - left);
    }
    const offset = self && active ? Math.max(0, Math.min(active.scrollTop, active.scrollHeight - active.clientHeight)) : 0;
    const viewport = self && active ? active.clientHeight : 0;
    [edges === 'bottom' ? 0 : top, bottom, left, right, offset, viewport].forEach((value, i) => {
      const next = value + 'px';
      if (frame.style.getPropertyValue(keys[i]) !== next) frame.style.setProperty(keys[i], next);
    });
  }
  function refresh() {
    if (!destroyed && pending === null) pending = view.requestAnimationFrame(update);
  }
  const resize = new view.ResizeObserver(invalidate);
  function observeContent() {
    resize.disconnect();
    resize.observe(frame);
    for (const node of scrollers) {
      resize.observe(node);
      for (const child of node.children) resize.observe(child);
    }
  }
  const mutation = new view.MutationObserver(records => {
    const relevant = records.filter(record => !(record.target === frame && record.attributeName === 'style'));
    if (!relevant.length) return;
    if (relevant.some(record => record.type === 'childList' && scrollers.includes(record.target))) observeContent();
    invalidate();
  });
  for (const node of scrollers) {
    node.addEventListener('scroll', refresh, { passive: true, signal: abort.signal });
    node.addEventListener('input', invalidate, { signal: abort.signal });
    node.addEventListener('load', invalidate, { capture: true, signal: abort.signal });
    mutation.observe(node, { childList: true, subtree: true, characterData: true,
      attributes: true, attributeFilter: ['hidden', 'class', 'style'] });
  }
  observeContent();
  view.addEventListener('resize', invalidate, { signal: abort.signal });
  mounted.add(frame);
  update();
  return Object.freeze({
    refresh,
    destroy() {
      if (destroyed) return;
      destroyed = true;
      if (pending !== null) view.cancelAnimationFrame(pending);
      abort.abort();
      resize.disconnect();
      mutation.disconnect();
      attributes.forEach(([node, attr], i) => {
        if (previous[i] === null) node.removeAttribute(attr);
        else node.setAttribute(attr, previous[i]);
      });
      keys.forEach((key, i) => {
        if (old[i][0]) frame.style.setProperty(key, ...old[i]);
        else frame.style.removeProperty(key);
      });
      mounted.delete(frame);
    },
  });
}
