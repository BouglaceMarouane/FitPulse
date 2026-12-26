/**
 * login.js — Login page: form validation, authentication, demo accounts.
 */
import { Auth } from '../core/auth.js';
import { i18n, t } from '../core/i18n.js';
import { Theme, bindThemeToggles } from '../core/theme.js';
import { toast, registerServiceWorker } from '../core/ui.js';
import { validateField } from '../core/validator.js';
import { mountLangSwitchers } from '../components/LangSwitcher.js';
import { $, $$ } from '../core/utils.js';

Theme.init();

// Already connected? Go directly to the dashboard.
if (Auth.isLoggedIn()) window.location.replace('app.html#/dashboard');

i18n.apply();
bindThemeToggles();
registerServiceWorker();

const form = $('#login-form');
const alertBox = $('#login-alert');
const rules = {
  email: { name: 'email', type: 'email', required: true },
  password: { name: 'password', required: true, minLength: 6 },
};

const showError = (name, message) => {
  const input = form.elements[name];
  const wrapper = input.closest('.field');
  wrapper.classList.toggle('has-error', Boolean(message));
  input.setAttribute('aria-invalid', message ? 'true' : 'false');
  $(`#${name}-error`).textContent = message;
};

const validate = (name) => {
  const message = validateField(rules[name], form.elements[name].value);
  showError(name, message);
  return !message;
};

// Validate a field when the user leaves it, then live while typing
Object.keys(rules).forEach((name) => {
  const input = form.elements[name];
  input.addEventListener('blur', () => validate(name));
  input.addEventListener('input', () => {
    alertBox.hidden = true;
    if (input.closest('.field').classList.contains('has-error')) validate(name);
  });
});

form.addEventListener('submit', (event) => {
  event.preventDefault();
  const emailOk = validate('email');
  const passwordOk = validate('password');
  if (!emailOk || !passwordOk) return;

  const session = Auth.login(form.elements.email.value, form.elements.password.value);
  if (!session) {
    alertBox.hidden = false;
    form.classList.add('shake');
    setTimeout(() => form.classList.remove('shake'), 400);
    return;
  }

  toast(t('auth.welcome', { name: session.name }));
  setTimeout(() => window.location.replace('app.html#/dashboard'), 700);
});

// Show / hide the password
$('#toggle-password').addEventListener('click', (event) => {
  const button = event.currentTarget;
  const input = form.elements.password;
  const visible = input.type === 'text';
  input.type = visible ? 'password' : 'text';
  button.setAttribute('aria-pressed', String(!visible));
  button.querySelector('i').className = `bi ${visible ? 'bi-eye' : 'bi-eye-slash'}`;
});

// Demo accounts: one click fills the form
$$('.demo__item').forEach((button) => {
  button.addEventListener('click', () => {
    form.elements.email.value = button.dataset.email;
    form.elements.password.value = button.dataset.password;
    ['email', 'password'].forEach(validate);
    alertBox.hidden = true;
    form.querySelector('[type="submit"]').focus();
  });
});

// Language selector
mountLangSwitchers();
i18n.onChange(() => {
  // Re-translate the error messages already displayed
  Object.keys(rules).forEach((name) => {
    if (form.elements[name].closest('.field').classList.contains('has-error')) validate(name);
  });
});
