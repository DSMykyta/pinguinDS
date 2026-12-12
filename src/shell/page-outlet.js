/**
 * ╔════════════════════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — PAGE OUTLET                                                                         ║
 * ╠════════════════════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Монтує сторінки та звільняє їхні ресурси.                                             ║
 * ║ ЗАЛЕЖНОСТІ: route-message, page.load(), callbacks Shell.                                                            ║
 * ║ ПУБЛІЧНИЙ API: createPageOutlet().                                                                 ║
 * ║ ПРИНЦИП: AbortSignal скасовує застарілу роботу.                                                    ║
 * ╚════════════════════════════════════════════════════════════════════════════════════════════════════╝
 */

import { createRouteMessage } from './route-message.js';
import { mountMaterialLoading } from '../ui/busy-overlay/busy-overlay.js';
import { yieldToPaint } from '../core/yield-to-paint.js';

export function createPageOutlet({ content, pageName, sidebar, localNavigation, onLocalTabs, onNavigate, onRouteChange, onAsideContext, onSearchEntries, onSearchContext, onHeaderActions, onFooterContent, onPageFabContext, access=null, defaultRoute='/instruments' }) {
  let activePageCleanup = null;
  let activePageController = null;
  let pageRevision = 0;
  let loading = null;
  function clearLoading(){loading?.destroy();loading=null;}

  async function displayPage(page) {
    const revision = ++pageRevision;
    activePageController?.abort();
    activePageController = null;
    clearLoading();
    activePageCleanup?.();
    activePageCleanup = null;
    onLocalTabs?.(null);
    localNavigation.replaceChildren();

    onRouteChange(page);
    onAsideContext(null);

    sidebar.setActiveRoute(page?.route ?? null);
    content.scrollTop = 0;

    if (!page) {
      content.removeAttribute('data-pg-page-type');
      pageName.textContent = 'Не знайдено';
      document.title = 'Сторінку не знайдено · Pinguin';
      content.replaceChildren(createRouteMessage(
        'Сторінку не знайдено',
        'Перевірте адресу або поверніться до таблиць.',
        () => onNavigate(defaultRoute),
      ));
      return;
    }

    content.dataset.pgPageType = page.type;
    pageName.textContent = page.title;
    document.title = page.title + ' · Pinguin';
    loading=mountMaterialLoading(content,{label:'Завантаження: '+page.title});

    const controller = new AbortController();
    activePageController = controller;

    try {
      const pageModule = await page.load();
      if (revision !== pageRevision || controller.signal.aborted) return;
      if (typeof pageModule.mount !== 'function') {
        throw new TypeError('Page is missing mount(): ' + page.id);
      }
      // Only a revealed loader needs a paint opportunity; fast routes mount immediately.
      if (loading?.isVisible()) await yieldToPaint(content.ownerDocument.defaultView,controller.signal);
      if (revision !== pageRevision || controller.signal.aborted) return;
      const cleanup = pageModule.mount(content, {
        signal: controller.signal,
        access,
        localNavigation,
        registerLocalTabs: tabs => {
          if (revision === pageRevision && !controller.signal.aborted) onLocalTabs?.(tabs);
        },
        setSearchEntries: entries => {
          if (revision === pageRevision && !controller.signal.aborted) onSearchEntries(entries);
        },
        setAsideContext: context => {
          if (revision === pageRevision && !controller.signal.aborted) onAsideContext(context);
        },
        setHeaderActions: (element, position) => {
          if (revision === pageRevision && !controller.signal.aborted) onHeaderActions?.(element, position);
        },
        setFooterContent: element => {
          if (revision === pageRevision && !controller.signal.aborted) onFooterContent?.(element);
        },
        setPageFabContext: context => {
          if (revision === pageRevision && !controller.signal.aborted) onPageFabContext?.(context);
        },
        setSearchContext: context => {
          if (revision === pageRevision && !controller.signal.aborted) onSearchContext?.(context);
        },
      });
      activePageCleanup = typeof cleanup === 'function' ? cleanup : null;
      clearLoading();
    } catch (error) {
      if (revision !== pageRevision || controller.signal.aborted) return;
      onLocalTabs?.(null);
      localNavigation.replaceChildren();
      onAsideContext(null);
      clearLoading();
      console.error('Page failed to load:', page.id, error);
      content.replaceChildren(createRouteMessage(
        'Не вдалося відкрити сторінку',
        'Спробуйте відкрити таблиці.',
        () => onNavigate(defaultRoute),
      ));
    }
  }

  function dispose() {
    pageRevision++;
    activePageController?.abort();
    clearLoading();
    activePageCleanup?.();
    activePageController = null;
    activePageCleanup = null;
    onLocalTabs?.(null);
    localNavigation.replaceChildren();
  }

  return Object.freeze({ displayPage, dispose });
}
