/**
 * ╔ PINGUIN NEXT — ACCESS POLICY
 * ╠ ПРИЗНАЧЕННЯ: Єдина політика ролей для робочих дій і посилань на Sheets.
 * ║ ЗАЛЕЖНОСТІ: URL, підтверджена роль сесії.
 * ║ ПУБЛІЧНИЙ API: canMutate(), accessForRole(), canOpenSource().
 * ║ ПРИНЦИП: Viewer читає спільні дані, локальні інструменти доступні; сервер перевіряє мутації.
 * ╚
 */
export const canMutate=role=>role==='admin'||role==='editor';
export function accessForRole(role){
  return Object.freeze({readOnly:role==='viewer',canEdit:canMutate(role),canOpenSheets:canMutate(role)});
}
export function canOpenSource(value,access){
  if(access?.canOpenSheets!==false)return true;
  try{
    const url=new URL(value);
    const host=url.hostname.toLowerCase().replace(/\.$/,'');
    const path=decodeURIComponent(url.pathname).toLowerCase();
    return !(host==='sheets.google.com'||host==='spreadsheets.google.com'||host==='sheets.googleapis.com'||
      host==='docs.google.com'&&/(?:^|\/)spreadsheets(?:\/|$)/.test(path));
  }catch{return false;}
}
