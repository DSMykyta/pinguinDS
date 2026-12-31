// Etalon uses BaguetteBox: one persistent #baguetteBox-overlay appended to body.
// A dialog.showModal() is in the browser's top layer; a body-level z-index cannot
// paint above it or receive focus. Keep the ORIGINAL gallery inside the foremost
// product dialog and promote it to the top layer only while it is being shown.
(() => {
  'use strict';
  function create(document) {
    const state = {gallery:null, home:null, editor:null, observer:null, ownedPopover:false, promoted:false};
    const galleryId = 'baguetteBox-overlay';
    function visible(node) {
      // BaguetteBox shows display:block, then sets .visible 50ms later.
      // Its exit animation removes .visible 500ms before display:none.
      return !!node && node.style.display !== 'none' &&
        (node.style.display === 'block' || node.classList.contains('visible'));
    }
    function demote() {
      const node=state.gallery;
      if (!node || !state.ownedPopover) return;
      if (state.promoted) {
        try { if (node.matches(':popover-open')) node.hidePopover(); } catch {}
      }
      if (node.getAttribute('popover') === 'manual') node.removeAttribute('popover');
      state.ownedPopover=false;
      state.promoted=false;
    }
    function promote() {
      const node=state.gallery;
      if (!node || typeof node.showPopover !== 'function' || node.hasAttribute('popover')) return;
      // Leave native gallery classes, inline opacity/background, display and
      // event handlers untouched. In older browsers fixed positioning is the fallback.
      node.setAttribute('popover','manual');
      state.ownedPopover=true;
      try { node.showPopover(); state.promoted=true; }
      catch { demote(); }
    }
    function restore() {
      const node=state.gallery;
      if (!node || (!node.hasAttribute('data-pget-photo-layer') && !state.ownedPopover)) return;
      demote();
      node.removeAttribute('data-pget-photo-layer');
      const home=state.home;
      if (home?.parent?.isConnected) {
        if (node.parentElement !== home.parent) {
          const before=home.next?.parentElement===home.parent?home.next:null;
          home.parent.insertBefore(node,before);
        }
      } else if (node.parentElement!==document.body) document.body.append(node);
    }
    function updatePresentation() {
      const node=state.gallery, editor=state.editor;
      if (!node || !editor?.isConnected || !editor.open || node.parentElement !== editor) return;
      if (visible(node)) {
        promote();
        // If the gallery was created and shown before the observer could move it
        // into the modal, restore its native keyboard/focus navigation here.
        if (!node.contains(document.activeElement)) {
          const previous=node.querySelector('#previous-button');
          const target=previous && previous.style.display!=='none'?previous:node.querySelector('#close-button');
          target?.focus?.({preventScroll:true});
        }
      } else demote();
    }
    function sync(editor) {
      state.editor=editor?.isConnected && editor.open?editor:null;
      const located=document.getElementById(galleryId);
      // A parent dialog may have been removed by Etalon during a native callback:
      // retain the original gallery reference so it can be restored, even detached.
      // Prefer a replacement only if Etalon really created a different gallery.
      if (located && located!==state.gallery) {
        if(state.gallery){
          demote();
          state.gallery.removeAttribute('data-pget-photo-layer');
          state.observer?.disconnect();
        }
        state.gallery=located;
        state.home={parent:located.parentElement,next:located.nextElementSibling};
        state.observer=new MutationObserver(updatePresentation);
        state.observer.observe(located,{attributes:true,attributeFilter:['style','class']});
      }
      // BaguetteBox.destroy() removes the overlay itself; never resurrect a
      // destroyed gallery. A disconnected parent dialog is different: its
      // original child still has a parent and must be returned to the document.
      if (!located && state.gallery && !state.gallery.parentElement) {
        demote();state.observer?.disconnect();
        state.gallery=null;state.home=null;state.observer=null;
      }
      if (!state.gallery) return;
      if (!state.editor) { restore(); return; }
      if (state.gallery.parentElement!==state.editor) {
        // Record the exact location at adoption, in case the native site moved
        // the gallery between closing and reopening a product.
        if (!state.gallery.hasAttribute('data-pget-photo-layer')) state.home={parent:state.gallery.parentElement,next:state.gallery.nextElementSibling};
        demote();
        state.editor.append(state.gallery);
      }
      if (!state.gallery.hasAttribute('data-pget-photo-layer')) state.gallery.setAttribute('data-pget-photo-layer','');
      updatePresentation();
    }
    function isOpen(editor) { return state.editor===editor && editor?.contains(state.gallery) && visible(state.gallery); }
    return Object.freeze({
      sync, isOpen,
      close(editor) {
        if (!isOpen(editor)) return false;
        state.gallery.querySelector('#close-button')?.click();
        return true;
      },
    });
  }
  globalThis.PGETPhotoLayer=Object.freeze({create});
})();
