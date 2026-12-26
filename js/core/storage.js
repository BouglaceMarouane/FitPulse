/**
 * storage.js — Data layer of the application.
 *
 * - Storage: a tiny wrapper around localStorage (JSON.parse / JSON.stringify + try/catch).
 * - Repository: one class per entity (members, coaches...) that implements the CRUD
 *   operations. Initial data is loaded with fetch() from a JSON file, then everything
 *   lives in localStorage (hybrid strategy recommended in the project brief).
 */
import { uid, addDays, daysBetween, today } from './utils.js';

const PREFIX = 'fitpulse_';

export class Storage {
  static get(key, fallback = null) {
    try {
      const raw = localStorage.getItem(PREFIX + key);
      return raw === null ? fallback : JSON.parse(raw);
    } catch (error) {
      console.error(`Storage: cannot read "${key}"`, error);
      return fallback;
    }
  }

  static set(key, value) {
    try {
      localStorage.setItem(PREFIX + key, JSON.stringify(value));
      return true;
    } catch (error) {
      console.error(`Storage: cannot write "${key}"`, error);
      return false;
    }
  }

  static remove(key) {
    localStorage.removeItem(PREFIX + key);
  }
}

export class Repository {
  /**
   * @param {string} name        entity name, also the localStorage key and JSON file name
   * @param {string} idPrefix    prefix used for new ids (e.g. "mem")
   * @param {string[]} dateFields fields holding dates — they are shifted so the demo data
   *                              always looks "recent", whatever day the app is opened.
   */
  constructor(name, idPrefix, dateFields = []) {
    this.name = name;
    this.idPrefix = idPrefix;
    this.dateFields = dateFields;
    this.items = [];
  }

  /** Loads data from localStorage, or from the JSON seed file the first time. */
  async init() {
    const saved = Storage.get(this.name);
    if (Array.isArray(saved)) {
      this.items = saved;
      return this.items;
    }
    this.items = await this.loadSeed();
    this.save();
    return this.items;
  }

  /** Fetches the JSON seed file (async/await + try/catch + Promise). */
  async loadSeed() {
    try {
      const response = await fetch(`data/${this.name}.json`);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const { referenceDate, items } = await response.json();
      // Move every date so that "referenceDate" in the file becomes today's date.
      const shift = daysBetween(referenceDate, today());
      return items.map((item) => this.shiftDates(item, shift));
    } catch (error) {
      console.error(`Repository "${this.name}": seed loading failed`, error);
      return [];
    }
  }

  shiftDates(item, shift) {
    if (!shift) return item;
    const copy = { ...item };
    this.dateFields.forEach((field) => {
      if (copy[field]) copy[field] = addDays(copy[field], shift);
    });
    return copy;
  }

  save() {
    Storage.set(this.name, this.items);
  }

  // ---------- CRUD ----------

  getAll() {
    return [...this.items];
  }

  getById(id) {
    return this.items.find((item) => item.id === id) || null;
  }

  create(data) {
    const item = { ...data, id: uid(this.idPrefix), createdAt: new Date().toISOString() };
    this.items.unshift(item);
    this.save();
    return item;
  }

  update(id, data) {
    const index = this.items.findIndex((item) => item.id === id);
    if (index === -1) throw new Error(`${this.name}: item ${id} not found`);
    this.items[index] = { ...this.items[index], ...data, id, updatedAt: new Date().toISOString() };
    this.save();
    return this.items[index];
  }

  delete(id) {
    const before = this.items.length;
    this.items = this.items.filter((item) => item.id !== id);
    this.save();
    return this.items.length < before;
  }

  /** Deletes the saved data and reloads the original JSON seed. */
  async reset() {
    Storage.remove(this.name);
    this.items = [];
    return this.init();
  }
}
