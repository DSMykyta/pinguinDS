/**
 * ╔══════════════════════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — BUTTON COMPONENT                                                                      ║
 * ╠══════════════════════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Єдиний IconButton та шарми Loading і Hold to Confirm.                                   ║
 * ║ ЗАЛЕЖНОСТІ: src/ui/icon/icon.js; aria-label і data-pg-tooltip.                                       ║
 * ║ ПУБЛІЧНИЙ API: createIconButton(), setButtonColor(), setButtonLoading(), withButtonLoading(), mountButtonHoldConfirm().        ║
 * ║ ПРИНЦИП: Не створює нових button skin; Шарми не змінюють фокус, геометрію чи skin.          ║
 * ╚══════════════════════════════════════════════════════════════════════════════════════════════════════╝
 */

import { createIcon } from '../icon/icon.js';

/*
 * Loading is a transient state of the existing Button / IconButton.
 * Keep the native element focusable (aria-disabled, not disabled) while
 * preventing repeat clicks in capture phase, including keyboard activation.
 */
const loadingState = new WeakMap();
function preventBusyClick(event) {
  event.preventDefault();
  event.stopImmediatePropagation();
}

export function setButtonLoading(button, loading) {
  if (!(button instanceof HTMLButtonElement) ||
      !button.matches('.pg-button, .pg-icon-button')) {
    throw new TypeError('Loading requires an existing Pinguin button');
  }

  if (loading) {
    if (loadingState.has(button)) return button;
    // Snapshot the normal foreground before hiding the label for the centered
    // morphing shape. The computed color already respects tone, hover and theme.
    const ink = button.ownerDocument.defaultView.getComputedStyle(button).color;
    const inlineInk = button.style.getPropertyValue('--pg-button-loading-ink');
    const inlineInkPriority = button.style.getPropertyPriority('--pg-button-loading-ink');
    const accessibleLabel = button.getAttribute('aria-label');
    const fallbackName = button.textContent?.trim();
    loadingState.set(button, {
      busy: button.getAttribute('aria-busy'),
      disabled: button.getAttribute('aria-disabled'),
      label: accessibleLabel,
      inlineInk,
      inlineInkPriority,
    });
    if (!accessibleLabel && fallbackName) button.setAttribute('aria-label', fallbackName);
    button.style.setProperty('--pg-button-loading-ink', ink);
    button.dataset.pgLoading = 'true';
    button.setAttribute('aria-busy', 'true');
    button.setAttribute('aria-disabled', 'true');
    button.addEventListener('click', preventBusyClick, true);
    return button;
  }

  const previous = loadingState.get(button);
  if (!previous) return button;
  button.removeEventListener('click', preventBusyClick, true);
  delete button.dataset.pgLoading;
  if (previous.busy == null) button.removeAttribute('aria-busy');
  else button.setAttribute('aria-busy', previous.busy);
  if (previous.disabled == null) button.removeAttribute('aria-disabled');
  else button.setAttribute('aria-disabled', previous.disabled);
  if (previous.label == null) button.removeAttribute('aria-label');
  else button.setAttribute('aria-label', previous.label);
  if (previous.inlineInk) {
    button.style.setProperty('--pg-button-loading-ink', previous.inlineInk, previous.inlineInkPriority);
  } else {
    button.style.removeProperty('--pg-button-loading-ink');
  }
  loadingState.delete(button);
  return button;
}

/** Mark a pending action busy and always restore its original state. */
export async function withButtonLoading(button, task) {
  if (typeof task !== 'function') throw new TypeError('Loading task must be a function');
  if (loadingState.has(button)) throw new Error('Button already loading');
  setButtonLoading(button, true);
  try {
    return await task();
  } finally {
    setButtonLoading(button, false);
  }
}

const TONES = new Set(['main', 'secondary', 'tertiary', 'danger', 'warning', 'success', 'info']);
const APPEARANCES = new Set(['soft', 'solid', 'outline', 'ghost']);

/**
 * Color-only decorator for existing buttons. Does not change geometry,
 * listeners or component ownership. Omitting tone clears a previous override.
 */
export function setButtonColor(button, { tone, appearance, foreground } = {}) {
  if (!button?.dataset) throw new TypeError('A button element is required');
  if (foreground != null && (foreground !== 'white' || tone == null || appearance !== 'solid')) {
    throw new TypeError('White foreground requires a solid semantic button');
  }
  if (tone == null) {
    if (appearance != null) throw new TypeError('Button appearance requires tone');
    delete button.dataset.pgTone;
    delete button.dataset.pgAppearance;
    delete button.dataset.pgForeground;
    return button;
  }
  if (!TONES.has(tone)) throw new TypeError('Unknown button tone');
  if (appearance != null && !APPEARANCES.has(appearance)) {
    throw new TypeError('Unknown button appearance');
  }
  button.dataset.pgTone = tone;
  button.dataset.pgAppearance = appearance ?? 'soft';
  if (foreground === 'white') button.dataset.pgForeground = foreground;
  else delete button.dataset.pgForeground;
  return button;
}

/**
 * Creates a reusable accessible icon button.
 * The callback is attached once and belongs to the component's owner.
 * Visual hints are opt-in; accessible names are always retained.
 */
export function createIconButton({ label, icon, action, onClick, variant = 'default', tone, appearance, tooltip = false } = {}) {
  if (!['default', 'mini', 'corner', 'micro'].includes(variant)) throw new TypeError('Unknown IconButton variant');
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'pg-icon-button';
  if (variant === 'mini') button.classList.add('pg-mini-button');
  if (variant === 'corner') button.classList.add('pg-icon-button--corner');
  if (variant === 'micro') button.classList.add('pg-icon-button--micro');
  button.setAttribute('aria-label', label);
  if (tooltip) {
    button.dataset.pgTooltip = label;
    button.setAttribute('data-pg-tooltip-always', '');
  }
  if (action) button.dataset.pgAction = action;
  if (tone != null || appearance != null) {
    setButtonColor(button, { tone, appearance: appearance ?? 'ghost' });
  }
  button.append(createIcon(icon));
  if (typeof onClick === 'function') button.addEventListener('click', onClick);
  return button;
}

/** Shared text-and-direction button. The caller remains the owner of sorting. */
export function createSortButton({ label, onSort, align = 'start' } = {}) {
  if (typeof label !== 'string' || !label.trim()) throw new TypeError('Sort button needs a label');
  if (!['start', 'end'].includes(align)) throw new TypeError('Invalid sort button alignment');
  const element = document.createElement('button');
  element.type = 'button';
  element.className = 'pg-button pg-button--sort';
  element.dataset.pgAlign = align;
  const text = document.createElement('span');
  text.className = 'pg-button__sort-label';
  text.textContent = label;
  const marker = document.createElement('span');
  marker.className = 'pg-button__sort-mark';
  marker.setAttribute('aria-hidden', 'true');
  element.append(text, marker);
  let direction;
  function setDirection(next = null) {
    if (![null, 'asc', 'desc'].includes(next)) throw new TypeError('Invalid sort direction');
    if (direction === next) return;
    direction = next;
    element.dataset.pgSortDirection = next ?? 'none';
    element.setAttribute('aria-label', 'Сортувати ' + label + ' ' +
      (next === 'asc' ? 'за спаданням' : 'за зростанням'));
    marker.replaceChildren(createIcon(next === 'asc' ? 'arrow-up' : next === 'desc' ? 'arrow-down' : 'swap-vert'));
  }
  element.addEventListener('click', () => onSort?.(direction === 'asc' ? 'desc' : 'asc'));
  setDirection(null);
  return Object.freeze({ element, labelElement: text, marker, setDirection });
}


const holdConfirmState = new WeakMap();

/** Decorate an existing action button; the caller owns the confirmed operation. */
export function mountButtonHoldConfirm(button, {
  duration = 1600, resetAfter = 1800, onConfirm, confirmAlternative,
} = {}) {
  if (!(button instanceof HTMLButtonElement) || button.type !== 'button' ||
      !button.matches('.pg-button, .pg-icon-button') ||
      button.hasAttribute('aria-pressed') || button.getAttribute('role') === 'tab') {
    throw new TypeError('Hold confirmation requires an existing action button');
  }
  if (holdConfirmState.has(button)) throw new Error('Hold confirmation already mounted');
  if (!Number.isFinite(duration) || duration <= 0 ||
      !Number.isFinite(resetAfter) || resetAfter < 0 ||
      typeof onConfirm !== 'function' || typeof confirmAlternative !== 'function') {
    throw new TypeError('Invalid hold confirmation options');
  }

  const doc = button.ownerDocument;
  const win = doc.defaultView;
  const listeners = new AbortController();
  const options = { signal: listeners.signal };
  const description = button.getAttribute('aria-description');
  const progressName = '--pg-button-hold-progress';
  const oldProgress = button.style.getPropertyValue(progressName);
  const oldPriority = button.style.getPropertyPriority(progressName);
  let phase = 'idle';
  let pointer = null;
  let started = 0;
  let frame = 0;
  let resetTimer = 0;
  let destroyed = false;
  let generation = 0;

  const blocked = () => destroyed || !button.isConnected || button.disabled ||
    button.getAttribute('aria-disabled') === 'true' || button.dataset.pgLoading === 'true';
  function setPhase(next, progress = 0) {
    phase = next;
    button.dataset.pgHoldConfirm = next;
    button.style.setProperty(progressName, (progress * 100) + '%');
  }
  function stopFrame() {
    if (frame) win.cancelAnimationFrame(frame);
    frame = 0;
  }
  function cancel() {
    if (destroyed) return;
    generation++;
    stopFrame();
    if (resetTimer) win.clearTimeout(resetTimer);
    resetTimer = 0;
    pointer = null;
    setPhase('idle');
  }
  function inside(event) {
    const rect = button.getBoundingClientRect();
    return event.clientX >= rect.left && event.clientX <= rect.right &&
      event.clientY >= rect.top && event.clientY <= rect.bottom;
  }
  function tick(now) {
    frame = 0;
    if (blocked() || pointer === null) { cancel(); return; }
    const progress = Math.min(1, Math.max(0, (now - started) / duration));
    setPhase(progress === 1 ? 'ready' : 'holding', progress);
    if (progress < 1) frame = win.requestAnimationFrame(tick);
  }
  function confirm(input) {
    if (blocked()) { cancel(); return; }
    stopFrame();
    pointer = null;
    setPhase('confirmed', 1);
    resetTimer = win.setTimeout(cancel, resetAfter);
    onConfirm(input);
  }
  function handleDown(event) {
    if (!event.isPrimary || event.button !== 0 || phase !== 'idle' || blocked()) return;
    pointer = event.pointerId;
    started = win.performance.now();
    setPhase('holding');
    frame = win.requestAnimationFrame(tick);
  }
  function handleMove(event) {
    if (event.pointerId === pointer && !inside(event)) cancel();
  }
  function handleEnd(event) {
    if (event.pointerId !== pointer) return;
    if (event.type === 'pointerup' && inside(event) &&
        win.performance.now() - started >= duration && !blocked()) {
      confirm('pointer');
    } else cancel();
  }
  function handleClick(event) {
    event.preventDefault();
    event.stopImmediatePropagation();
    if (event.detail !== 0 || phase !== 'idle' || blocked()) return;
    // Native keyboard and assistive activation must not require timed input.
    const ticket = ++generation;
    setPhase('alternative');
    void Promise.resolve().then(() => confirmAlternative()).then(approved => {
      if (destroyed || ticket !== generation) return;
      if (approved === true && !blocked()) confirm('alternative');
      else cancel();
    }, () => { if (!destroyed && ticket === generation) cancel(); });
  }
  function cancelGesture() {
    if (pointer !== null) cancel();
  }
  function handleEscape(event) {
    if (event.key === 'Escape' && pointer !== null) cancel();
  }
  function handleVisibility() {
    if (doc.hidden) cancel();
  }
  const observer = new MutationObserver(() => { if (blocked()) cancel(); });
  observer.observe(button, { attributes: true, attributeFilter: ['disabled', 'aria-disabled', 'data-pg-loading'] });
  button.addEventListener('pointerdown', handleDown, options);
  button.addEventListener('pointermove', handleMove, options);
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture', 'pointerleave']) {
    button.addEventListener(type, handleEnd, options);
  }
  button.addEventListener('click', handleClick, { ...options, capture: true });
  button.addEventListener('blur', cancelGesture, options);
  button.addEventListener('contextmenu', event => {
    // Touch long-press must not open a browser callout or cancel a valid hold.
    if (pointer !== null) event.preventDefault();
  }, options);
  win.addEventListener('blur', cancelGesture, options);
  doc.addEventListener('keydown', handleEscape, options);
  doc.addEventListener('visibilitychange', handleVisibility, options);
  button.setAttribute('aria-description', [description,
    'Утримуйте та відпустіть після заповнення. Клавіатура: звичайне підтвердження.'].filter(Boolean).join(' '));
  setPhase('idle');
  const controller = Object.freeze({
    cancel,
    destroy() {
      if (destroyed) return;
      cancel();
      destroyed = true;
      listeners.abort();
      observer.disconnect();
      delete button.dataset.pgHoldConfirm;
      if (oldProgress) button.style.setProperty(progressName, oldProgress, oldPriority);
      else button.style.removeProperty(progressName);
      if (description == null) button.removeAttribute('aria-description');
      else button.setAttribute('aria-description', description);
      holdConfirmState.delete(button);
    },
  });
  holdConfirmState.set(button, controller);
  return controller;
}


/** Optional physical press feedback. Native activation remains owned by the button. */
export function mountButtonSpringPress(button) {
  if (!(button instanceof HTMLButtonElement) || !button.matches('.pg-button, .pg-icon-button')) {
    throw new TypeError('SpringPress requires an existing button');
  }
  if (button.hasAttribute('data-pg-spring-press')) throw new Error('SpringPress already mounted');
  const doc = button.ownerDocument;
  const win = doc.defaultView;
  const motion = win.matchMedia('(prefers-reduced-motion: reduce)');
  const events = new AbortController();
  const options = { signal: events.signal };
  const names = ['--pg-spring-x', '--pg-spring-y', '--pg-spring-scale', '--pg-spring-light-x', '--pg-spring-light-y', '--pg-spring-light'];
  const values = [0, 0, 1, 0, 0, 0];
  const target = [0, 0, 1, 0, 0, 0];
  const velocity = values.map(() => 0);
  let pointer = null, rect = null, frame = 0, last = 0;
  const blocked = () => button.disabled || button.getAttribute('aria-disabled') === 'true' || button.dataset.pgLoading === 'true';
  button.dataset.pgSpringPress = '';
  function paint() {
    values.forEach((value, i) => button.style.setProperty(names[i], String(value) + ([0, 1, 3, 4].includes(i) ? 'px' : '')));
  }
  function tick(now) {
    frame = 0;
    const dt = Math.min(0.032, (now - last) / 1000);
    last = now;
    let moving = false;
    for (let i = 0; i < values.length; i++) {
      velocity[i] += ((target[i] - values[i]) * 380 - velocity[i] * 30) * dt;
      values[i] += velocity[i] * dt;
      if (Math.abs(target[i] - values[i]) > 0.001 || Math.abs(velocity[i]) > 0.001) moving = true;
      else { values[i] = target[i]; velocity[i] = 0; }
    }
    paint();
    if (moving) frame = win.requestAnimationFrame(tick);
  }
  function animate() {
    if (motion.matches) {
      if (frame) win.cancelAnimationFrame(frame);
      frame = 0;
      values.splice(0, values.length, 0, 0, 1, 0, 0, 0);
      velocity.fill(0);
      paint();
      return;
    }
    if (!frame) { last = win.performance.now(); frame = win.requestAnimationFrame(tick); }
  }
  function release() {
    pointer = null;
    target[0] = target[1] = target[5] = 0;
    target[2] = 1;
    animate();
  }
  function move(event) {
    if (event.pointerId !== pointer || !rect) return;
    const x = event.clientX - rect.left, y = event.clientY - rect.top;
    target[0] = 8 * Math.tanh((x - rect.width / 2) / 90);
    target[1] = 8 * Math.tanh((y - rect.height / 2) / 90);
    target[3] = x; target[4] = y;
    animate();
  }
  button.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0 || blocked() || motion.matches) return;
    rect = button.getBoundingClientRect();
    pointer = event.pointerId;
    target[2] = 1.08; target[5] = 1;
    move(event);
  }, options);
  win.addEventListener('pointermove', move, options);
  for (const type of ['pointerup', 'pointercancel']) {
    win.addEventListener(type, event => { if (event.pointerId === pointer) release(); }, options);
  }
  button.addEventListener('keydown', event => {
    if (!blocked() && !motion.matches && [' ', 'Enter'].includes(event.key)) {
      target[2] = 1.08; animate();
    }
  }, options);
  button.addEventListener('keyup', release, options);
  button.addEventListener('blur', release, options);
  win.addEventListener('blur', release, options);
  doc.addEventListener('visibilitychange', () => { if (doc.hidden) release(); }, options);
  motion.addEventListener('change', release, options);
  const observer = new MutationObserver(() => { if (blocked()) release(); });
  observer.observe(button, { attributes: true, attributeFilter: ['disabled', 'aria-disabled', 'data-pg-loading'] });
  return () => {
    events.abort(); observer.disconnect();
    if (frame) win.cancelAnimationFrame(frame);
    delete button.dataset.pgSpringPress;
    names.forEach(name => button.style.removeProperty(name));
  };
}
