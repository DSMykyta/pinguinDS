// V6 work/src/ui/button/button.css: shared pg-mini-button, with Etalon token bridge.
(()=>{ 'use strict'; if(window!==window.top)return;
const css=`.pg-mini-button{display:inline-grid!important;place-items:center!important;flex:0 0 32px!important;box-sizing:border-box!important;inline-size:32px!important;min-inline-size:32px!important;max-inline-size:32px!important;block-size:32px!important;min-block-size:32px!important;max-block-size:32px!important;margin:0!important;padding:0!important;border:0!important;border-radius:9999px!important;background:transparent!important;color:var(--pget-icon,#6b6b73)!important;box-shadow:none!important;font:inherit!important;line-height:1!important;cursor:pointer;transition:background-color 150ms ease,color 150ms ease,box-shadow 150ms ease,transform 110ms ease;vertical-align:middle;filter:none!important;}
.pg-mini-button > .pg-icon{inline-size:16px!important;block-size:16px!important;fill:currentColor!important;stroke:none!important;display:block!important;}
.pg-mini-button:not(:disabled):is(:hover,:focus-visible,[aria-expanded=true],[aria-pressed=true],[data-pg-state=active]){background:color-mix(in srgb,var(--pget-accent,#113855) 20%,transparent)!important;color:var(--pget-accent,#113855)!important;box-shadow:0 2px 8px var(--pget-shadow,rgba(26,29,36,.09))!important;border-color:transparent!important;}
.pg-mini-button[data-pg-tone=secondary][data-pg-appearance=soft]{background:color-mix(in srgb,#007aff 10%,transparent)!important;color:#0053a6!important;box-shadow:none!important;}
.pg-mini-button[data-pg-tone=secondary][data-pg-appearance=soft]:not(:disabled):is(:hover,:focus-visible,[aria-expanded=true],[aria-pressed=true],[data-pg-state=active]){background:color-mix(in srgb,#007aff 16%,transparent)!important;color:#0053a6!important;box-shadow:none!important;}
.pg-mini-button:active:not(:disabled){transform:scale(.98)!important;}
.pg-mini-button:focus-visible{outline:2px solid var(--pget-focus,#245677)!important;outline-offset:2px!important;}
.pg-mini-button:disabled{opacity:.38!important;cursor:not-allowed!important;}
.pg-mini-button[data-pget-embedded-value]{flex:0 0 auto!important;inline-size:auto!important;min-inline-size:32px!important;max-inline-size:112px!important;padding-inline:6px!important;justify-content:center!important;align-content:center!important;justify-items:center!important;align-items:center!important;grid-template-columns:minmax(0,1fr)!important;text-align:center!important;}
.pg-mini-button[data-pget-embedded-value]::before,.pg-mini-button[data-pget-embedded-value]::after{content:none!important;display:none!important;}
.pg-mini-button .pg-mini-value{font:560 12px/1 var(--pget-font,system-ui);font-variant-numeric:tabular-nums;}
@media(prefers-reduced-motion:reduce){.pg-mini-button,.pg-mini-button>.pg-icon{transition:none!important;}.pg-mini-button:active:not(:disabled){transform:none!important;}}`;
const mounted=new WeakSet();function mount(scope){if(mounted.has(scope))return;mounted.add(scope);const st=document.createElement('style');st.textContent=css.replaceAll('.pg-mini-button', '.pg-mini-button:not([data-pget-work-field-action])');scope.append(st);}
mount(document.head||document.documentElement);globalThis.PGETMiniButton=Object.freeze({mount});
})();
