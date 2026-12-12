/**
 * ╔ PINGUIN NEXT — AUTHENTICATED RELEASE
 * ╠ ПРИЗНАЧЕННЯ: Монтує робочий Shell лише після підтвердженої сесії.
 * ║ ЗАЛЕЖНОСТІ: Page Registry, Shell, погоджена форма входу, Auth API.
 * ║ ПУБЛІЧНИЙ API: mountReleaseApp().
 * ║ ПРИНЦИП: Сервер перевіряє сесію, клієнт не зберігає токени.
 * ╚
 */
import { accessForRole } from '../core/access-policy.js';
import { requestAuth as request } from '../core/auth-api.js';
import { createRoleBadge } from '../features/account/role-badge.js';
import { pageRegistry, registryForRole, normalizePathname } from './page-registry.js';
import { loadPreferences } from '../core/preferences.js';
import { applyTheme } from '../core/theme.js';
import { mountShell } from '../shell/shell.js';
import { mountLoginForm } from '../features/login-demo/index.js';
import { showAccountDialog } from '../features/account/account-dialog.js';
import { withButtonLoading } from '../ui/button/button.js';
import { showToast } from '../ui/toast/toast.js';
import { mountMaterialLoading } from '../ui/busy-overlay/busy-overlay.js';

const LOG_IN = '/login';
export function mountReleaseApp(host,{localWork=false}={}) {
  let cleanup = () => {}, disposed = false, rechecking = false, loggedIn = false;
  const home = pageRegistry.getNavigation()[0].route;
  let destination = normalizePathname(location.pathname)==='/users' ? '/users' : pageRegistry.resolve(location.pathname)?.route ?? home;
  let currentUser=null;
  function rememberLocal(active){if(localWork)try{if(active)sessionStorage.setItem('pg:local-sign-in','1');else sessionStorage.removeItem('pg:local-sign-in');}catch{}}
  const replace = path => history.replaceState(null,'',path);
  function showLogin() {
    if (disposed) return;
    loggedIn=false;
    currentUser=null;
    cleanup();
    replace(LOG_IN);
    document.title='Вхід · Pinguin';
    let storage=null;
    try { storage=window.localStorage; } catch { /* Theme still follows the system. */ }
    const preferences=loadPreferences(storage);
    const systemColor=window.matchMedia('(prefers-color-scheme: dark)');
    const syncTheme=()=>applyTheme(document.documentElement,preferences.theme,systemColor.matches);
    syncTheme();
    systemColor.addEventListener('change',syncTheme);
    // Authentication has no workspace chrome. Mount the already approved
    // form directly; the Shell is created only after successful login.
    const disposeForm=mountLoginForm(host,{authenticate:async(username,password)=>{
      const result=await request('login',{username,password});
      if (!result.user?.id) throw new Error('Сервер не підтвердив вхід.');
      showWorkspace(result.user);
    }});
    cleanup=()=>{
      systemColor.removeEventListener('change',syncTheme);
      disposeForm();
    };
  }
  async function logout() {
    try { await request('logout'); rememberLocal(false); if(localWork)location.assign(home);else showLogin(); }
    catch { showToast('Не вдалося завершити сесію. Повторіть дію.',{type:'error'}); }
  }
  async function openAccount(button,setName) {
    if (disposed || !loggedIn || button.disabled) return;
    try {
      const result = await withButtonLoading(button, () => request('verify'));
      if (disposed || !loggedIn || !button.isConnected) return;
      if (!result.user?.id) throw new Error('Invalid profile');
      await showAccountDialog(result.user,{onSaved:user=>{if(disposed||!loggedIn)return;currentUser=user;setName?.(user.display_name||user.username);}});
    } catch (error) {
      if (disposed || !loggedIn || !button.isConnected) return;
      if (error.status === 401) {
        destination = registryForRole(currentUser?.role).resolve(location.pathname)?.route ?? home;
        showLogin();
      } else {
        showToast('Не вдалося завантажити кабінет. Повторіть дію.', {type:'error'});
      }
    }
  }
  function showWorkspace(user) {
    if (disposed) return;
    cleanup();
    loggedIn=true;
    currentUser=user;
    rememberLocal(true);
    const registry=registryForRole(user.role);
    replace(registry.resolve(destination)?.route??registry.getNavigation()[0].route);
    cleanup=mountShell(host,{registry,access:accessForRole(user.role),onLogout:logout,onAccount:openAccount,accountName:user.display_name || user.username || '',accountRoleBadge:createRoleBadge(user.role)});
  }
  async function check() {
    if (disposed||rechecking) return;
    rechecking=true;
    try {
      const result=await request('verify');
      if (!result.user?.id) throw new Error('Invalid session');
      if (!loggedIn) showWorkspace(result.user);
      else if(currentUser?.role!==result.user.role||currentUser?.id!==result.user.id){destination=normalizePathname(location.pathname);showWorkspace(result.user);}
    } catch(error) {
      if (loggedIn && error.status===401) { destination=pageRegistry.resolve(location.pathname)?.route??home; showLogin(); }
      else if (!loggedIn) showLogin();
    } finally { rechecking=false; }
  }
  const onFocus=()=>{if(loggedIn)void check();};
  const sessionHeartbeat=window.setInterval(onFocus,30000);
  const onBack=()=>{if(!loggedIn&&location.pathname!==LOG_IN){replace(LOG_IN);showLogin();}};
  window.addEventListener('focus',onFocus);
  window.addEventListener('popstate',onBack);
  // A restored session may need a network round trip before Shell exists.
  let storage=null;
  try{storage=window.localStorage;}catch{}
  applyTheme(document.documentElement,loadPreferences(storage).theme,window.matchMedia('(prefers-color-scheme: dark)').matches);
  const initialLoading=mountMaterialLoading(host,{label:'Перевірка сесії'});
  cleanup=()=>initialLoading.destroy();
  void check();
  return ()=>{disposed=true;window.clearInterval(sessionHeartbeat);cleanup();window.removeEventListener('focus',onFocus);window.removeEventListener('popstate',onBack);};
}
