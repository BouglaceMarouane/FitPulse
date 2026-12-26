/**
 * equipment.js — Configuration of the "Equipment" entity (inventory).
 */
import { db } from '../core/db.js';
import { t, i18n } from '../core/i18n.js';
import { escapeHtml } from '../core/utils.js';
import { badge, chip, money, dateCell } from './helpers.js';

const TYPES = ['cardio', 'strength', 'free_weights', 'functional'];
const TYPE_ICONS = { cardio: 'bi-heart-pulse', strength: 'bi-gear-wide-connected', free_weights: 'bi-life-preserver', functional: 'bi-bounding-box' };

export const equipmentConfig = {
  name: 'equipment',
  icon: 'bi-tools',
  repo: db.equipment,
  itemName: (e) => e.name,

  fields: [
    { name: 'name', label: 'equipment.fields.name', required: true, minLength: 2, maxLength: 40, full: true },
    { name: 'type', label: 'equipment.fields.type', type: 'select', required: true, options: TYPES, optionGroup: 'equipmentType' },
    { name: 'brand', label: 'equipment.fields.brand', required: true, minLength: 2, maxLength: 30 },
    { name: 'purchaseDate', label: 'equipment.fields.purchaseDate', type: 'date', required: true, notFuture: true },
    { name: 'cost', label: 'equipment.fields.cost', type: 'number', required: true, min: 0, max: 1000000, step: 100 },
    { name: 'quantity', label: 'equipment.fields.quantity', type: 'number', required: true, min: 1, max: 100, default: 1 },
    { name: 'condition', label: 'equipment.fields.condition', type: 'select', required: true, options: ['good', 'maintenance', 'broken'], optionGroup: 'condition', default: 'good' },
  ],

  columns: [
    {
      key: 'name', label: 'equipment.fields.name',
      render: (e) => `<div class="person"><span class="avatar avatar--icon"><i class="bi ${TYPE_ICONS[e.type]}"></i></span><span class="person__name">${escapeHtml(e.name)}</span></div>`,
    },
    { key: 'type', label: 'equipment.fields.type', render: (e) => chip('equipmentType', e.type), sortValue: (e) => i18n.option('equipmentType', e.type), csv: (e) => i18n.option('equipmentType', e.type) },
    { key: 'brand', label: 'equipment.fields.brand', render: (e) => escapeHtml(e.brand) },
    { key: 'purchaseDate', label: 'equipment.fields.purchaseDate', className: 'hide-lg', render: (e) => dateCell(e.purchaseDate) },
    { key: 'quantity', label: 'equipment.fields.quantity', render: (e) => `<span class="num">${e.quantity}</span>` },
    { key: 'cost', label: 'equipment.fields.cost', render: (e) => money(e.cost) },
    { key: 'condition', label: 'equipment.fields.condition', render: (e) => badge('condition', e.condition), csv: (e) => i18n.option('condition', e.condition) },
  ],

  filters: [
    { key: 'type', label: 'equipment.fields.type', options: TYPES, optionGroup: 'equipmentType' },
    { key: 'condition', label: 'equipment.fields.condition', options: ['good', 'maintenance', 'broken'], optionGroup: 'condition' },
    {
      key: 'brand', label: 'equipment.fields.brand',
      options: () => [...new Set(db.equipment.getAll().map((e) => e.brand))].sort().map((b) => ({ value: b, label: b })),
    },
  ],

  searchText: (e) => `${e.name} ${e.brand} ${i18n.option('equipmentType', e.type)}`,

  stats: (items) => [
    { icon: 'bi-box-seam', label: 'equipment.stats.total', value: i18n.formatNumber(items.reduce((sum, e) => sum + e.quantity, 0)) },
    { icon: 'bi-cash-coin', label: 'equipment.stats.value', value: i18n.formatMoney(items.reduce((sum, e) => sum + e.cost * e.quantity, 0)) },
    { icon: 'bi-wrench-adjustable', label: 'equipment.stats.attention', value: i18n.formatNumber(items.filter((e) => e.condition !== 'good').length) },
  ],

  detailsHero: (e) => `
    <div class="details-hero">
      <span class="avatar avatar--icon avatar--xl"><i class="bi ${TYPE_ICONS[e.type]}"></i></span>
      <div>
        <h3 class="details-hero__name">${escapeHtml(e.name)}</h3>
        <p class="details-hero__sub">${escapeHtml(e.brand)}</p>
        ${badge('condition', e.condition)}
      </div>
    </div>`,

  detailsRows: (e) => [
    { label: t('equipment.fields.type'), value: chip('equipmentType', e.type) },
    { label: t('equipment.fields.purchaseDate'), value: i18n.formatDate(e.purchaseDate) },
    { label: t('equipment.fields.quantity'), value: i18n.formatNumber(e.quantity) },
    { label: t('equipment.fields.cost'), value: i18n.formatMoney(e.cost) },
    { label: t('equipment.stats.value'), value: i18n.formatMoney(e.cost * e.quantity) },
  ],
};
