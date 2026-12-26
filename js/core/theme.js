/**
 * theme.js — Dark / light mode (bonus feature), saved in localStorage.
 * The CSS reads the data-theme attribute on <html> to switch colors.
 */
import { Storage } from './storage.js';

const listeners = [];

export const Theme = {
  get current() {
    return document.documentElement.dataset.theme || 'dark';
  },

  init() {
    const saved = Storage.get('theme', 'dark');
    document.documentElement.dataset.theme = saved;
  },

  toggle() {
    const next = this.current === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    Storage.set('theme', next);
    listeners.forEach((callback) => callback(next));
  },

  onChange(callback) {
    listeners.push(callback);
  },

  /** Reads a CSS variable (used to give the charts the right colors). */
  cssVar(name) {
    return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  },
};

/** Wires every .js-theme-toggle button of the page. */
export const bindThemeToggles = (root = document) => {
  root.querySelectorAll('.js-theme-toggle').forEach((button) => {
    button.addEventListener('click', () => Theme.toggle());
  });
};
