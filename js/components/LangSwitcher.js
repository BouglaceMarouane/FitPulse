/**
 * LangSwitcher.js — Custom language selector (replaces the native <select>).
 * Button with a flag + menu of the 3 languages. Accessible: aria roles,
 * keyboard navigation (arrows, Enter, Escape) and closes when clicking outside.
 */
import { i18n, t } from '../core/i18n.js';

let flagId = 0;

/** Small SVG flags (drawn in code: no image file needed). */
const FLAGS = {
  fr: () => `<svg viewBox="0 0 3 2" aria-hidden="true"><rect width="1" height="2" fill="#002654"/><rect x="1" width="1" height="2" fill="#fff"/><rect x="2" width="1" height="2" fill="#ce1126"/></svg>`,
  en: () => {
    const id = `uk${flagId += 1}`;
    return `<svg viewBox="0 0 60 30" aria-hidden="true"><clipPath id="${id}"><path d="M30,15 h30 v15 z v15 h-30 z h-30 v-15 z v-15 h30 z"/></clipPath><rect width="60" height="30" fill="#012169"/><path d="M0,0 L60,30 M60,0 L0,30" stroke="#fff" stroke-width="6"/><path d="M0,0 L60,30 M60,0 L0,30" clip-path="url(#${id})" stroke="#c8102e" stroke-width="4"/><path d="M30,0 v30 M0,15 h60" stroke="#fff" stroke-width="10"/><path d="M30,0 v30 M0,15 h60" stroke="#c8102e" stroke-width="6"/></svg>`;
  },
  ar: () => `<svg viewBox="0 0 30 20" aria-hidden="true"><rect width="30" height="20" fill="#c1272d"/><path d="M15 6.3 L17.35 13.54 L11.2 9.06 L18.8 9.06 L12.65 13.54 Z" fill="none" stroke="#006233" stroke-width="0.9" stroke-linejoin="round"/></svg>`,
};

const LANGUAGES = [
  { code: 'fr', label: 'Français', short: 'FR' },
  { code: 'en', label: 'English', short: 'EN' },
  { code: 'ar', label: 'العربية', short: 'AR' },
];

export class LangSwitcher {
  constructor(container) {
    this.container = container;
    this.isOpen = false;
    this.render();
    this.bindEvents();
    i18n.onChange(() => this.render());
  }

  render() {
    const current = LANGUAGES.find((l) => l.code === i18n.lang);
    const menuId = `lang-menu-${Math.random().toString(36).slice(2, 7)}`;
    this.container.innerHTML = `
      <button type="button" class="lang-switch__btn" aria-haspopup="listbox" aria-expanded="false"
        aria-controls="${menuId}" aria-label="${t('common.language')} : ${current.label}">
        <span class="lang-switch__flag">${FLAGS[current.code]()}</span>
        <span class="lang-switch__code">${current.short}</span>
        <i class="bi bi-chevron-down lang-switch__chevron"></i>
      </button>
      <ul class="lang-switch__menu" id="${menuId}" role="listbox" aria-label="${t('common.language')}">
        ${LANGUAGES.map((lang) => `
          <li role="option" class="lang-switch__option${lang.code === current.code ? ' is-active' : ''}"
            data-lang="${lang.code}" aria-selected="${lang.code === current.code}" tabindex="-1">
            <span class="lang-switch__flag">${FLAGS[lang.code]()}</span>
            <span class="lang-switch__label" lang="${lang.code}">${lang.label}</span>
            <span class="lang-switch__short">${lang.short}</span>
            <i class="bi bi-check-lg lang-switch__check"></i>
          </li>`).join('')}
      </ul>`;
    this.button = this.container.querySelector('.lang-switch__btn');
    this.options = [...this.container.querySelectorAll('.lang-switch__option')];
    this.isOpen = false;
    this.container.classList.remove('is-open');
  }

  bindEvents() {
    // One listener on the container (event delegation) for the button and the options
    this.container.addEventListener('click', (event) => {
      const option = event.target.closest('[data-lang]');
      if (option) this.select(option.dataset.lang);
      else if (event.target.closest('.lang-switch__btn')) this.toggle();
    });

    this.container.addEventListener('keydown', (event) => this.handleKeys(event));

    document.addEventListener('click', (event) => {
      if (this.isOpen && !this.container.contains(event.target)) this.close();
    });
  }

  handleKeys(event) {
    const index = this.options.indexOf(document.activeElement);
    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault();
        if (!this.isOpen) this.open();
        else this.focusOption(index + 1);
        break;
      case 'ArrowUp':
        event.preventDefault();
        if (!this.isOpen) this.open();
        else this.focusOption(index - 1);
        break;
      case 'Enter':
      case ' ':
        if (index >= 0) {
          event.preventDefault();
          this.select(this.options[index].dataset.lang);
        }
        break;
      case 'Escape':
        if (this.isOpen) {
          event.stopPropagation();
          this.close();
          this.button.focus();
        }
        break;
      case 'Tab':
        this.close();
        break;
      default:
    }
  }

  focusOption(index) {
    const count = this.options.length;
    this.options[(index + count) % count].focus();
  }

  open() {
    this.isOpen = true;
    this.container.classList.add('is-open');
    this.button.setAttribute('aria-expanded', 'true');
    // Wait for the next frame: the menu must be visible before it can receive the focus
    const active = Math.max(0, this.options.findIndex((o) => o.classList.contains('is-active')));
    requestAnimationFrame(() => this.focusOption(active));
  }

  close() {
    this.isOpen = false;
    this.container.classList.remove('is-open');
    this.button.setAttribute('aria-expanded', 'false');
  }

  toggle() {
    if (this.isOpen) this.close();
    else this.open();
  }

  select(lang) {
    this.close();
    if (lang !== i18n.lang) i18n.setLanguage(lang); // re-renders through onChange
    this.container.querySelector('.lang-switch__btn').focus();
  }
}

/** Creates a switcher in every [data-lang-switch] element of the page. */
export const mountLangSwitchers = () =>
  document.querySelectorAll('[data-lang-switch]').forEach((el) => new LangSwitcher(el));
