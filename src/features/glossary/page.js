/**
 * ╔════════════════════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — GLOSSARY PAGE                                                                    ║
 * ╠════════════════════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Композиція незалежних глосаріїв.                                           ║
 * ║ ЗАЛЕЖНОСТІ: Shared Tabs, Glossary, Serving Forms, E-additives.                                                          ║
 * ║ ПУБЛІЧНИЙ API: mount(host, context).                                                               ║
 * ║ ПРИНЦИП: Спільний Shell і локальна навігація, без демонстрацій.                                    ║
 * ╚════════════════════════════════════════════════════════════════════════════════════════════════════╝
 */

import { createTabs } from '../../ui/tabs/tabs.js';
import { TABS } from './manifest.js';
import { createGlossaryView } from './index.js';
import { createEAdditivesView } from '../e-additives/index.js';
import { createServingFormsView } from '../serving-forms/index.js';

export function mount(host, { localNavigation, registerLocalTabs, setAsideContext, setSearchEntries, setSearchContext, setHeaderActions, setFooterContent, setPageFabContext, access }) {
  let active = null;
  const glossary = createGlossaryView({access,onAvailabilityChange(){
    if(active==='glossary')syncCollectionContext(glossary);
  }});
  const forms = createServingFormsView({access,onAvailabilityChange(){
    if(active==='serving-forms')syncCollectionContext(forms);
  }});
  const additives = createEAdditivesView({access,onAvailabilityChange(){
    if(active==='e-additives')syncCollectionContext(additives);
  }});
  function syncCollectionContext(collection){
    const available=collection.isAvailable();
    setAsideContext(available?collection.getAsideContext():{unavailable:true,links:[]});
    setHeaderActions(available?collection.headerActions:null,'after-search');
    setSearchContext(available?collection.getSearchContext():false);
    setFooterContent(available?collection.footerContent:null);
    setPageFabContext(available?collection.getPageFabContext():null);
  }
  const views = {
    glossary,
    'serving-forms': forms,
    'e-additives': additives,
  };
  const tabs = createTabs({
    idPrefix: 'pg-glossary',
    label: 'Глосарій',
    navHost: localNavigation,
    items: TABS.map(tab => ({ ...tab, content: views[tab.id].element })),
    onChange: id => {
      active = id;
      const view = views[id];
      if (id === 'glossary') view.render();
      syncCollectionContext(view);
      if (id !== 'glossary') void view.load();
    },
  });
  registerLocalTabs(tabs);
  setSearchEntries([]);
  host.replaceChildren(tabs.element);
  return () => {
    setHeaderActions(null);
    setFooterContent(null);
    setPageFabContext(null);
    setSearchContext(null);
    active = null;
    glossary.destroy();
    forms.destroy();
    additives.destroy();
    tabs.destroy();
    host.replaceChildren();
  };
}
