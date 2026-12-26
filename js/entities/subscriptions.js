/**
 * subscriptions.js — Configuration of the "Subscriptions" entity.
 * The end date and the price are calculated automatically from the chosen plan.
 */
import { db, memberName } from '../core/db.js';
import { t, i18n } from '../core/i18n.js';
import { addDays, daysBetween, escapeHtml, today } from '../core/utils.js';
import { badge, chip, personCell, money, dateCell, toneBadge } from './helpers.js';

export const PLANS = {
  monthly: { price: 299, days: 30 },
  quarterly: { price: 799, days: 90 },
  annual: { price: 2799, days: 365 },
};

const memberOptions = () =>
  db.members.getAll()
    .map((m) => ({ value: m.id, label: `${m.firstName} ${m.lastName}` }))
    .sort((a, b) => a.label.localeCompare(b.label));

const daysLeft = (s) => daysBetween(today(), s.endDate);

const validity = (s) => {
  const left = daysLeft(s);
  if (left < 0) return toneBadge('neutral', t('subscriptions.expired'));
  return toneBadge(left <= 7 ? 'warning' : 'good', t('subscriptions.daysLeft', { n: left }));
};

export const subscriptionsConfig = {
  name: 'subscriptions',
  icon: 'bi-credit-card-2-front',
  repo: db.subscriptions,
  itemName: (s) => `${memberName(s.memberId)} · ${i18n.option('plan', s.plan)}`,
  formHint: 'subscriptions.autoHint',

  fields: [
    { name: 'memberId', label: 'subscriptions.fields.memberId', type: 'select', required: true, options: memberOptions, full: true },
    { name: 'plan', label: 'subscriptions.fields.plan', type: 'select', required: true, options: Object.keys(PLANS), optionGroup: 'plan', default: 'monthly' },
    { name: 'price', label: 'subscriptions.fields.price', type: 'number', required: true, min: 0, max: 100000, default: PLANS.monthly.price },
    { name: 'startDate', label: 'subscriptions.fields.startDate', type: 'date', required: true, default: today() },
    {
      name: 'endDate', label: 'subscriptions.fields.endDate', type: 'date', required: true, default: addDays(today(), PLANS.monthly.days),
      validate: (value, values) => (values.startDate && value <= values.startDate ? t('validation.endAfterStart') : ''),
    },
    { name: 'paymentMethod', label: 'subscriptions.fields.paymentMethod', type: 'select', required: true, options: ['card', 'cash', 'transfer'], optionGroup: 'paymentMethod' },
    { name: 'paymentStatus', label: 'subscriptions.fields.paymentStatus', type: 'select', required: true, options: ['paid', 'pending', 'overdue'], optionGroup: 'paymentStatus', default: 'paid' },
  ],

  /** When the plan or the start date changes, compute the end date and the price. */
  onChange: (name, values, setValue) => {
    const plan = PLANS[values.plan];
    if (!plan) return;
    if ((name === 'plan' || name === 'startDate') && values.startDate) {
      setValue('endDate', addDays(values.startDate, plan.days));
    }
    if (name === 'plan') setValue('price', plan.price);
  },

  columns: [
    {
      key: 'memberId', label: 'subscriptions.fields.memberId',
      render: (s) => {
        const member = db.members.getById(s.memberId);
        return member ? personCell(member) : '—';
      },
      sortValue: (s) => memberName(s.memberId), csv: (s) => memberName(s.memberId),
    },
    { key: 'plan', label: 'subscriptions.fields.plan', render: (s) => chip('plan', s.plan), sortValue: (s) => PLANS[s.plan]?.days ?? 0, csv: (s) => i18n.option('plan', s.plan) },
    { key: 'startDate', label: 'subscriptions.fields.startDate', className: 'hide-lg', render: (s) => dateCell(s.startDate) },
    { key: 'endDate', label: 'subscriptions.fields.endDate', render: (s) => dateCell(s.endDate) },
    { key: 'remaining', label: 'subscriptions.fields.remaining', render: validity, sortValue: daysLeft, csv: (s) => daysLeft(s) },
    { key: 'price', label: 'subscriptions.fields.price', render: (s) => money(s.price) },
    { key: 'paymentStatus', label: 'subscriptions.fields.paymentStatus', render: (s) => badge('paymentStatus', s.paymentStatus), csv: (s) => i18n.option('paymentStatus', s.paymentStatus) },
  ],

  filters: [
    { key: 'plan', label: 'subscriptions.fields.plan', options: Object.keys(PLANS), optionGroup: 'plan' },
    { key: 'paymentStatus', label: 'subscriptions.fields.paymentStatus', options: ['paid', 'pending', 'overdue'], optionGroup: 'paymentStatus' },
    { key: 'paymentMethod', label: 'subscriptions.fields.paymentMethod', options: ['card', 'cash', 'transfer'], optionGroup: 'paymentMethod' },
    {
      key: 'validity', label: 'subscriptions.fields.remaining',
      options: () => [
        { value: 'running', label: t('subscriptions.stats.active') },
        { value: 'expired', label: t('subscriptions.expired') },
      ],
      match: (s, value) => (value === 'running' ? s.endDate >= today() && s.startDate <= today() : s.endDate < today()),
    },
  ],

  searchText: (s) => `${memberName(s.memberId)} ${i18n.option('plan', s.plan)} ${s.startDate}`,

  stats: (items) => {
    const now = today();
    const revenue = items.filter((s) => s.paymentStatus === 'paid').reduce((sum, s) => sum + s.price, 0);
    return [
      { icon: 'bi-credit-card-2-front', label: 'subscriptions.stats.active', value: i18n.formatNumber(items.filter((s) => s.startDate <= now && s.endDate >= now).length) },
      { icon: 'bi-cash-stack', label: 'subscriptions.stats.revenue', value: i18n.formatMoney(revenue) },
      { icon: 'bi-hourglass-split', label: 'subscriptions.stats.pending', value: i18n.formatNumber(items.filter((s) => s.paymentStatus !== 'paid').length) },
    ];
  },

  detailsRows: (s) => [
    { label: t('subscriptions.fields.memberId'), value: escapeHtml(memberName(s.memberId)) },
    { label: t('subscriptions.fields.plan'), value: chip('plan', s.plan) },
    { label: t('subscriptions.fields.startDate'), value: i18n.formatDate(s.startDate) },
    { label: t('subscriptions.fields.endDate'), value: i18n.formatDate(s.endDate) },
    { label: t('subscriptions.fields.remaining'), value: validity(s) },
    { label: t('subscriptions.fields.price'), value: i18n.formatMoney(s.price) },
    { label: t('subscriptions.fields.paymentMethod'), value: i18n.option('paymentMethod', s.paymentMethod) },
    { label: t('subscriptions.fields.paymentStatus'), value: badge('paymentStatus', s.paymentStatus) },
  ],
};
