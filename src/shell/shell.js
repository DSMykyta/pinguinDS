/**
 * ╔════════════════════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — SHELL ORCHESTRATOR                                                                  ║
 * ╠════════════════════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Зв'язує панелі, Router, outlet та стан.                                               ║
 * ║ ЗАЛЕЖНОСТІ: core, app, sidebar, aside, shell-view.                                                 ║
 * ║ ПУБЛІЧНИЙ API: mountShell().                                                                       ║
 * ║ ПРИНЦИП: П'ять глобальних зон; жодних інструментів або їхніх стилів.                                                   ║
 * ╚════════════════════════════════════════════════════════════════════════════════════════════════════╝
 */

import { loadPreferences, savePreferences, SHELL_STORAGE_KEY, LEGACY_THEME_KEY } from '../core/preferences.js';
import { applyTheme, getNextTheme } from '../core/theme.js';
import { createShellView } from './shell-view.js';
import { createPageOutlet } from './page-outlet.js';
import { createRouter } from '../app/router.js';
import { pageRegistry } from '../app/page-registry.js';
import { createIconButton } from '../ui/button/button.js';
import { createSidebar } from './sidebar/sidebar.js';
import { createAside } from './aside/aside.js';
import { createAsideFab } from './aside/fab.js';
import { createSearch } from './search/search.js';
import { createRevealPanel } from '../ui/reveal-panel/reveal-panel.js';
import { canOpenSource } from '../core/access-policy.js';
import { mountEdgeScrollbar } from '../ui/scrollbar/scrollbar.js';

const NARROW_QUERY = '(max-width: 1080px)';

export function mountShell(host, {registry = pageRegistry, access = null, defaultRoute = registry.getNavigation()[0]?.route ?? '/instruments', onLogout = null, onAccount = null, accountName = '', accountRoleBadge = null, onLogin = null} = {}) {
  if (!host) throw new Error('Shell mount target is required');

  let storage = null;
  try {
    storage = window.localStorage;
  } catch {
    // The shell still works when browser privacy settings block storage.
  }

  const preferences = loadPreferences(storage);
  const viewport = window.matchMedia(NARROW_QUERY);
  const compact = window.matchMedia('(max-width: 640px)');
  const systemColor = window.matchMedia('(prefers-color-scheme: dark)');
  let mobileNavOpen = false;
  let mobileAsideOpen = false;

  const shell = document.createElement('div');
  shell.className = 'pg-shell';

  const workspace = document.createElement('div');
  workspace.className = 'pg-shell__workspace';

  const header = document.createElement('header');
  header.className = 'pg-shell__header';

  const headingArea = document.createElement('div');
  headingArea.className = 'pg-shell__heading-area';

  const mobileNavButton = createIconButton({
    label: 'Відкрити меню',
    icon: 'panel-left',
    action: 'mobile-menu-toggle', tooltip: true,
    onClick: () => {
      mobileNavOpen = true;
      asideFab.close();
      pageFab.close();
      mobileAsideOpen = false;
      if (!preferences.asidePinned) preferences.asideOpen = false;
      updateView();
      sidebar.toggleButton.focus();
    },
  });
  mobileNavButton.classList.add('pg-shell__mobile-menu', 'pg-icon-button--corner');
  mobileNavButton.setAttribute('aria-controls', 'pg-sidebar-panel');

  const pageName = document.createElement('h1');
  pageName.className = 'pg-shell__page-name';
  pageName.textContent = registry.resolve(defaultRoute)?.title ?? '';
  headingArea.append(mobileNavButton, pageName);

  // Global secondary navigation below the page title, for every route.
  const localNavigation = document.createElement('div');
  localNavigation.className = 'pg-shell__local-nav';
  localNavigation.id = 'pg-local-navigation';
  // Keep horizontal navigation scrolling independent from its glass background.
  const localNavigationFrame = document.createElement('div');
  localNavigationFrame.className = 'pg-shell__local-nav-frame';
  localNavigationFrame.append(localNavigation);

  const headerActions = document.createElement('div');
  headerActions.className = 'pg-shell__header-actions';

  // One Shell-owned slot for contextual controls (e.g. table/tile view modes).
  // Feature code supplies elements; Shell alone owns header placement.
  const pageActionsHost = document.createElement('div');
  pageActionsHost.className = 'pg-shell__page-actions';

  const contextButton = createIconButton({
    label: 'Відкрити контекстне меню',
    icon: 'sliders',
    action: 'aside-toggle', tooltip: true,
    onClick: () => {
      if (compact.matches) search.input.blur();
      else search.close();
      if (viewport.matches) {
        mobileAsideOpen = !mobileAsideOpen;
      } else if (preferences.asidePinned) {
        preferences.asidePinned = false;
        preferences.asideOpen = false;
        persist();
      } else {
        preferences.asideOpen = !preferences.asideOpen;
      }
      mobileNavOpen = false;
      updateView();
      contextButton.focus();
    },
  });
  contextButton.classList.add('pg-shell__context-button', 'pg-icon-button--corner');
  contextButton.setAttribute('aria-controls', 'pg-aside-panel');
  contextButton.setAttribute('aria-haspopup', 'true');
  contextButton.hidden = true;
  const search = createSearch({
    onExpandedChange(expanded) {
      contextTools.dataset.pgSearchExpanded = String(expanded);
    },
    onOpen() {
      mobileNavOpen = false;
      mobileAsideOpen = false;
      if (!preferences.asidePinned) preferences.asideOpen = false;
      updateView();
    },
  });
  // One optional, Shell-owned toolbar. All page-specific controls move together.
  // The persistent context button stays in place when this panel leaves upward.
  const contextTools = document.createElement('div');
  contextTools.className = 'pg-shell__context-tools';
  contextTools.append(pageActionsHost, search.element);
  const contextReveal = createRevealPanel({
    element: contextTools, direction: 'top', focusTarget: contextButton,
  });
  headerActions.append(contextTools, contextButton);
  header.append(headingArea, headerActions);

  // Page callbacks arrive separately, so reconcile them in one microtask.
  // Keep outgoing DOM until its exit finishes; rapid tab changes cancel stale exits.
  let desiredHeaderActions = null;
  let desiredHeaderPosition = 'before-search';
  let desiredSearchContext = false;
  let headerUpdateScheduled = false;
  let isDisposed = false;
  function scheduleContextTools() {
    if (headerUpdateScheduled || isDisposed) return;
    headerUpdateScheduled = true;
    queueMicrotask(() => {
      headerUpdateScheduled = false;
      if (isDisposed) return;
      const shouldShow = desiredHeaderActions !== null || desiredSearchContext !== false;
      if (shouldShow) {
        pageActionsHost.replaceChildren(...(desiredHeaderActions ? [desiredHeaderActions] : []));
        if(desiredHeaderPosition==='after-search') {
          if(search.element.nextElementSibling!==pageActionsHost)contextTools.append(pageActionsHost);
        } else if(pageActionsHost.nextElementSibling!==search.element) {
          contextTools.insertBefore(pageActionsHost,search.element);
        }
        search.setContext(desiredSearchContext);
        contextReveal.setVisible(true);
      } else {
        contextReveal.setVisible(false, { onHidden() {
          if (isDisposed || desiredHeaderActions !== null || desiredSearchContext !== false) return;
          pageActionsHost.replaceChildren();
          search.setContext(false);
        } });
      }
    });
  }

  const content = document.createElement('main');
  content.className = 'pg-shell__content pg-scrollbar';
  content.id = 'pg-main-content';
  content.setAttribute('tabindex', '-1');

  // The sidebar only renders registered, functional pages.
  let pendingSidebarTab = null;
  const sidebar = createSidebar({
    pages: registry.getNavigation(), homeRoute: defaultRoute, onLogout, onAccount, accountName, accountRoleBadge, onLogin,
    canManageUsers:Boolean(registry.resolve('/users')),
    onToggle() {
      if (viewport.matches) {
        closeMobileNavigation();
        return;
      } else {
        preferences.sidebarCollapsed = !preferences.sidebarCollapsed;
        persist();
      }
      updateView();
    },
    onNavigate(path, tabId) {
      if (mobileNavOpen) closeMobileNavigation();
      mobileAsideOpen = false;
      if (!preferences.asidePinned) preferences.asideOpen = false;
      updateView();
      if (tabId && registry.resolve(window.location.pathname)?.route === path && activeTabs?.activate(tabId)) return;
      pendingSidebarTab = tabId ? { path, tabId } : null;
      router.navigate(path);
    },
    onCycleTheme() {
      preferences.theme = getNextTheme(preferences.theme);
      persist();
      updateView();
    },
  });

  const aside = createAside({
    onPinToggle() {
      if (viewport.matches) return;
      preferences.asidePinned = !preferences.asidePinned;
      preferences.asideOpen = true;
      persist();
      updateView();
    },
  });

  // Preserve the original aside FAB. The optional page-size instance uses
  // the same component but is mounted inside the page footer.
  let pageFab = null;
  const asideFab = createAsideFab({ onOpen: () => pageFab?.close() });
  pageFab = createAsideFab({
    id: 'pg-page-fab-actions',
    action: 'page-fab-toggle',
    label: 'вибір кількості рядків',
    icon: 'table-2',
    position: 'footer',
    showLabels: false,
    onOpen: () => asideFab.close(),
  });
  pageFab.element.hidden = true;

  const backdrop = document.createElement('button');
  backdrop.type = 'button';
  backdrop.className = 'pg-shell__backdrop';
  backdrop.setAttribute('aria-label', 'Закрити меню');
  backdrop.tabIndex = -1;
  backdrop.addEventListener('click', closeMobileNavigation);

  // Persistent 56px footer rail; the active page may supply contextual content.
  const footer = document.createElement('footer');
  footer.className = 'pg-shell__footer';
  footer.setAttribute('aria-hidden', 'true');
  footer.dataset.pgHasContent = 'false';

  // Keep the 56px footer rail permanent; only its content enters/exits.
  // The same universal reveal controller used by the top toolbar moves
  // pagination from below and allows an interrupted exit to reverse.
  const footerPanel = document.createElement('div');
  footerPanel.className = 'pg-shell__footer-panel';
  const footerReveal = createRevealPanel({
    element: footerPanel, direction: 'bottom', focusTarget: asideFab.button,
  });
  let currentFooterContent = null;
  function setFooterContent(element) {
    if (element !== null && !(element instanceof HTMLElement)) {
      throw new TypeError('Footer content must be an HTMLElement or null');
    }
    const show = element !== null;
    footer.dataset.pgHasContent = String(show);
    footer.setAttribute('aria-hidden', String(!show && !compact.matches));
    if (show) {
      // Reuse the existing Pagination and the already shared FAB instance.
      if (element !== currentFooterContent || !footerPanel.contains(element)) {
        element.append(pageFab.element);
        footerPanel.replaceChildren(element);
        currentFooterContent = element;
      }
      if (!footerPanel.isConnected) footer.append(footerPanel);
      footerReveal.setVisible(true);
    } else {
      footerReveal.setVisible(false, { onHidden() {
        if (footer.dataset.pgHasContent === 'true') return;
        currentFooterContent = null;
        footerPanel.replaceChildren();
        footerPanel.remove();
        pageFab.setContext(null);
        pageFab.element.hidden = true;
      } });
    }
  }

  // Move the real controls, not clones. Footer remains the sole mobile action host.
  const mobileActions = document.createElement('div');
  mobileActions.className = 'pg-shell__mobile-actions';
  function syncCompactChrome() {
    const focused = document.activeElement;
    const moving = headerActions.contains(focused) || asideFab.element.contains(focused);
    if (compact.matches) {
      if (headerActions.parentElement !== mobileActions) {
        mobileActions.append(headerActions, asideFab.element);
        footer.append(mobileActions);
      }
    } else if (headerActions.parentElement !== header) {
      header.append(headerActions);
      shell.insertBefore(asideFab.element, backdrop);
      mobileActions.remove();
    }
    contextTools.dataset.pgRevealDirection = compact.matches ? 'bottom' : 'top';
    footer.setAttribute('aria-hidden', String(!compact.matches && footer.dataset.pgHasContent !== 'true'));
    if (moving && focused !== document.activeElement && focused.isConnected) focused.focus({preventScroll:true});
  }
  workspace.append(header, localNavigationFrame, content, footer);
  shell.append(sidebar.element, workspace, asideFab.element, backdrop);
  host.replaceChildren(shell);
  syncCompactChrome();
  const footerResize = new ResizeObserver(() => shell.style.setProperty('--pg-mobile-footer-height', footer.offsetHeight + 'px'));
  footerResize.observe(footer);
  compact.addEventListener('change', syncCompactChrome);
  const disposeEdgeScrollbar = mountEdgeScrollbar({ host: shell, container: content, media: viewport });

  // Observe only the page's active primary scrollport, not nested editors,
  // menus or the Aside. Hidden tab scroll positions never keep the glass on.
  function syncLocalNavigationGlass() {
    const source = [...content.querySelectorAll('[data-pg-scrollbar-primary]')]
      .find(node => node.clientHeight > 0 && !node.closest('[hidden]')) ?? content;
    localNavigationFrame.dataset.pgScrolled = String(source.scrollTop > .5);
  }
  const localNavigationEvents = new AbortController();
  content.addEventListener('scroll', syncLocalNavigationGlass, {
    capture: true, passive: true, signal: localNavigationEvents.signal,
  });
  const localNavigationObserver = new MutationObserver(syncLocalNavigationGlass);
  localNavigationObserver.observe(content, {
    subtree: true, childList: true, attributes: true,
    attributeFilter: ['hidden', 'data-pg-scrollbar-primary'],
  });
  syncLocalNavigationGlass();

  function persist() {
    savePreferences(storage, preferences);
  }

  const renderShellView = createShellView({
    shell, workspace, sidebar, aside, asideFab, backdrop, mobileNavButton, contextButton,
    preferences, viewport, systemColor,
  });
  let asideAvailable=false,routeQuickActions=true;
  function updateView() {
    renderShellView(mobileNavOpen, mobileAsideOpen, asideAvailable);
  }

  function closeMobileNavigation() {
    sidebar.closeAccountMenu();
    mobileNavOpen = false;
    updateView();
    mobileNavButton.focus();
  }

  let activeTabs = null;
  function syncLocalTabs() {
    activeTabs?.setNavigationHost(viewport.matches ? sidebar.localNavigation : localNavigation,
      { vertical: viewport.matches });
  }
  sidebar.localNavigation.addEventListener('click', event => {
    if (mobileNavOpen && event.target.closest('[role="tab"]')) closeMobileNavigation();
  });

  let pageSearchEntries = [];
  function refreshSearch() {
    const pages = registry.getNavigation().map(page => ({
      id: 'route:' + page.id,
      label: page.navigation.label ?? page.title,
      group: 'Розділ',
      activate: () => router.navigate(page.route),
    }));
    search.setEntries([...pages, ...pageSearchEntries]);
  }

  const pageOutlet = createPageOutlet({
    content, pageName, sidebar, localNavigation, access, defaultRoute,
    onLocalTabs: tabs => {
      activeTabs = tabs;
      if (!tabs) sidebar.localNavigation.replaceChildren();
      else {
        const pending = pendingSidebarTab;
        pendingSidebarTab = null;
        if (pending && registry.resolve(window.location.pathname)?.route === pending.path) {
          tabs.activate(pending.tabId);
        }
        syncLocalTabs();
      }
    },
    onNavigate: path => router.navigate(path),
    onSearchContext: context => {
      desiredSearchContext = context;
      scheduleContextTools();
    },
    onFooterContent: setFooterContent,
    onHeaderActions: (element, position = 'before-search') => {
      if (element != null && !(element instanceof HTMLElement)) {
        throw new TypeError('Header actions must be an HTMLElement or null');
      }
      if(!['before-search','after-search'].includes(position))throw new RangeError('Invalid header actions position');
      desiredHeaderActions = element;
      desiredHeaderPosition = element ? position : 'before-search';
      scheduleContextTools();
    },
    onAsideContext: context => {
      // Filter external Sheets links, not local actions (Magic, image export).
      // Shared-data writers suppress their own mutation actions and enforce roles server-side.
      if(context&&access?.readOnly)context={...context,links:(context.links??[]).filter(link=>canOpenSource(link.url,access))};
      // A title or FAB action alone does not constitute Aside content.
      // Keep the saved pin preference, but never dock an empty panel.
      asideAvailable=context?.unavailable!==true &&
        (context?.controls instanceof HTMLElement || Boolean(context?.links?.length));
      contextButton.hidden=!asideAvailable;
      if(asideAvailable){
        if(!aside.element.isConnected)shell.insertBefore(aside.element,backdrop);
        aside.setContext(context);
      }else{
        mobileAsideOpen=false;
        if(aside.element.contains(document.activeElement)||document.activeElement===contextButton)
          content.focus({preventScroll:true});
        aside.element.remove();
        aside.setContext(null);
      }
      asideFab.setContext(context);
      asideFab.element.hidden=!routeQuickActions||!asideFab.hasActions();
      updateView();
    },
    onPageFabContext: context => {
      pageFab.close();
      // While the footer travels down, retain the FAB inside its existing
      // pagination. It is inert with the parent and is hidden after exit.
      if (context) {
        pageFab.element.hidden = false;
        pageFab.setContext({ fabActions: context });
      } else if (footer.dataset.pgHasContent === 'true' || !footerPanel.isConnected) {
        // A footer may retain navigation without a page-size action (card mode).
        pageFab.setContext(null);
        pageFab.element.hidden = true;
      }
    },
    onSearchEntries: entries => {
      pageSearchEntries = entries;
      refreshSearch();
    },
    onRouteChange(page) {
      sidebar.closeAccountMenu();
      // Route metadata controls visibility, not component placement or skin.
      headerActions.hidden = page?.shellControls?.headerActions === false;
      routeQuickActions=page?.shellControls?.quickActions!==false;
      asideAvailable=false;contextButton.hidden=true;
      aside.element.remove();
      asideFab.setContext(null);
      asideFab.element.hidden = true;
      setFooterContent(null);
      desiredHeaderActions = null;
      desiredHeaderPosition = 'before-search';
      // A new route has no search until its feature explicitly requests one.
      desiredSearchContext = false;
      scheduleContextTools();
      search.setContext(false);
      search.close();
      asideFab.close();
      pageFab.close();
      pageFab.element.hidden = true;
      pageSearchEntries = [];
      refreshSearch();
      mobileNavOpen = false;
      mobileAsideOpen = false;
      if (!preferences.asidePinned) preferences.asideOpen = false;
      updateView();
    },
  });

  const router = createRouter({
    browserWindow: window,
    registry,
    defaultRoute,
    onChange: pageOutlet.displayPage,
  });

  function handleKeydown(event) {
    if (event.key !== 'Escape') return;
    // Native modal owns Escape. Background Shell must not close its aside/FAB.
    if (document.querySelector('dialog[open]')) return;
    if (mobileNavOpen) { closeMobileNavigation(); return; }
    if (pageFab.isOpen()) {
      pageFab.close();
      pageFab.button.focus();
      return;
    }
    if (asideFab.isOpen()) {
      asideFab.close();
      asideFab.button.focus();
      return;
    }
    if (viewport.matches && mobileAsideOpen) {
      mobileAsideOpen = false;
      updateView();
      contextButton.focus();
    } else if (!viewport.matches && preferences.asideOpen && !preferences.asidePinned) {
      preferences.asideOpen = false;
      updateView();
      contextButton.focus();
    }
  }

  function handlePointerDown(event) {
    // A native modal makes the whole background inert; Shell must not react
    // even indirectly to pointer events originating inside its top layer.
    if (document.querySelector('dialog:modal')) return;
    if (asideFab.isOpen() && !asideFab.element.contains(event.target)) asideFab.close();
    if (pageFab.isOpen() && !pageFab.element.contains(event.target)) pageFab.close();
    const isOpen = viewport.matches ? mobileAsideOpen : preferences.asideOpen;
    if (!isOpen || (!viewport.matches && preferences.asidePinned)) return;
    if (aside.element.contains(event.target) || contextButton.contains(event.target)) return;
    if (viewport.matches) mobileAsideOpen = false;
    else preferences.asideOpen = false;
    updateView();
  }

  function handleMediaChange() {
    sidebar.closeAccountMenu();
    search.input.blur();
    asideFab.close();
    pageFab.close();
    const focused = document.activeElement;
    const focusWasInMenu = sidebar.element.contains(focused);
    const focusWasInTabs = localNavigation.contains(focused);
    mobileNavOpen = false;
    mobileAsideOpen = false;
    syncLocalTabs();
    updateView();
    if (viewport.matches && (focusWasInMenu || focusWasInTabs)) mobileNavButton.focus();
    else if (!viewport.matches && focusWasInMenu) {
      if (localNavigation.contains(focused)) focused.focus();
      else sidebar.toggleButton.focus();
    }
  }

  function handleSystemColorChange() {
    if (preferences.theme === 'system') {
      applyTheme(document.documentElement, 'system', systemColor.matches);
    }
  }

  function handleStorage(event) {
    if (event.key !== SHELL_STORAGE_KEY && event.key !== LEGACY_THEME_KEY) return;
    Object.assign(preferences, loadPreferences(storage));
    updateView();
  }

  document.addEventListener('keydown', handleKeydown);
  document.addEventListener('pointerdown', handlePointerDown);
  viewport.addEventListener('change', handleMediaChange);
  systemColor.addEventListener('change', handleSystemColorChange);
  window.addEventListener('storage', handleStorage);

  updateView();
  refreshSearch();
  router.start();

  return function unmountShell() {
    isDisposed = true;
    disposeEdgeScrollbar();
    footerResize.disconnect();
    compact.removeEventListener('change', syncCompactChrome);
    localNavigationEvents.abort();
    localNavigationObserver.disconnect();
    contextReveal.destroy();
    footerReveal.destroy();
    pageOutlet.dispose();
    sidebar.destroy();
    aside.destroy();
    search.destroy();
    router.stop();
    document.removeEventListener('keydown', handleKeydown);
    document.removeEventListener('pointerdown', handlePointerDown);
    viewport.removeEventListener('change', handleMediaChange);
    systemColor.removeEventListener('change', handleSystemColorChange);
    window.removeEventListener('storage', handleStorage);
    delete document.body.dataset.pgOverlay;
    host.replaceChildren();
  };
}
