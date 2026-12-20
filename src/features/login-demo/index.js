/**
 * ╔════════════════════════════════════════════════════════════════════════════════════╗
 * ║ PINGUIN NEXT — LOGIN DEMO                                                          ║
 * ╠════════════════════════════════════════════════════════════════════════════════════╣
 * ║ ПРИЗНАЧЕННЯ: Два спільні поля та кнопка над tertiary CloudGradient.             ║
 * ║ ЗАЛЕЖНОСТІ: createInput(), createCloudGradient(), існуючий Button CSS.         ║
 * ║ ПУБЛІЧНИЙ API: mount(host), mountLoginForm().                                                    ║
 * ║ ПРИНЦИП: Спільна форма; передача пароля тільки через callback production.             ║
 * ╚════════════════════════════════════════════════════════════════════════════════════╝
 */

import { createInput } from '../../ui/input/input.js';
import { createCloudGradient } from '../../ui/cloud-gradient/cloud-gradient.js';
import { createPasswordInput } from '../../ui/input/password-input.js';
import { showToast } from '../../ui/toast/toast.js';
import { mountButtonSpringPress } from '../../ui/button/button.js';
import './login-demo.css';

export function mountLoginForm(host, { authenticate, label = 'Вхід', componentTitle, successMessage } = {}) {
  const page = document.createElement('section');
  page.className = 'pg-login-demo pg-scrollbar';
  page.dataset.pgScrollbarPrimary = '';
  page.dataset.pgModule = 'login-demo';
  const scene = document.createElement('div');
  scene.className = 'pg-login-demo__scene';
  const cloud = createCloudGradient({ tone: 'tertiary' });
  cloud.element.classList.add('pg-login-demo__cloud');

  const form = document.createElement('form');
  form.className = 'pg-login-demo__form';
  form.noValidate = true;
  form.setAttribute('aria-label', label);
  const login = createInput({
    id: 'pg-login-demo-username', label: 'Логін',
    name: 'username', autocomplete: 'username', required: true,
    labelPresentation: 'sr-only', placeholder: 'Логін',
    errorPresentation: 'placeholder',
  });
  const password = createPasswordInput({
    id: 'pg-login-demo-password', label: 'Пароль',
    name: 'password', autocomplete: 'current-password', required: true,
    labelPresentation: 'sr-only', placeholder: 'Пароль',
    errorPresentation: 'placeholder',
  });
  const button = document.createElement('button');
  button.className = 'pg-button pg-button--primary pg-login-demo__submit';
  button.type = 'submit';
  button.dataset.pgAction = 'login-demo-submit';
  button.textContent = 'Увійти';
  const status = document.createElement('p');
  status.className = 'pg-login-demo__status';
  status.setAttribute('role', 'status');
  status.hidden = true;

  const events = new AbortController();
  function clearStatus() { status.hidden = true; status.textContent = ''; }
  login.input.addEventListener('input', () => {
    login.setError(''); clearStatus();
  }, { signal: events.signal });
  password.input.addEventListener('input', () => {
    password.setError(''); clearStatus();
  }, { signal: events.signal });
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (button.disabled) return;
    clearStatus();
    const hasLogin = Boolean(login.getValue().trim());
    const hasPassword = Boolean(password.getValue());
    login.setError(hasLogin ? '' : 'Вкажіть логін');
    password.setError(hasPassword ? '' : 'Вкажіть пароль');
    if (!hasLogin) { login.focus(); return; }
    if (!hasPassword) { password.focus(); return; }
    if (successMessage && !authenticate) {
      status.textContent = successMessage;
      status.hidden = false;
      return;
    }
    button.disabled = true;
    try {
      await authenticate(login.getValue().trim(), password.getValue());
    } catch (error) {
      if (events.signal.aborted) return;
      password.setValue('');
      status.textContent = error.message;
      status.hidden = false;
      showToast(error.message, { type: 'error' });
      password.focus();
    } finally {
      if (!events.signal.aborted) button.disabled = false;
    }
  }, { signal: events.signal });

  if (componentTitle) {
    const caption = document.createElement('p');
    caption.className = 'pg-login-demo__component-title';
    caption.textContent = componentTitle;
    form.append(caption);
  }
  form.append(login.element, password.element, button, status);
  scene.append(cloud.element, form);
  page.append(scene);
  host.replaceChildren(page);
  cloud.mount();
  const unmountSpringPress = mountButtonSpringPress(button);

  return () => {
    events.abort();
    unmountSpringPress();
    cloud.destroy();
    login.destroy();
    password.destroy();
    host.replaceChildren();
  };
}

export function mount(host) {
  return mountLoginForm(host, {
    label:'Демонстрація входу',
    componentTitle:'Логін — createInput() · Пароль — createPasswordInput() · Увійти — pg-button · Хмара — createCloudGradient()',
    successMessage:'Демонстрація: форму заповнено. Справжній вхід не виконується.',
  });
}
