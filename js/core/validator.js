/**
 * validator.js — Form validation rules shared by every entity form
 * (the same rules are used when creating AND when editing).
 */
import { t } from './i18n.js';
import { ageFrom, today } from './utils.js';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_REGEX = /^\+?[0-9 ]{9,15}$/;
const LETTERS_REGEX = /^[\p{L}\s'-]+$/u;

/**
 * Validates one field. Returns an error message, or "" when the value is valid.
 * @param {object} field   field definition from the entity config
 * @param {string} value   raw value of the input
 * @param {object} values  all the values of the form (for cross-field rules)
 * @param {object} context { id } of the item being edited (for "unique" rules)
 */
export const validateField = (field, value, values = {}, context = {}) => {
  const text = String(value ?? '').trim();

  if (!text) return field.required ? t('validation.required') : '';

  if (field.type === 'email' && !EMAIL_REGEX.test(text)) return t('validation.email');
  if (field.type === 'tel' && !PHONE_REGEX.test(text)) return t('validation.phone');
  if (field.letters && !LETTERS_REGEX.test(text)) return t('validation.lettersOnly');
  if (field.minLength && text.length < field.minLength) return t('validation.minLength', { min: field.minLength });
  if (field.maxLength && text.length > field.maxLength) return t('validation.maxLength', { max: field.maxLength });

  if (field.type === 'number') {
    const number = Number(text);
    if (Number.isNaN(number)) return t('validation.number');
    if (field.min !== undefined && number < field.min) return t('validation.min', { min: field.min });
    if (field.max !== undefined && number > field.max) return t('validation.max', { max: field.max });
  }

  if (field.type === 'date') {
    if (Number.isNaN(Date.parse(text))) return t('validation.date');
    if (field.notFuture && text > today()) return t('validation.future');
    if (field.minAge && ageFrom(text) < field.minAge) return t('validation.minAge', { min: field.minAge });
  }

  // Custom rule defined in the entity config: returns a message or ""
  if (typeof field.validate === 'function') {
    return field.validate(text, values, context) || '';
  }
  return '';
};

/** Validates every field and returns an object { fieldName: message } with the errors. */
export const validateForm = (fields, values, context = {}) =>
  fields.reduce((errors, field) => {
    const message = validateField(field, values[field.name], values, context);
    if (message) errors[field.name] = message;
    return errors;
  }, {});
