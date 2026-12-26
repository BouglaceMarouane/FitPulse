/**
 * members.js — Configuration of the "Members" entity (fields, table, filters, details).
 * The generic EntityPage + DataTable + FormModal use this configuration.
 */
import { db } from '../core/db.js';
import { t, i18n } from '../core/i18n.js';
import { ageFrom, today } from '../core/utils.js';
import { badge, chip, personCell, dateCell, avatar, translatedOptions } from './helpers.js';

const uniqueEmail = (value, values, context) =>
  db.members.getAll().some((m) => m.email.toLowerCase() === value.toLowerCase() && m.id !== context.id)
    ? t('validation.emailTaken')
    : '';

export const membersConfig = {
  name: 'members',
  icon: 'bi-people',
  repo: db.members,
  itemName: (m) => `${m.firstName} ${m.lastName}`,

  fields: [
    { name: 'firstName', label: 'members.fields.firstName', required: true, letters: true, minLength: 2, maxLength: 30 },
    { name: 'lastName', label: 'members.fields.lastName', required: true, letters: true, minLength: 2, maxLength: 30 },
    { name: 'email', label: 'members.fields.email', type: 'email', required: true, maxLength: 60, validate: uniqueEmail },
    { name: 'phone', label: 'members.fields.phone', type: 'tel', required: true, placeholder: '+212612345678' },
    { name: 'gender', label: 'members.fields.gender', type: 'select', required: true, options: ['male', 'female'], optionGroup: 'gender' },
    { name: 'birthDate', label: 'members.fields.birthDate', type: 'date', required: true, notFuture: true, minAge: 14 },
    { name: 'city', label: 'members.fields.city', type: 'select', required: true, options: ['casablanca', 'rabat', 'marrakech', 'fes', 'tangier', 'agadir'], optionGroup: 'city' },
    { name: 'goal', label: 'members.fields.goal', type: 'select', required: true, options: ['weight_loss', 'muscle_gain', 'fitness', 'endurance'], optionGroup: 'goal' },
    { name: 'joinDate', label: 'members.fields.joinDate', type: 'date', required: true, notFuture: true, default: today() },
    { name: 'status', label: 'members.fields.status', type: 'select', required: true, options: ['active', 'inactive', 'suspended'], optionGroup: 'status', default: 'active' },
  ],

  columns: [
    { key: 'name', label: 'members.fields.fullName', render: (m) => personCell(m, m.email), sortValue: (m) => `${m.firstName} ${m.lastName}`, csv: (m) => `${m.firstName} ${m.lastName}` },
    { key: 'phone', label: 'members.fields.phone', className: 'hide-lg', render: (m) => `<span class="num" dir="ltr">${m.phone}</span>` },
    { key: 'city', label: 'members.fields.city', render: (m) => i18n.option('city', m.city), sortValue: (m) => i18n.option('city', m.city), csv: (m) => i18n.option('city', m.city) },
    { key: 'goal', label: 'members.fields.goal', render: (m) => chip('goal', m.goal), sortValue: (m) => i18n.option('goal', m.goal), csv: (m) => i18n.option('goal', m.goal) },
    { key: 'joinDate', label: 'members.fields.joinDate', render: (m) => dateCell(m.joinDate) },
    { key: 'status', label: 'members.fields.status', render: (m) => badge('status', m.status), csv: (m) => i18n.option('status', m.status) },
  ],

  filters: [
    { key: 'status', label: 'members.fields.status', options: ['active', 'inactive', 'suspended'], optionGroup: 'status' },
    { key: 'gender', label: 'members.fields.gender', options: ['male', 'female'], optionGroup: 'gender' },
    { key: 'city', label: 'members.fields.city', options: () => translatedOptions(['casablanca', 'rabat', 'marrakech', 'fes', 'tangier', 'agadir'], 'city') },
  ],

  searchText: (m) => `${m.firstName} ${m.lastName} ${m.email} ${m.phone}`,

  stats: (items) => {
    const month = today().slice(0, 7);
    return [
      { icon: 'bi-people', label: 'members.stats.total', value: i18n.formatNumber(items.length) },
      { icon: 'bi-lightning-charge', label: 'members.stats.active', value: i18n.formatNumber(items.filter((m) => m.status === 'active').length) },
      { icon: 'bi-person-plus', label: 'members.stats.newThisMonth', value: i18n.formatNumber(items.filter((m) => m.joinDate.startsWith(month)).length) },
    ];
  },

  detailsHero: (m) => `
    <div class="details-hero">
      ${avatar(m, 'avatar--xl')}
      <div>
        <h3 class="details-hero__name">${m.firstName} ${m.lastName}</h3>
        <p class="details-hero__sub">${m.email}</p>
        ${badge('status', m.status)}
      </div>
    </div>`,

  detailsRows: (m) => {
    const subs = db.subscriptions.getAll().filter((s) => s.memberId === m.id);
    const current = subs.find((s) => s.startDate <= today() && s.endDate >= today());
    return [
      { label: t('members.fields.phone'), value: `<span dir="ltr">${m.phone}</span>` },
      { label: t('members.fields.gender'), value: i18n.option('gender', m.gender) },
      { label: t('members.fields.age'), value: t('common.years', { n: ageFrom(m.birthDate) }) },
      { label: t('members.fields.birthDate'), value: i18n.formatDate(m.birthDate) },
      { label: t('members.fields.city'), value: i18n.option('city', m.city) },
      { label: t('members.fields.goal'), value: chip('goal', m.goal) },
      { label: t('members.fields.joinDate'), value: i18n.formatDate(m.joinDate) },
      { label: t('subscriptions.fields.plan'), value: current ? chip('plan', current.plan) : '—' },
      { label: t('subscriptions.title'), value: i18n.formatNumber(subs.length) },
    ];
  },

  deleteWarning: (m) => {
    const count = db.subscriptions.getAll().filter((s) => s.memberId === m.id).length;
    return count ? t('messages.deleteWarnMember', { n: count }) : '';
  },

  /** Deleting a member also deletes their subscriptions (no orphan data). */
  onDelete: (m) => {
    db.subscriptions.getAll()
      .filter((s) => s.memberId === m.id)
      .forEach((s) => db.subscriptions.delete(s.id));
  },
};
