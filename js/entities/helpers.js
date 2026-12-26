/**
 * helpers.js — Small HTML builders shared by the entity configurations
 * (badges, avatars, colored chips, progress bars).
 */
import { t, i18n } from '../core/i18n.js';
import { escapeHtml, initials, hashIndex } from '../core/utils.js';
import { colorOf } from '../core/palette.js';

/** Status tones: every status badge has an icon + a label (never color alone). */
const TONES = {
  status: { active: 'good', inactive: 'neutral', suspended: 'critical' },
  coachStatus: { active: 'good', on_leave: 'warning' },
  paymentStatus: { paid: 'good', pending: 'warning', overdue: 'critical' },
  condition: { good: 'good', maintenance: 'warning', broken: 'critical' },
};
const TONE_ICONS = {
  good: 'bi-check-circle-fill',
  warning: 'bi-exclamation-circle-fill',
  critical: 'bi-x-circle-fill',
  neutral: 'bi-dash-circle-fill',
};

export const badge = (group, value) => {
  const tone = TONES[group]?.[value] || 'neutral';
  return `<span class="badge badge--${tone}"><i class="bi ${TONE_ICONS[tone]}"></i>${escapeHtml(i18n.option(group, value))}</span>`;
};

export const toneBadge = (tone, text) =>
  `<span class="badge badge--${tone}"><i class="bi ${TONE_ICONS[tone]}"></i>${escapeHtml(text)}</span>`;

/** Chip with a colored dot (category, goal, plan...). */
export const chip = (group, value, optionGroup = group) =>
  `<span class="chip"><span class="chip__dot" style="--dot:${colorOf(group, value)}"></span>${escapeHtml(i18n.option(optionGroup, value))}</span>`;

/** Round avatar: photo when available, otherwise initials on a colored background. */
export const avatar = (person, size = '') => {
  if (person?.photo) {
    return `<img class="avatar ${size}" src="${escapeHtml(person.photo)}" alt="" loading="lazy">`;
  }
  const first = person?.firstName || '?';
  const last = person?.lastName || '';
  return `<span class="avatar avatar--initials avatar--c${hashIndex(first + last, 6)} ${size}" aria-hidden="true">${escapeHtml(initials(first, last))}</span>`;
};

/** Avatar + name + subtitle (used in the first column of the tables). */
export const personCell = (person, subtitle = '') => `
  <div class="person">
    ${avatar(person)}
    <div class="person__text">
      <span class="person__name">${escapeHtml(`${person.firstName} ${person.lastName}`)}</span>
      ${subtitle ? `<span class="person__sub">${escapeHtml(subtitle)}</span>` : ''}
    </div>
  </div>`;

/** Horizontal progress bar with a percentage. */
export const progress = (value, max) => {
  const percent = max ? Math.round((value / max) * 100) : 0;
  const tone = percent >= 90 ? 'high' : percent >= 60 ? 'mid' : 'low';
  return `<div class="progress progress--${tone}" title="${value}/${max}">
      <span class="progress__bar" style="--value:${percent}%"></span>
      <span class="progress__label">${percent}%</span>
    </div>`;
};

export const stars = (rating) => `<span class="rating"><i class="bi bi-star-fill"></i> ${i18n.formatNumber(rating, { minimumFractionDigits: 1 })}</span>`;

export const money = (value) => `<span class="num">${i18n.formatMoney(value)}</span>`;

export const dateCell = (iso) => `<span class="num">${i18n.formatDate(iso)}</span>`;

/** Builds the list of {value,label} options for a filter or select. */
export const translatedOptions = (values, group) =>
  values.map((value) => ({ value, label: t(`options.${group}.${value}`) }));
