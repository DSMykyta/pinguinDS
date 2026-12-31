// Generated from Work commit bdb9839a6e66925b258ea9697f6ea0ba49e60dad. Run pinguin-ET/sync-work-navigation.mjs to update.
(() => {
  'use strict';
  const rules = `
:host {
  --pg-radius-md: 12px;
  --pg-color-text-primary: #242428;
  --pg-color-hover: #f1f1f2;
  --pg-color-selected: #f4f4f5;
  --pg-color-focus: #245677;
  --pg-duration-fast: var(--pg-motion-effects-fast-duration);
  --pg-motion-effects-fast-duration: 150ms;
  --pg-sidebar-width: 228px;
  --pg-sidebar-compact-width: 56px;
  --pg-header-height: 60px;
  --pg-space-2: 8px;
  --pg-color-page: #ffffff;
  --pg-color-surface: #ffffff;
  --pg-color-shadow: rgb(26 29 36 / 0.09);
  --pg-motion-spatial-fast-duration: 150ms;
  --pg-motion-spatial-fast-ease: var(--pg-motion-effects-ease);
  --pg-motion-effects-ease: cubic-bezier(.2, .7, .2, 1);
}
.pg-button--nav-item {
  display: flex;
  align-items: center;
  justify-content: flex-start;
  flex: 0 0 auto;
  box-sizing: border-box;
  inline-size: 100%;
  min-inline-size: 0;
  min-block-size: 42px;
  gap: 12px;
  overflow: hidden;
  padding: 0 11px;
  border: 0;
  border-radius: var(--pg-radius-md);
  background: transparent;
  color: var(--pg-color-text-primary);
  font: inherit;
  font-size: 14px;
  font-weight: 450;
  text-align: start;
  text-decoration: none;
  white-space: nowrap;
  cursor: pointer;
  transition: background-color var(--pg-duration-fast) ease;
}
.pg-button--nav-item:hover:where(:not(:disabled)) { background: var(--pg-color-hover); }
.pg-button--nav-item:is([aria-current='page'], [aria-current='true']) {
  background: var(--pg-color-selected);
}
.pg-button--nav-item .pg-icon {
  flex: 0 0 18px;
  inline-size: 18px;
  block-size: 18px;
}
@media (prefers-reduced-motion: reduce) {
  .pg-button--nav-item { transition: none; }
}
.pg-button:focus-visible {
  outline: 2px solid var(--pg-color-focus);
  outline-offset: 2px;
}
.pg-button:disabled { opacity: .5; cursor: not-allowed; }
`;
  const workspaceRules = `
.pg-workspace-layout__nav-list {
  display: flex; flex-direction: column; gap: 2px;
  flex: 1 1 auto; min-width: 0; min-height: 0; overflow-x: hidden; overflow-y: auto;
}
/* Item appearance belongs to the shared pg-button--nav-item. */
.pg-workspace-layout__nav-label {
  overflow: hidden; text-overflow: ellipsis;
  transition: opacity var(--pg-duration-fast) ease;
}
:host-context(.pg-workspace-layout[data-pg-nav='collapsed']) .pg-workspace-layout__nav-item {
  padding-inline: 11px; gap: 0; width: 40px;
}
:host-context(.pg-workspace-layout[data-pg-nav='collapsed']) .pg-workspace-layout__nav-label {
  opacity: 0; width: 0; pointer-events: none;
}
.pg-workspace-layout__nav-item:focus-visible { outline-offset: -2px; }
`;

  const documentRules = `
.pget-row-editor {
  --pg-radius-md: 12px;
  --pg-color-text-primary: #242428;
  --pg-color-hover: #f1f1f2;
  --pg-color-selected: #f4f4f5;
  --pg-color-focus: #245677;
  --pg-duration-fast: var(--pg-motion-effects-fast-duration);
  --pg-motion-effects-fast-duration: 150ms;
  --pg-sidebar-width: 228px;
  --pg-sidebar-compact-width: 56px;
  --pg-header-height: 60px;
  --pg-space-2: 8px;
  --pg-color-page: #ffffff;
  --pg-color-surface: #ffffff;
  --pg-color-shadow: rgb(26 29 36 / 0.09);
  --pg-motion-spatial-fast-duration: 150ms;
  --pg-motion-spatial-fast-ease: var(--pg-motion-effects-ease);
  --pg-motion-effects-ease: cubic-bezier(.2, .7, .2, 1);
}
.pg-workspace-layout {
  --pg-workspace-nav-width: var(--pg-sidebar-width);
  --pg-workspace-rail-width: var(--pg-sidebar-compact-width);
  position: relative;
  display: grid;
  grid-template-columns: var(--pg-workspace-nav-width) minmax(0, 1fr) var(--pg-workspace-rail-width);
  grid-template-rows: var(--pg-header-height) minmax(0, 1fr) var(--pg-workspace-rail-width);
  grid-template-areas: "header header rail" "nav canvas rail" "footer footer rail";
  inline-size: 100%; block-size: 100%; min-inline-size: 0; min-block-size: 0;
  overflow: hidden;
  background: var(--pg-color-page);
  /* Grid width affects layout; shorten the period spent relaying out fields.
   * Keep the existing sidebar width and responsive geometry. */
  transition: grid-template-columns var(--pg-motion-spatial-fast-duration) var(--pg-motion-spatial-fast-ease);
}
.pg-workspace-layout[data-pg-nav='collapsed'] {
  --pg-workspace-nav-width: var(--pg-sidebar-compact-width);
}
.pg-workspace-layout__header {
  grid-area: header; display: flex; align-items: center;
  min-width: 0; min-height: 0;
}
.pg-workspace-layout__title {
  flex: 1 1 auto; min-width: 0; margin: 0;
  overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
}
.pg-workspace-layout__top-left, .pg-workspace-layout__top-right,
.pg-workspace-layout__bottom-left, .pg-workspace-layout__bottom-right {
  display: grid; place-items: center; flex: 0 0 var(--pg-workspace-rail-width);
  inline-size: var(--pg-workspace-rail-width); block-size: var(--pg-workspace-rail-width);
}
/* Shared corner and mini buttons stack in the existing rail; the
 * close/check actions remain anchored at their original top/bottom edges. */
.pg-workspace-layout__top-right,
.pg-workspace-layout__bottom-right {
  display: flex; flex: 0 0 auto; flex-direction: column; align-items: center;
  gap: var(--pg-space-2); block-size: auto; box-sizing: border-box;
}
.pg-workspace-layout__top-right { padding-block-start: var(--pg-space-2); }
.pg-workspace-layout__bottom-right { padding-block-end: var(--pg-space-2); }

@media (min-width: 701px) {
  .pg-workspace-layout__nav { grid-area: nav; }
}
@media (max-width: 700px) {
  .pg-workspace-layout[data-pg-nav='collapsed'] .pg-workspace-layout__nav { grid-area: nav; }
}
.pg-workspace-layout__nav {
  display: flex; flex-direction: column; min-width: 0; min-height: 0;
  padding: 8px; overflow: hidden;
}
.pg-workspace-layout__nav-toggle { flex: 0 0 auto; margin: 4px; }
.pg-workspace-layout__nav-list {
  display: flex; flex-direction: column; gap: 2px;
  flex: 1 1 auto; min-width: 0; min-height: 0; overflow-x: hidden; overflow-y: auto;
}
/* Item appearance belongs to the shared pg-button--nav-item. */
.pg-workspace-layout__nav-label {
  overflow: hidden; text-overflow: ellipsis;
  transition: opacity var(--pg-duration-fast) ease;
}
.pg-workspace-layout[data-pg-nav='collapsed'] .pg-workspace-layout__nav-item {
  padding-inline: 11px; gap: 0; width: 40px;
}
.pg-workspace-layout[data-pg-nav='collapsed'] .pg-workspace-layout__nav-label {
  opacity: 0; width: 0; pointer-events: none;
}
.pg-workspace-layout__canvas {
  grid-area: canvas; min-width: 0; min-height: 0; overflow: hidden;
  background: var(--pg-color-surface);
  border-radius: 18px 18px 0 0; overscroll-behavior: contain;
}
.pg-workspace-layout__footer {
  grid-area: footer; display: flex; align-items: center;
  min-width: 0; min-height: 0; gap: 8px;
}
.pg-workspace-layout__rail {
  grid-area: rail; display: flex; flex-direction: column;
  align-items: center; justify-content: space-between;
  min-height: 0; min-width: 0;
}
.pg-workspace-layout__status {
  min-width: 0; margin: 0; padding: 0 8px; overflow: hidden; text-overflow: ellipsis;
  white-space: nowrap;
}
.pg-workspace-layout__nav-item:focus-visible { outline-offset: -2px; }

@media (max-width: 700px) {
  .pg-workspace-layout {
    grid-template-columns: var(--pg-workspace-rail-width) minmax(0, 1fr) var(--pg-workspace-rail-width);
  }
  .pg-workspace-layout__nav {
    width: var(--pg-workspace-rail-width);
  }
  .pg-workspace-layout[data-pg-nav='expanded'] .pg-workspace-layout__nav {
    position: absolute; z-index: 3;
    top: var(--pg-header-height); bottom: var(--pg-workspace-rail-width); left: 0;
    box-sizing: border-box; width: min(228px, calc(100% - 72px));
    background: var(--pg-color-page);
    box-shadow: 8px 0 20px var(--pg-color-shadow);
    border-radius: 0 var(--pg-radius-md) var(--pg-radius-md) 0;
  }
  .pg-workspace-layout__title { font-size: 17px; }
}
@media (prefers-reduced-motion: reduce) {
  .pg-workspace-layout, .pg-workspace-layout__nav-label { transition: none; }
}
`;

  function mount(shadow, workspace = false) {
    const style = document.createElement('style');
    style.textContent = workspace ? rules + workspaceRules : rules;
    shadow.append(style);
  }

  function mountLayout() {
    const style = document.createElement('style');
    style.textContent = documentRules;
    document.head.append(style);
  }

  globalThis.PGETNavItem = Object.freeze({className: 'pg-button--nav-item', mount, mountLayout});
})();
