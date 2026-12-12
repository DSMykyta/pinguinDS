/**
 * ╔ PINGUIN NEXT — ACCOUNT SESSION
 * ╠ ПРИЗНАЧЕННЯ: Перевіряє JWT та актуальний статус чинного акаунта.
 * ║ ЗАЛЕЖНОСТІ: jsonwebtoken, Users, чинний JWT_SECRET.
 * ║ ПУБЛІЧНИЙ API: createSession(), session.
 * ║ ПРИНЦИП: Секрет і токени залишаються на сервері; Secure HttpOnly cookies.
 * ╚
 */
import jwt from 'jsonwebtoken';
import { createAccounts } from './accounts.js';

const accessCookie = '__Host-pg-access', refreshCookie = '__Host-pg-refresh';
const accessAge = 8 * 60 * 60, refreshAge = 30 * 24 * 60 * 60;
const cookie = (name, value, age) => name + '=' + value + '; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=' + age;
const readCookies = req => Object.fromEntries(String(req.headers?.cookie ?? '').split(';').map(part => {
  const [name, ...value] = part.trim().split('=');
  return [name, value.join('=')];
}));
const profile = ({id, username, role, display_name, avatar}) => ({id, username, role, display_name, avatar});
export function createSession({environment=process.env, accounts=createAccounts({environment})}={}) {
  const secret = () => {
    const value = environment.JWT_SECRET;
    if (typeof value !== 'string' || !value.trim()) throw new Error('JWT not configured');
    return value;
  };
  function issue(account, type, maxAge) {
    return jwt.sign({ id: account.id, username: account.username, role: account.role, authVersion: account.authVersion, type },
      secret(), { algorithm: 'HS256', expiresIn: maxAge, issuer: 'pinguin-v6', audience: 'pinguin-v6' });
  }
  function verify(token, type) {
    if (!token) return null;
    const key = secret();
    try {
      const decoded = jwt.verify(token, key, { algorithms: ['HS256'], issuer: 'pinguin-v6', audience: 'pinguin-v6' });
      return decoded?.type === type ? decoded : null;
    } catch { return null; }
  }
  return Object.freeze({
    async login(username, password, res) {
      secret();
      const authenticated = await accounts.login(username, password);
      if (!authenticated) return null;
      // Only explicit credential login, never a cookie verification or refresh.
      const account = await accounts.recordLogin(authenticated);
      res.setHeader('Set-Cookie', [
        cookie(accessCookie, issue(account,'access',accessAge),accessAge),
        cookie(refreshCookie, issue(account,'refresh',refreshAge),refreshAge),
      ]);
      return profile(account);
    },
    async read(req, res) {
      const cookies = readCookies(req);
      const access = verify(cookies[accessCookie], 'access');
      const claims = access ?? verify(cookies[refreshCookie], 'refresh');
      if (!claims) return null;
      const account = await accounts.resolve(claims);
      if (!account) return null;
      if (!access) res.setHeader('Set-Cookie', cookie(accessCookie,issue(account,'access',accessAge),accessAge));
      return profile(account);
    },
    clear(res) {
      res.setHeader('Set-Cookie', [cookie(accessCookie,'',0),cookie(refreshCookie,'',0)]);
    },
  });
}
export const session = createSession();
