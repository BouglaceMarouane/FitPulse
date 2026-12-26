/**
 * palette.js — Colors used by charts and colored chips.
 * Categorical colors follow a fixed order (colorblind-safe palette, one set per theme),
 * so a category always keeps the same color everywhere in the app.
 */
import { Theme } from './theme.js';

const CATEGORICAL = {
  light: ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2', '#ec4647'],
  dark: ['#338ced', '#e76624', '#00a888', '#d28e05', '#e24d8b', '#0aac23', '#9887ef', '#eb6263'],
};

export const STATUS = {
  good: '#0aac23',
  warning: '#fbb315',
  serious: '#f18a59',
  critical: '#dc3c3d',
  neutral: '#8a8f89',
};

/** Fixed order of each category list => color index. */
export const ORDER = {
  category: ['strength', 'cardio', 'yoga', 'crossfit', 'hiit', 'pilates'],
  goal: ['weight_loss', 'muscle_gain', 'fitness', 'endurance'],
  plan: ['monthly', 'quarterly', 'annual'],
  equipmentType: ['cardio', 'strength', 'free_weights', 'functional'],
};

export const categorical = () => CATEGORICAL[Theme.current === 'light' ? 'light' : 'dark'];

/** Color of a value inside a group, e.g. colorOf('category', 'yoga'). */
export const colorOf = (group, value) => {
  const index = ORDER[group]?.indexOf(value) ?? -1;
  return index === -1 ? STATUS.neutral : categorical()[index];
};
