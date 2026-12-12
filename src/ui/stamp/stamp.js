/*
 * ╔════════════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — STAMP
 * ╠════════════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Перфорована оболонка для довільного вмісту.
 * ║ ЗАЛЕЖНОСТІ: DOM, stamp.css.
 * ║ ПУБЛІЧНИЙ API: getStampClipPath(), createStamp().
 * ║ ПРИНЦИП: Статична форма, без логіки колекції.
 * ╚════════════════════════════════════════════════════════════════════════════════════════════╝
 */

function resolveGeometry({ horizontalPerforations = 12, verticalPerforations = 15, perforationDepth = 2.4 } = {}) {
  if (![horizontalPerforations, verticalPerforations, perforationDepth].every(Number.isFinite)) {
    throw new TypeError('Stamp geometry requires finite numbers');
  }
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  return { horizontalPerforations: clamp(Math.round(horizontalPerforations), 4, 32),
    verticalPerforations: clamp(Math.round(verticalPerforations), 4, 40),
    perforationDepth: clamp(perforationDepth, 0, 10) };
}
export function getStampClipPath(options = {}) {
  const { horizontalPerforations: h, verticalPerforations: v, perforationDepth: depth } = resolveGeometry(options);
  const points = [[0, 0]];
  const sides = [
    [h, (t, n) => [t, n]], [v, (t, n) => [100 - n, t]],
    [h, (t, n) => [100 - t, 100 - n]], [v, (t, n) => [n, 100 - t]],
  ];
  for (const [count, map] of sides) {
    for (let i = 0; i < count; i++) {
      for (const [fraction, inset] of [[.25, 0], [.5, depth], [.75, 0], [1, 0]]) {
        points.push(map((i + fraction) * 100 / count, inset));
      }
    }
  }
  return 'polygon(' + points.map(point => point.map(value => value.toFixed(3) + '%').join(' ')).join(', ') + ')';
}
export function createStamp(options = {}) {
  const geometry = resolveGeometry(options);
  const element = document.createElement('div');
  element.className = 'pg-stamp';
  const surface = document.createElement('article');
  surface.className = 'pg-stamp__surface';
  if (options.label) surface.setAttribute('aria-label', String(options.label));
  surface.style.setProperty('--pg-stamp-clip', getStampClipPath(geometry));
  surface.style.setProperty('--pg-stamp-depth', geometry.perforationDepth + '%');
  const content = document.createElement('div');
  content.className = 'pg-stamp__content';
  surface.append(content);
  element.append(surface);
  return Object.freeze({ element, surface, content, destroy() { element.remove(); } });
}
