/**
 * utils.js — Small reusable helper functions used everywhere in the app.
 */

/**
 * Debounce: waits until the user stops calling the function for `delay` ms.
 * Used for the real-time search so we don't filter on every single keystroke.
 */
export const debounce = (fn, delay = 300) => {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), delay);
  };
};

/** Generates a unique id with a prefix, e.g. "mem_lq3k9x2a". */
export const uid = (prefix = 'id') =>
  `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

/** Escapes HTML special characters to avoid XSS when we inject text with innerHTML. */
export const escapeHtml = (value = '') =>
  String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

/** Returns "YYYY-MM-DD" for a Date (local time). */
export const toISODate = (date = new Date()) => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

/** Parses "YYYY-MM-DD" into a local Date at midnight. */
export const parseDate = (iso) => {
  if (!iso) return null;
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
};

/** Adds a number of days to an ISO date string and returns a new ISO string. */
export const addDays = (iso, days) => {
  const date = parseDate(iso);
  date.setDate(date.getDate() + days);
  return toISODate(date);
};

/** Number of whole days between two ISO dates (b - a). */
export const daysBetween = (a, b) => Math.round((parseDate(b) - parseDate(a)) / 86400000);

/** Today's date as an ISO string. */
export const today = () => toISODate(new Date());

/** Age in years from a birth date. */
export const ageFrom = (birthIso) => {
  const birth = parseDate(birthIso);
  const now = new Date();
  let age = now.getFullYear() - birth.getFullYear();
  const beforeBirthday =
    now.getMonth() < birth.getMonth() ||
    (now.getMonth() === birth.getMonth() && now.getDate() < birth.getDate());
  if (beforeBirthday) age -= 1;
  return age;
};

/** Initials for an avatar: "Youssef Alaoui" -> "YA". */
export const initials = (first = '', last = '') =>
  `${first.charAt(0)}${last.charAt(0)}`.toUpperCase();

/** Picks a stable color index for an avatar from a string. */
export const hashIndex = (str, modulo) =>
  [...str].reduce((acc, ch) => acc + ch.charCodeAt(0), 0) % modulo;

/** Converts an array of objects into a CSV string and downloads it. */
export const downloadCSV = (filename, headers, rows) => {
  const escapeCell = (cell) => {
    const text = String(cell ?? '');
    return /[",\n;]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  };
  const lines = [headers, ...rows].map((row) => row.map(escapeCell).join(','));
  // The BOM (\uFEFF) makes Excel open UTF-8 (Arabic, accents) correctly.
  const blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
};

/** Groups an array into an object of counts: countBy(items, i => i.status). */
export const countBy = (items, keyFn) =>
  items.reduce((acc, item) => {
    const key = keyFn(item);
    acc[key] = (acc[key] || 0) + 1;
    return acc;
  }, {});

/** Sums a numeric value over an array. */
export const sumBy = (items, valueFn) => items.reduce((acc, item) => acc + valueFn(item), 0);

/** Percentage change between two numbers, rounded (returns null when not computable). */
export const percentChange = (current, previous) => {
  if (!previous) return current ? 100 : null;
  return Math.round(((current - previous) / previous) * 100);
};

/** Shortcut for document.querySelector / querySelectorAll. */
export const $ = (selector, root = document) => root.querySelector(selector);
export const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

/** Creates a DOM element with attributes and children (used for small elements). */
export const createEl = (tag, attrs = {}, children = []) => {
  const el = document.createElement(tag);
  Object.entries(attrs).forEach(([key, value]) => {
    if (key === 'class') el.className = value;
    else if (key === 'text') el.textContent = value;
    else if (key === 'html') el.innerHTML = value;
    else el.setAttribute(key, value);
  });
  children.forEach((child) => el.appendChild(child));
  return el;
};
