/**
 * classes.js — Configuration of the "Classes" entity (weekly schedule, card view with photos).
 */
import { db, coachName } from '../core/db.js';
import { t, i18n } from '../core/i18n.js';
import { escapeHtml } from '../core/utils.js';
import { chip, progress, translatedOptions } from './helpers.js';

export const CATEGORIES = ['strength', 'cardio', 'yoga', 'crossfit', 'hiit', 'pilates'];
export const DAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
const LEVELS = ['beginner', 'intermediate', 'advanced'];

const coachOptions = () =>
  db.coaches.getAll()
    .map((c) => ({ value: c.id, label: `${c.firstName} ${c.lastName} · ${i18n.option('category', c.specialty)}` }))
    .sort((a, b) => a.label.localeCompare(b.label));

/** Sort key so that Monday 07:00 < Monday 18:00 < Tuesday 08:00. */
const scheduleKey = (c) => DAYS.indexOf(c.day) * 10000 + Number(c.time.replace(':', ''));

const fillRate = (c) => (c.capacity ? c.enrolled / c.capacity : 0);

export const classesConfig = {
  name: 'classes',
  icon: 'bi-calendar2-week',
  repo: db.classes,
  itemName: (c) => c.title,

  fields: [
    { name: 'title', label: 'classes.fields.title', required: true, minLength: 3, maxLength: 40, full: true },
    { name: 'category', label: 'classes.fields.category', type: 'select', required: true, options: CATEGORIES, optionGroup: 'category' },
    { name: 'coachId', label: 'classes.fields.coachId', type: 'select', required: true, options: coachOptions },
    { name: 'day', label: 'classes.fields.day', type: 'select', required: true, options: DAYS, optionGroup: 'day' },
    { name: 'time', label: 'classes.fields.time', type: 'time', required: true },
    { name: 'duration', label: 'classes.fields.duration', type: 'number', required: true, min: 15, max: 180, step: 5, default: 60 },
    { name: 'level', label: 'classes.fields.level', type: 'select', required: true, options: LEVELS, optionGroup: 'level' },
    { name: 'capacity', label: 'classes.fields.capacity', type: 'number', required: true, min: 1, max: 100, default: 20 },
    {
      name: 'enrolled', label: 'classes.fields.enrolled', type: 'number', required: true, min: 0, max: 100, default: 0,
      validate: (value, values) => (Number(value) > Number(values.capacity) ? t('validation.enrolledMax') : ''),
    },
  ],

  columns: [
    {
      key: 'title', label: 'classes.fields.title',
      render: (c) => `<div class="class-cell"><img src="assets/images/classes/${c.category}.jpg" alt="" loading="lazy"><div><span class="person__name">${escapeHtml(c.title)}</span>${chip('category', c.category)}</div></div>`,
    },
    { key: 'coachId', label: 'classes.fields.coachId', render: (c) => escapeHtml(coachName(c.coachId)), sortValue: (c) => coachName(c.coachId), csv: (c) => coachName(c.coachId) },
    {
      key: 'day', label: 'classes.fields.day',
      render: (c) => `${i18n.option('day', c.day)} <span class="muted num">${c.time}</span>`,
      sortValue: scheduleKey, csv: (c) => `${i18n.option('day', c.day)} ${c.time}`,
    },
    { key: 'duration', label: 'classes.fields.duration', className: 'hide-lg', render: (c) => t('common.minutes', { n: c.duration }) },
    { key: 'level', label: 'classes.fields.level', render: (c) => i18n.option('level', c.level), sortValue: (c) => LEVELS.indexOf(c.level), csv: (c) => i18n.option('level', c.level) },
    { key: 'fill', label: 'classes.fields.fillRate', render: (c) => progress(c.enrolled, c.capacity), sortValue: fillRate, csv: (c) => `${c.enrolled}/${c.capacity}` },
  ],

  filters: [
    { key: 'category', label: 'classes.fields.category', options: CATEGORIES, optionGroup: 'category' },
    { key: 'day', label: 'classes.fields.day', options: DAYS, optionGroup: 'day' },
    { key: 'level', label: 'classes.fields.level', options: () => translatedOptions(LEVELS, 'level') },
    { key: 'coachId', label: 'classes.fields.coachId', options: () => db.coaches.getAll().map((c) => ({ value: c.id, label: `${c.firstName} ${c.lastName}` })) },
  ],

  searchText: (c) => `${c.title} ${coachName(c.coachId)} ${i18n.option('category', c.category)}`,

  cardRenderer: (c, actions) => `
    <article class="class-card">
      <div class="class-card__media">
        <img src="assets/images/classes/${c.category}.jpg" alt="" loading="lazy">
        <span class="class-card__chip">${chip('category', c.category)}</span>
        <span class="class-card__time"><i class="bi bi-clock"></i> ${i18n.option('day', c.day)} · ${c.time}</span>
      </div>
      <div class="class-card__body">
        <h3 class="class-card__title">${escapeHtml(c.title)}</h3>
        <p class="class-card__coach"><i class="bi bi-person"></i> ${escapeHtml(coachName(c.coachId))}</p>
        <div class="class-card__meta">
          <span><i class="bi bi-hourglass-split"></i> ${t('common.minutes', { n: c.duration })}</span>
          <span><i class="bi bi-bar-chart"></i> ${i18n.option('level', c.level)}</span>
        </div>
        ${progress(c.enrolled, c.capacity)}
        ${actions}
      </div>
    </article>`,

  stats: (items) => {
    const enrolled = items.reduce((sum, c) => sum + c.enrolled, 0);
    const capacity = items.reduce((sum, c) => sum + c.capacity, 0);
    return [
      { icon: 'bi-calendar2-week', label: 'classes.stats.total', value: i18n.formatNumber(items.length) },
      { icon: 'bi-people', label: 'classes.stats.enrolled', value: i18n.formatNumber(enrolled) },
      { icon: 'bi-speedometer2', label: 'classes.stats.avgFill', value: `${capacity ? Math.round((enrolled / capacity) * 100) : 0}%` },
    ];
  },

  detailsHero: (c) => `
    <div class="details-cover">
      <img src="assets/images/classes/${c.category}.jpg" alt="">
      <div class="details-cover__text">
        ${chip('category', c.category)}
        <h3>${escapeHtml(c.title)}</h3>
      </div>
    </div>`,

  detailsRows: (c) => [
    { label: t('classes.fields.coachId'), value: escapeHtml(coachName(c.coachId)) },
    { label: t('classes.fields.day'), value: `${i18n.option('day', c.day)} · ${c.time}` },
    { label: t('classes.fields.duration'), value: t('common.minutes', { n: c.duration }) },
    { label: t('classes.fields.level'), value: i18n.option('level', c.level) },
    { label: t('classes.fields.capacity'), value: i18n.formatNumber(c.capacity) },
    { label: t('classes.fields.enrolled'), value: progress(c.enrolled, c.capacity) },
  ],
};
