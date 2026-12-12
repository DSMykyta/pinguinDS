/**
 * ╔════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — MENU / NESTED ACTIONS                                               ║
 * ╠════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: One accessible action menu with optional lateral submenus.            ║
 * ║ ЗАЛЕЖНОСТІ: Icon, shared Button skin, positionPopup, dismissOnOutsideScroll.      ║
 * ║ ПУБЛІЧНИЙ API: createMenu({label, items, align, onSelect}) → {element,...}.         ║
 * ║ ПРИНЦИП: One owner/lifecycle; descendants reuse menu roles, popup positioning.   ║
 * ╚════════════════════════════════════════════════════════════════════════════════════╝
 */

import { setButtonColor } from '../button/button.js';
import { mountScrollFade } from '../scroll-fade/scroll-fade.js';
import { createIcon } from '../icon/icon.js';
import { positionPopup } from '../position/position-popup.js';
import { dismissOnOutsideScroll } from '../position/dismiss-on-scroll.js';

let sequence = 0;
const allowed = new Set(['action', 'navigation', 'check', 'radio']);
const HOVER_GRACE = 220;
const TYPEAHEAD_IDLE = 550;

function normalizeEntries(items, stack = new Set()) {
  if (!Array.isArray(items) || !items.length || stack.has(items)) {
    throw new TypeError('Menu needs a non-empty, non-cyclic list of items');
  }
  stack.add(items);
  const entries = items.map((item, index) => {
    if (!item || typeof item.label !== 'string' || !item.label.trim()) {
      throw new TypeError('Menu item needs a label');
    }
    const type = item.type || 'action';
    if (!allowed.has(type)) throw new TypeError('Invalid menu item type');
    if (item.danger && item.tone != null && item.tone !== 'danger') {
      throw new TypeError('Dangerous menu actions must have danger tone');
    }
    const children = item.items === undefined ? null : normalizeEntries(item.items, stack);
    if (children && (type !== 'action' || item.checked || item.danger)) {
      throw new TypeError('Submenu triggers cannot also be checkable or destructive actions');
    }
    return {
      label: item.label, value: String(item.value ?? index), type,
      disabled: Boolean(item.disabled), danger: Boolean(item.danger),
      checked: Boolean(item.checked),
      tone: item.tone ?? (item.danger ? 'danger' : undefined),
      appearance: item.appearance, items: children, icon: item.icon,
    };
  });
  stack.delete(items);
  if (entries.filter(entry => entry.type === 'radio' && entry.checked).length > 1) {
    throw new TypeError('Only one radio item may be checked per menu level');
  }
  return entries;
}

export function createMenu({ label, id, items = [], align = 'start', disabled = false, anchorGroup = false, heading = '', headingAccessory = null, sections = [], sectionDividers = true, preferredWidth = 170, interaction = 'action', onSelect } = {}) {
  if (typeof label !== 'string' || !label.trim()) throw new TypeError('Menu label is required');
  if (!['start', 'end'].includes(align)) throw new TypeError('Invalid menu alignment');
  if (!['action', 'settings'].includes(interaction)) throw new TypeError('Invalid menu interaction');
  if (headingAccessory!==null && !(headingAccessory instanceof HTMLElement)) throw new TypeError('Menu heading accessory must be an element');
  if (typeof heading !== 'string') throw new TypeError('Menu heading must be text');
  const settings = interaction === 'settings';
  const entries = normalizeEntries(items);
  if (!Array.isArray(sections) || sections.some(section => !(section instanceof HTMLElement))) throw new TypeError('Menu sections must be elements');
  const uid = id || 'pg-menu-' + (++sequence);
  const element = document.createElement('div');
  element.className = 'pg-menu';
  element.dataset.pgAlign = align;

  const trigger = document.createElement('button');
  trigger.className = 'pg-menu__trigger pg-button pg-button--outline';
  trigger.type = 'button';
  trigger.disabled = Boolean(disabled);
  trigger.textContent = label;
  trigger.id = uid + '-trigger';
  trigger.setAttribute('aria-haspopup', 'menu');
  trigger.setAttribute('aria-expanded', 'false');
  trigger.setAttribute('aria-controls', uid + '-panel');

  const controller = new AbortController();
  const signal = controller.signal;
  const allNodes = [];
  const supportsPopover = typeof document.createElement('div').showPopover === 'function';
  let openState = false;
  let pointAnchor = null;
  let returnFocus = null;
  let disposed = false;
  let graceTimer = null;
  let typeTimer = null;
  let typeBuffer = '';
  let leaveTimer = null;
  let pressedPointer = null;
  let keyboardInteraction = false;

  function cancelGrace() {
    if (graceTimer !== null) clearTimeout(graceTimer);
    graceTimer = null;
  }
  function clearTypeahead() {
    if (typeTimer !== null) clearTimeout(typeTimer);
    typeTimer = null;
    typeBuffer = '';
  }

  let headingText=null;
  function createNode(nodeLabel, nodeId, nodeEntries, parent = null, parentButton = null) {
    const panel = document.createElement('div');
    panel.className = 'pg-menu__panel pg-scrollbar';
    if (parent) panel.classList.add('pg-menu__subpanel');
    if (settings && !parent) {
      panel.classList.add('pg-popup-surface');
      panel.dataset.pgPopupMotion = '';
      panel.inert = true;
    }
    panel.id = nodeId;
    panel.hidden = true;
    panel.setAttribute('role', 'menu');
    panel.setAttribute('aria-label', nodeLabel);
    if (supportsPopover) panel.setAttribute('popover', 'manual');
    if (!parent && (heading.trim()||headingAccessory)) {
      const summary = document.createElement('div');
      summary.className = 'pg-menu__section-row';
      summary.setAttribute('role', 'presentation');
      const name = document.createElement('strong');
      name.textContent = heading;
      headingText=name;
      summary.append(name);
      if(headingAccessory)summary.append(headingAccessory);
      const separator = document.createElement('div');
      separator.className = 'pg-menu__separator';
      separator.setAttribute('role', 'separator');
      panel.append(summary, separator);
    }
    const composed = !parent && sections.length > 0;
    const list = composed ? document.createElement('div') : panel;
    if (composed) {
      panel.setAttribute('role', 'group');
      list.className = 'pg-menu__list';
      list.id = nodeId + '-items';
      list.setAttribute('role', 'menu');
      list.setAttribute('aria-label', nodeLabel);
      panel.append(list);
    }
    const node = { panel, list, parent, parentButton, buttons: [], children: new Map(),
      activeChild: null, open: false };
    allNodes.push(node);
    node.fade = mountScrollFade(panel, { scrollers: [panel] });
    const hasSubmenus = nodeEntries.some(entry => entry.items);

    for (const entry of nodeEntries) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'pg-menu__item pg-button pg-button--list-item';
      button.textContent = entry.label;
      const checkable = entry.type === 'check' || entry.type === 'radio';
      if (entry.icon && !checkable) {
        button.prepend(createIcon(entry.icon));
        button.classList.add('pg-menu__item--with-icon');
      }
      button.dataset.pgValue = entry.value;
      button.disabled = entry.disabled;
      button.tabIndex = -1;
      button.setAttribute('role', entry.type === 'radio' ? 'menuitemradio' : entry.type === 'check' ? 'menuitemcheckbox' : 'menuitem');
      if (checkable) {
        button.setAttribute('aria-checked', String(entry.checked));
        button.append(createIcon('check'));
      }
      if (entry.danger) button.dataset.pgDanger = 'true';
      if (entry.tone != null || entry.appearance != null) {
        setButtonColor(button, { tone: entry.tone, appearance: entry.appearance ?? 'ghost' });
      }
      node.buttons.push(button);
      list.append(button);
      if (entry.items) {
        const subNode = createNode(entry.label, nodeId + '-sub-' + node.buttons.length,
          entry.items, node, button);
        node.children.set(button, subNode);
        button.setAttribute('aria-haspopup', 'menu');
        button.setAttribute('aria-expanded', 'false');
        button.setAttribute('aria-controls', subNode.panel.id);
        const arrow = createIcon('expand-more');
        arrow.classList.add('pg-menu__sub-arrow');
        arrow.setAttribute('aria-hidden', 'true');
        button.append(arrow);
        // Popover subpanels remain descendants in the DOM but escape any
        // scroll clipping in the browser top layer.
        list.append(subNode.panel);
      }

      button.addEventListener('click', event => {
        if (entry.disabled) return;
        const submenu = node.children.get(button);
        if (submenu) { openChild(node, submenu, true); return; }
        if (entry.type === 'check') {
          entry.checked = !entry.checked;
          button.setAttribute('aria-checked', String(entry.checked));
        } else if (entry.type === 'radio') {
          nodeEntries.forEach((choice, index) => {
            if (choice.type !== 'radio') return;
            choice.checked = choice === entry;
            node.buttons[index].setAttribute('aria-checked', String(choice.checked));
          });
        }
        if (!settings) close(true);
        onSelect?.(entry.value, { ...entry }, event);
        if (settings && openState) {
          position();
          scrollDismiss.arm();
        }
      }, { signal });

      if (hasSubmenus) button.addEventListener('pointerenter', event => {
        if (entry.disabled || (event.pointerType !== 'mouse' && event.pointerType !== 'pen')) return;
        cancelGrace();
        const submenu = node.children.get(button);
        if (node.activeChild && node.activeChild !== submenu) {
          // A diagonal pointer path may briefly cross the next row while
          // travelling into an open submenu. Delay sibling switching, not
          // initial opening, and cancel when the pointer reaches the panel.
          const previous = node.activeChild;
          graceTimer = setTimeout(() => {
            graceTimer = null;
            if (!button.matches(':hover') || node.activeChild !== previous) return;
            closeNode(previous);
            if (submenu) openChild(node, submenu, false);
          }, HOVER_GRACE);
        } else if (submenu) {
          openChild(node, submenu, false);
        }
      }, { signal });
      if (entry.items) {
        button.addEventListener('pointerleave', event => {
          if (event.pointerType !== 'mouse' && event.pointerType !== 'pen') return;
          scheduleClose(node.children.get(button));
        }, { signal });
      }
    }

    if (composed) {
      for (const section of sections) {
        if (sectionDividers) {
          const divider = document.createElement('div');
          divider.className = 'pg-menu__separator';
          divider.setAttribute('role', 'separator');
          panel.append(divider);
        }
        panel.append(section);
      }
      if (!settings) panel.addEventListener('focusout', () => {
        queueMicrotask(() => {
          if (openState && !panel.contains(document.activeElement) &&
              document.activeElement !== trigger) close();
        });
      }, { signal });
    }

    // When a long parent menu scrolls, its anchored submenu must follow
    // the same row; hide it if that row is no longer in the scroll viewport.
    if (hasSubmenus) panel.addEventListener('scroll', () => {
      const child = node.activeChild;
      if (!child?.open) return;
      const anchor = child.parentButton.getBoundingClientRect();
      const bounds = panel.getBoundingClientRect();
      if (anchor.bottom <= bounds.top || anchor.top >= bounds.bottom) closeNode(child);
      else positionNode(child);
    }, { passive: true, signal });

    panel.addEventListener('keydown', event => {
      // Nested popup events bubble to the ancestor menu as well.
      if (event.target.closest('[role="menu"]') !== list) {
        if (composed && sections.some(section => section.contains(event.target))) {
          if (event.key === 'Escape') {
            event.preventDefault();
            event.stopPropagation();
            close(true);
          } else if (event.key === 'Tab' && event.shiftKey &&
              event.target === sections[0].querySelector('button:not(:disabled)')) {
            event.preventDefault();
            focusItem(node, -1);
          }
        }
        return;
      }
      const enabled = node.buttons.filter(button => !button.disabled);
      const index = enabled.indexOf(document.activeElement);
      const current = enabled[index];
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        if (node.parent) closeNode(node, true);
        else close(true);
      } else if (event.key === 'ArrowLeft' && node.parent) {
        event.preventDefault();
        closeNode(node, true);
      } else if (event.key === 'ArrowRight' && current && node.children.has(current)) {
        event.preventDefault();
        openChild(node, node.children.get(current), true);
      } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        clearTypeahead();
        focusItem(node, index + (event.key === 'ArrowDown' ? 1 : -1));
      } else if (event.key === 'Home' || event.key === 'End') {
        event.preventDefault();
        focusItem(node, event.key === 'Home' ? 0 : enabled.length - 1);
      } else if (event.key === 'Tab') {
        const firstControl = composed && !event.shiftKey && sections
          .flatMap(section => [...section.querySelectorAll('button:not(:disabled), input:not(:disabled)')])
          .find(control => control.tabIndex >= 0);
        if (firstControl) {
          event.preventDefault();
          firstControl.focus();
        } else close();
      } else if (event.key.length === 1 && event.key !== ' ' &&
          !event.ctrlKey && !event.altKey && !event.metaKey) {
        typeBuffer += event.key.toLocaleLowerCase();
        if (typeTimer !== null) clearTimeout(typeTimer);
        typeTimer = setTimeout(clearTypeahead, TYPEAHEAD_IDLE);
        const next = enabled.find(button => button.textContent.trim()
          .toLocaleLowerCase().startsWith(typeBuffer));
        next?.focus({ preventScroll: true });
      }
    }, { signal });

    if (parent) {
      panel.addEventListener('pointerenter', event => {
        if (event.pointerType === 'mouse' || event.pointerType === 'pen') cancelGrace();
      }, { signal });
      panel.addEventListener('pointerleave', event => {
        if (event.pointerType !== 'mouse' && event.pointerType !== 'pen') return;
        scheduleClose(node);
      }, { signal });
    }
    return node;
  }

  const root = createNode(label, uid + '-panel', entries);
  element.append(trigger, root.panel);
  if (sections.length) trigger.setAttribute('aria-controls', root.list.id);

  function focusItem(node, index) {
    const enabled = node.buttons.filter(button => !button.disabled);
    if (enabled.length) {
      enabled[(index + enabled.length) % enabled.length].focus({ preventScroll: true });
    }
  }
  function positionNode(node) {
    if (!node.open) return;
    const anchor = node.parentButton ?? pointAnchor ?? (anchorGroup ? element : trigger);
    const width = Math.max(node === root ? preferredWidth : 170, ...node.buttons.map(button => button.scrollWidth + 12),
      anchorGroup && node === root && !pointAnchor ? anchor.offsetWidth : 0);
    const geometry = positionPopup({
      anchor, popup: node.panel,
      placement: node.parent ? 'inline' : 'block',
      maxHeight: 320, matchWidth: false, minWidth: 170, maxWidth: 360,
      preferredWidth: width, align, gap: 4,
    });
    if (node.parentButton) node.parentButton.dataset.pgSide = geometry.direction;
    if (settings && node === root && geometry) node.panel.dataset.pgPopupDirection = geometry.direction;
  }
  function position() {
    for (const node of allNodes) if (node.open) positionNode(node);
  }
  function openNode(node) {
    if (node.open || disposed) return;
    node.open = true;
    if (settings && node === root) node.panel.inert = false;
    node.panel.hidden = false;
    if (supportsPopover) node.panel.showPopover();
    else if (node.parent) document.body.append(node.panel);
    positionNode(node);
  }
  function closeNode(node, restore = false) {
    if (!node?.open) return;
    if (node.activeChild) closeNode(node.activeChild);
    node.activeChild = null;
    node.open = false;
    if (settings && node === root) node.panel.inert = true;
    if (supportsPopover && node.panel.matches(':popover-open')) node.panel.hidePopover();
    node.panel.hidden = true;
    if (node.parent) {
      node.parent.activeChild = null;
      node.parentButton.setAttribute('aria-expanded', 'false');
      delete node.parentButton.dataset.pgSide;
      if (restore) node.parentButton.focus({ preventScroll: true });
    }
  }
  function openChild(parent, child, focus = false) {
    cancelGrace();
    if (parent.activeChild && parent.activeChild !== child) closeNode(parent.activeChild);
    parent.activeChild = child;
    openNode(child);
    child.parentButton.setAttribute('aria-expanded', 'true');
    if (focus) focusItem(child, 0);
  }
  function scheduleClose(child) {
    cancelGrace();
    if (!child?.open) return;
    graceTimer = setTimeout(() => {
      graceTimer = null;
      if (child.parentButton.matches(':hover') || child.panel.matches(':hover') ||
          child.panel.contains(document.activeElement)) return;
      closeNode(child);
    }, HOVER_GRACE);
  }

  function cancelLeave() {
    if (leaveTimer !== null) clearTimeout(leaveTimer);
    leaveTimer = null;
  }
  function belongs(target) {
    return target instanceof Node && (element.contains(target) ||
      allNodes.some(node => node.open && node.panel.contains(target)));
  }
  function scheduleLeave() {
    cancelLeave();
    if (!settings || !openState || keyboardInteraction || pressedPointer !== null) return;
    leaveTimer = setTimeout(() => {
      leaveTimer = null;
      if (!openState || keyboardInteraction || pressedPointer !== null) return;
      if (!element.matches(':hover') && !allNodes.some(node => node.open && node.panel.matches(':hover'))) close();
    }, HOVER_GRACE);
  }

  function open({ keyboard = false } = {}) {
    if (openState || disposed || trigger.disabled) return;
    keyboardInteraction = keyboard;
    pressedPointer = null;
    cancelLeave();
    openState = true;
    trigger.setAttribute('aria-expanded', 'true');
    element.dataset.pgOpen = 'true';
    openNode(root);
    focusItem(root, 0);
    scrollDismiss.arm();
  }
  function openAt(x, y, focusTarget) {
    if (openState) close();
    pointAnchor = document.createElement('span');
    pointAnchor.setAttribute('aria-hidden', 'true');
    Object.assign(pointAnchor.style, { position: 'fixed', left: x + 'px', top: y + 'px', width: '0', height: '0', pointerEvents: 'none' });
    document.body.append(pointAnchor);
    returnFocus = focusTarget ?? document.activeElement;
    open();
    if (!openState) { pointAnchor.remove(); pointAnchor = null; returnFocus = null; }
  }
  function close(restore = false) {
    if (!openState) return;
    cancelGrace();
    cancelLeave();
    clearTypeahead();
    pressedPointer = null;
    keyboardInteraction = false;
    openState = false;
    closeNode(root);
    scrollDismiss.disarm();
    trigger.setAttribute('aria-expanded', 'false');
    element.dataset.pgOpen = 'false';
    const focusTarget = returnFocus ?? trigger;
    pointAnchor?.remove();
    pointAnchor = null;
    returnFocus = null;
    if (restore) focusTarget.focus({ preventScroll: true });
  }

  trigger.addEventListener('click', event => openState ? close(true) : open({ keyboard: event.detail === 0 }), { signal });
  trigger.addEventListener('keydown', event => {
    if (!openState && !event.ctrlKey && !event.altKey && !event.metaKey && !event.shiftKey &&
        ['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(event.key)) {
      event.preventDefault();
      open({ keyboard: true });
      if (event.key === 'ArrowUp') focusItem(root, -1);
    }
  }, { signal });

  document.addEventListener('pointerdown', event => {
    if (!openState) return;
    const target = event.target;
    if (belongs(target)) {
      if (settings) {
        keyboardInteraction = false;
        pressedPointer = event.pointerId;
        cancelLeave();
      }
      return;
    }
    close();
  }, { signal });
  if (settings) {
    // A settings surface stays interactive across native focus transitions,
    // including the temporary scroll-ancestor focus during label presses.
    document.addEventListener('focusin', event => {
      if (openState && !belongs(event.target) &&
          !(pressedPointer !== null && event.target.contains(root.panel))) close();
    }, { signal });
    document.addEventListener('keydown', event => {
      if (openState && belongs(event.target)) {
        keyboardInteraction = true;
        cancelLeave();
      }
    }, { signal, capture: true });
    for (const surface of [element, root.panel]) {
      surface.addEventListener('pointerenter', event => {
        if (event.pointerType === 'mouse' || event.pointerType === 'pen') cancelLeave();
      }, { signal });
      surface.addEventListener('pointermove', event => {
        if (event.pointerType !== 'mouse' && event.pointerType !== 'pen') return;
        keyboardInteraction = false;
        cancelLeave();
      }, { signal });
      surface.addEventListener('pointerleave', event => {
        if ((event.pointerType === 'mouse' || event.pointerType === 'pen') &&
            !belongs(event.relatedTarget)) scheduleLeave();
      }, { signal });
    }
    const release = event => {
      if (event.pointerId !== pressedPointer) return;
      pressedPointer = null;
      if (!openState) return;
      scrollDismiss.arm();
      if ((event.pointerType === 'mouse' || event.pointerType === 'pen') &&
          !belongs(event.target)) scheduleLeave();
    };
    document.addEventListener('pointerup', release, { signal, capture: true });
    document.addEventListener('pointercancel', release, { signal, capture: true });
    // Commands may change the anchor's row or clamp the scroll position.
    // Refresh shared positioning and rearm after those layout updates.
    for (const type of ['click', 'change']) root.panel.addEventListener(type, () => {
      if (!openState) return;
      position();
      scrollDismiss.arm();
    }, { signal });
  }
  window.addEventListener('resize', position, { signal });
  const scrollDismiss = dismissOnOutsideScroll({
    popup: root.panel, isOpen: () => openState, dismiss: () => { if (pressedPointer === null) close(); },
    containsTarget: target => allNodes.some(node => node.open && node.panel.contains(target)),
    signal,
  });

  return Object.freeze({
    element, trigger, panel: root.panel, open, openAt, close,
    setHeading(value){if(headingText)headingText.textContent=String(value??'');if(openState)position();},
    setCheckedRadio(value) {
      if (value != null && !entries.some(entry => entry.type === 'radio' && entry.value === String(value))) return false;
      entries.forEach((entry, index) => {
        if (entry.type !== 'radio') return;
        entry.checked = value != null && entry.value === String(value);
        root.buttons[index].setAttribute('aria-checked', String(entry.checked));
      });
      return true;
    },
    setItemDisabled(value, disabled) {
      // Root-level entries are addressed by value. Keep DOM and entry state in sync.
      const index = entries.findIndex(entry => entry.value === String(value));
      if (index < 0) return false;
      entries[index].disabled = Boolean(disabled);
      root.buttons[index].disabled = entries[index].disabled;
      return true;
    },
    destroy() {
      disposed = true;
      close();
      controller.abort();
      for (const node of allNodes) { node.fade.destroy(); node.panel.remove(); }
      element.remove();
    },
  });
}
