/**
 * coaches.js — Configuration of the "Coaches" entity (with a photo card view).
 */
import { db } from '../core/db.js';
import { t, i18n } from '../core/i18n.js';
import { escapeHtml } from '../core/utils.js';
import { badge, chip, personCell, stars, money, dateCell, avatar } from './helpers.js';

const SPECIALTIES = ['strength', 'cardio', 'yoga', 'crossfit', 'hiit', 'pilates'];

const uniqueEmail = (value, values, context) =>
  db.coaches.getAll().some((c) => c.email.toLowerCase() === value.toLowerCase() && c.id !== context.id)
    ? t('validation.emailTaken')
    : '';

const classesOf = (coach) => db.classes.getAll().filter((c) => c.coachId === coach.id);

export const coachesConfig = {
  name: 'coaches',
  icon: 'bi-person-badge',
  repo: db.coaches,
  itemName: (c) => `${c.firstName} ${c.lastName}`,

  fields: [
    { name: 'firstName', label: 'coaches.fields.firstName', required: true, letters: true, minLength: 2, maxLength: 30 },
    { name: 'lastName', label: 'coaches.fields.lastName', required: true, letters: true, minLength: 2, maxLength: 30 },
    { name: 'email', label: 'coaches.fields.email', type: 'email', required: true, maxLength: 60, validate: uniqueEmail },
    { name: 'phone', label: 'coaches.fields.phone', type: 'tel', required: true, placeholder: '+212612345678' },
    { name: 'gender', label: 'coaches.fields.gender', type: 'select', required: true, options: ['male', 'female'], optionGroup: 'gender' },
    { name: 'specialty', label: 'coaches.fields.specialty', type: 'select', required: true, options: SPECIALTIES, optionGroup: 'category' },
    { name: 'experience', label: 'coaches.fields.experience', type: 'number', required: true, min: 0, max: 50 },
    { name: 'salary', label: 'coaches.fields.salary', type: 'number', required: true, min: 3000, max: 50000, step: 100 },
    { name: 'hireDate', label: 'coaches.fields.hireDate', type: 'date', required: true, notFuture: true },
    { name: 'rating', label: 'coaches.fields.rating', type: 'number', required: true, min: 0, max: 5, step: 0.1, default: 4.5 },
    { name: 'status', label: 'coaches.fields.status', type: 'select', required: true, options: ['active', 'on_leave'], optionGroup: 'coachStatus', default: 'active' },
  ],

  columns: [
    { key: 'name', label: 'coaches.fields.fullName', render: (c) => personCell(c, c.email), sortValue: (c) => `${c.firstName} ${c.lastName}`, csv: (c) => `${c.firstName} ${c.lastName}` },
    { key: 'specialty', label: 'coaches.fields.specialty', render: (c) => chip('category', c.specialty), sortValue: (c) => i18n.option('category', c.specialty), csv: (c) => i18n.option('category', c.specialty) },
    { key: 'experience', label: 'coaches.fields.experience', render: (c) => t('common.years', { n: c.experience }) },
    { key: 'rating', label: 'coaches.fields.rating', render: (c) => stars(c.rating) },
    { key: 'salary', label: 'coaches.fields.salary', render: (c) => money(c.salary) },
    { key: 'hireDate', label: 'coaches.fields.hireDate', className: 'hide-lg', render: (c) => dateCell(c.hireDate) },
    { key: 'status', label: 'coaches.fields.status', render: (c) => badge('coachStatus', c.status), csv: (c) => i18n.option('coachStatus', c.status) },
  ],

  filters: [
    { key: 'specialty', label: 'coaches.fields.specialty', options: SPECIALTIES, optionGroup: 'category' },
    { key: 'status', label: 'coaches.fields.status', options: ['active', 'on_leave'], optionGroup: 'coachStatus' },
    { key: 'gender', label: 'coaches.fields.gender', options: ['male', 'female'], optionGroup: 'gender' },
  ],

  searchText: (c) => `${c.firstName} ${c.lastName} ${c.email} ${i18n.option('category', c.specialty)}`,

  /** Card view inspired by the "personal trainer" card of the mockups. */
  cardRenderer: (c, actions) => `
    <article class="coach-card">
      <div class="coach-card__media">
        ${c.photo
          ? `<img src="${escapeHtml(c.photo)}" alt="${escapeHtml(`${c.firstName} ${c.lastName}`)}" loading="lazy">`
          : `<div class="coach-card__placeholder">${avatar(c, 'avatar--xl')}</div>`}
        <span class="coach-card__chip">${chip('category', c.specialty)}</span>
        ${c.status !== 'active' ? `<span class="coach-card__status">${badge('coachStatus', c.status)}</span>` : ''}
      </div>
      <div class="coach-card__body">
        <h3 class="coach-card__name">${escapeHtml(`${c.firstName} ${c.lastName}`)}</h3>
        <div class="coach-card__meta">
          ${stars(c.rating)}
          <span><i class="bi bi-award"></i> ${t('common.years', { n: c.experience })}</span>
          <span><i class="bi bi-calendar2-week"></i> ${classesOf(c).length}</span>
        </div>
        ${actions}
      </div>
    </article>`,

  stats: (items) => {
    const avg = items.length ? items.reduce((sum, c) => sum + Number(c.rating), 0) / items.length : 0;
    return [
      { icon: 'bi-person-badge', label: 'coaches.stats.total', value: i18n.formatNumber(items.length) },
      { icon: 'bi-lightning-charge', label: 'coaches.stats.active', value: i18n.formatNumber(items.filter((c) => c.status === 'active').length) },
      { icon: 'bi-star', label: 'coaches.stats.avgRating', value: `${i18n.formatNumber(avg, { maximumFractionDigits: 1 })} / 5` },
    ];
  },

  detailsHero: (c) => `
    <div class="details-hero">
      ${avatar(c, 'avatar--xl')}
      <div>
        <h3 class="details-hero__name">${escapeHtml(`${c.firstName} ${c.lastName}`)}</h3>
        <p class="details-hero__sub">${chip('category', c.specialty)} ${stars(c.rating)}</p>
        ${badge('coachStatus', c.status)}
      </div>
    </div>`,

  detailsRows: (c) => [
    { label: t('coaches.fields.email'), value: escapeHtml(c.email) },
    { label: t('coaches.fields.phone'), value: `<span dir="ltr">${escapeHtml(c.phone)}</span>` },
    { label: t('coaches.fields.gender'), value: i18n.option('gender', c.gender) },
    { label: t('coaches.fields.experience'), value: t('common.years', { n: c.experience }) },
    { label: t('coaches.fields.salary'), value: i18n.formatMoney(c.salary) },
    { label: t('coaches.fields.hireDate'), value: i18n.formatDate(c.hireDate) },
    { label: t('coaches.fields.classesCount'), value: classesOf(c).map((cl) => escapeHtml(cl.title)).join(', ') || '—' },
  ],

  deleteWarning: (c) => {
    const count = classesOf(c).length;
    return count ? t('messages.deleteWarnCoach', { n: count }) : '';
  },
};
