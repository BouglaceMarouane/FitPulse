/**
 * i18n.js — Internationalisation (French, Arabic, English).
 *
 * - t('members.title') returns the text in the current language.
 * - Static HTML texts use attributes: data-i18n, data-i18n-placeholder, data-i18n-title,
 *   data-i18n-aria (aria-label).
 * - The language is saved in localStorage; Arabic switches the page to right-to-left.
 */
import { Storage } from './storage.js';
import fr from '../i18n/fr.js';
import en from '../i18n/en.js';
import ar from '../i18n/ar.js';

const DICTIONARIES = { fr, en, ar };
const LOCALES = { fr: 'fr-FR', en: 'en-GB', ar: 'ar-MA' };

class I18n {
  constructor() {
    this.lang = Storage.get('lang', 'fr'); // French is the default language
    if (!DICTIONARIES[this.lang]) this.lang = 'fr';
    this.listeners = [];
  }

  get locale() {
    return LOCALES[this.lang];
  }

  get isRTL() {
    return this.lang === 'ar';
  }

  /** Finds a key like "members.fields.email" inside the dictionary. */
  t(key, params = {}) {
    const find = (dict) => key.split('.').reduce((obj, part) => obj?.[part], dict);
    let text = find(DICTIONARIES[this.lang]) ?? find(DICTIONARIES.fr) ?? key;
    if (typeof text !== 'string') return key;
    // Replace {placeholders} with values: t('x', { count: 3 })
    Object.entries(params).forEach(([name, value]) => {
      text = text.replaceAll(`{${name}}`, value);
    });
    return text;
  }

  /** Returns a non-string value (e.g. an array of words) from the dictionary. */
  list(key) {
    const value = key.split('.').reduce((obj, part) => obj?.[part], DICTIONARIES[this.lang]);
    return Array.isArray(value) ? value : [];
  }

  setLanguage(lang) {
    if (!DICTIONARIES[lang] || lang === this.lang) return;
    this.lang = lang;
    Storage.set('lang', lang);
    this.apply();
    this.listeners.forEach((callback) => callback(lang));
  }

  /** Called when the language changes (pages use it to re-render). */
  onChange(callback) {
    this.listeners.push(callback);
  }

  /** Updates <html lang/dir> and every element that has a data-i18n attribute. */
  apply(root = document) {
    document.documentElement.lang = this.lang;
    document.documentElement.dir = this.isRTL ? 'rtl' : 'ltr';
    root.querySelectorAll('[data-i18n]').forEach((el) => {
      el.textContent = this.t(el.dataset.i18n);
    });
    root.querySelectorAll('[data-i18n-placeholder]').forEach((el) => {
      el.placeholder = this.t(el.dataset.i18nPlaceholder);
    });
    root.querySelectorAll('[data-i18n-title]').forEach((el) => {
      el.title = this.t(el.dataset.i18nTitle);
    });
    root.querySelectorAll('[data-i18n-aria]').forEach((el) => {
      el.setAttribute('aria-label', this.t(el.dataset.i18nAria));
    });
    const titleKey = document.body?.dataset.titleKey;
    if (titleKey) document.title = `${this.t(titleKey)} · FitPulse`;
  }

  // ---------- Formatting helpers (dates, numbers, money) ----------

  formatDate(iso, options = { day: '2-digit', month: 'short', year: 'numeric' }) {
    if (!iso) return '—';
    const [y, m, d] = iso.split('-').map(Number);
    return new Intl.DateTimeFormat(this.locale, options).format(new Date(y, m - 1, d));
  }

  formatNumber(value, options = {}) {
    // French uses a "narrow" space (U+202F) as thousands separator: we replace it with a
    // normal non-breaking space because some fonts display it as nothing ("27862").
    return new Intl.NumberFormat(this.locale, { numberingSystem: 'latn', ...options })
      .format(value)
      .replace(/\u202f/g, '\u00a0');
  }

  formatMoney(value) {
    return `${this.formatNumber(Math.round(value))} ${this.t('common.currency')}`;
  }

  /** Translates an option value: option('status', 'active') -> "Actif". */
  option(group, value) {
    return this.t(`options.${group}.${value}`);
  }
}

export const i18n = new I18n();
export const t = (key, params) => i18n.t(key, params);
