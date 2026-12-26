/**
 * Modal.js — Modal windows built on the native HTML <dialog> element.
 *
 * Modal        : base class (open, close, Escape key, click outside)
 * FormModal    : generates a form from the entity fields + live validation
 * DetailsModal : shows the details of one record
 *
 * FormModal and DetailsModal inherit from Modal (ES6 classes, POO).
 */
import { t } from '../core/i18n.js';
import { validateField, validateForm } from '../core/validator.js';
import { escapeHtml } from '../core/utils.js';

export class Modal {
  constructor(className = '') {
    this.dialog = document.createElement('dialog');
    this.dialog.className = `modal ${className}`;
    document.body.appendChild(this.dialog);

    // Click on the dark backdrop (outside the box) closes the modal
    this.dialog.addEventListener('click', (event) => {
      if (event.target === this.dialog) this.close();
    });
    // The dialog is removed from the DOM when it closes (Escape key included)
    this.dialog.addEventListener('close', () => this.dialog.remove());
  }

  /** Common header with title, icon and close button. */
  header(title, icon = 'bi-pencil-square') {
    return `
      <header class="modal__header">
        <span class="modal__icon"><i class="bi ${icon}"></i></span>
        <h2 class="modal__title">${escapeHtml(title)}</h2>
        <button type="button" class="icon-btn modal__close" data-close aria-label="${t('common.close')}">
          <i class="bi bi-x-lg"></i>
        </button>
      </header>`;
  }

  show() {
    this.dialog.querySelectorAll('[data-close]').forEach((button) =>
      button.addEventListener('click', () => this.close())
    );
    this.dialog.showModal();
  }

  close() {
    this.dialog.classList.add('is-closing');
    setTimeout(() => this.dialog.close(), 160);
  }
}

export class FormModal extends Modal {
  /**
   * @param {object} options
   *  - title, icon, hint
   *  - fields   : field definitions of the entity
   *  - values   : initial values (empty for "create", pre-filled for "edit")
   *  - context  : { id } when editing
   *  - onChange : (fieldName, values, setValue) => void   (auto-calculated fields)
   *  - onSubmit : (values) => boolean                     (true = close the modal)
   *  - submitLabel, submitIcon : text and icon of the submit button (default "Save")
   */
  constructor(options) {
    super('modal--form');
    this.options = options;
    this.touched = new Set();
    this.render();
  }

  render() {
    const { title, icon, hint, fields, values = {}, submitLabel = t('common.save'), submitIcon = 'bi-check2' } = this.options;
    this.dialog.innerHTML = `
      ${this.header(title, icon)}
      <form class="modal__body form" novalidate>
        ${hint ? `<p class="form__hint"><i class="bi bi-info-circle"></i> ${escapeHtml(hint)}</p>` : ''}
        <div class="form__grid">
          ${fields.map((field) => this.renderField(field, values[field.name])).join('')}
        </div>
        <p class="form__required">${t('common.requiredHint')}</p>
        <footer class="modal__footer">
          <button type="button" class="btn btn--ghost" data-close>${t('common.cancel')}</button>
          <button type="submit" class="btn btn--primary"><i class="bi ${submitIcon}"></i> ${escapeHtml(submitLabel)}</button>
        </footer>
      </form>`;

    this.form = this.dialog.querySelector('form');
    this.form.addEventListener('submit', (event) => this.handleSubmit(event));
    // Live validation: a field is checked as soon as the user leaves it, then on every keystroke
    this.form.addEventListener('focusout', (event) => this.handleLiveValidation(event, true));
    this.form.addEventListener('input', (event) => this.handleLiveValidation(event, false));
    this.form.addEventListener('change', (event) => this.handleChange(event));
    this.show();
    this.form.querySelector('input, select')?.focus();
  }

  renderField(field, value = field.default ?? '') {
    const id = `f-${field.name}`;
    const required = field.required ? ' required' : '';
    const label = `<label class="field__label" for="${id}">${t(field.label)}${field.required ? ' <span class="field__star">*</span>' : ''}</label>`;
    let control;

    if (field.type === 'select') {
      const options = this.getOptions(field)
        .map((opt) => `<option value="${escapeHtml(opt.value)}"${String(opt.value) === String(value) ? ' selected' : ''}>${escapeHtml(opt.label)}</option>`)
        .join('');
      control = `<select class="input" id="${id}" name="${field.name}"${required}>
          <option value="">—</option>${options}
        </select>`;
    } else {
      const extra = [
        field.min !== undefined ? `min="${field.min}"` : '',
        field.max !== undefined ? `max="${field.max}"` : '',
        field.step ? `step="${field.step}"` : '',
        field.maxLength ? `maxlength="${field.maxLength}"` : '',
        field.placeholder ? `placeholder="${escapeHtml(field.placeholder)}"` : '',
        field.type === 'email' ? 'autocomplete="email"' : '',
      ].join(' ');
      control = `<input class="input" id="${id}" name="${field.name}" type="${field.type || 'text'}"
        value="${escapeHtml(value)}" ${extra}${required}>`;
    }

    return `
      <div class="field ${field.full ? 'field--full' : ''}" data-field="${field.name}">
        ${label}
        ${control}
        <p class="field__error" id="${id}-error" aria-live="polite"></p>
      </div>`;
  }

  /** Options can be a list of values (translated with optionGroup) or a function. */
  getOptions(field) {
    if (typeof field.options === 'function') return field.options();
    return field.options.map((value) => ({ value, label: t(`options.${field.optionGroup}.${value}`) }));
  }

  getValues() {
    const data = Object.fromEntries(new FormData(this.form).entries());
    this.options.fields.forEach((field) => {
      if (field.type === 'number' && data[field.name] !== '') data[field.name] = Number(data[field.name]);
      if (typeof data[field.name] === 'string') data[field.name] = data[field.name].trim();
    });
    return data;
  }

  setValue(name, value) {
    const input = this.form.elements[name];
    if (input) input.value = value;
  }

  showError(name, message) {
    const wrapper = this.form.querySelector(`[data-field="${name}"]`);
    if (!wrapper) return;
    const input = this.form.elements[name];
    wrapper.classList.toggle('has-error', Boolean(message));
    wrapper.classList.toggle('is-valid', !message && input.value !== '');
    input.setAttribute('aria-invalid', message ? 'true' : 'false');
    if (message) input.setAttribute('aria-describedby', `f-${name}-error`);
    wrapper.querySelector('.field__error').textContent = message;
  }

  handleLiveValidation(event, isBlur) {
    const name = event.target.name;
    if (!name) return;
    if (isBlur) this.touched.add(name);
    if (!this.touched.has(name)) return;
    const field = this.options.fields.find((f) => f.name === name);
    this.showError(name, validateField(field, event.target.value, this.getValues(), this.options.context));
  }

  handleChange(event) {
    const { onChange } = this.options;
    if (onChange && event.target.name) {
      onChange(event.target.name, this.getValues(), (name, value) => this.setValue(name, value));
    }
  }

  handleSubmit(event) {
    event.preventDefault();
    const values = this.getValues();
    const errors = validateForm(this.options.fields, values, this.options.context);

    this.options.fields.forEach((field) => {
      this.touched.add(field.name);
      this.showError(field.name, errors[field.name] || '');
    });

    if (Object.keys(errors).length > 0) {
      this.form.querySelector('.has-error input, .has-error select')?.focus();
      this.dialog.querySelector('.modal__body').classList.add('shake');
      setTimeout(() => this.dialog.querySelector('.modal__body')?.classList.remove('shake'), 400);
      return;
    }

    try {
      const ok = this.options.onSubmit(values);
      if (ok !== false) this.close();
    } catch (error) {
      console.error(error);
      // SweetAlert2 is only loaded in the app; the public site falls back to a native alert
      if (typeof Swal !== 'undefined') Swal.fire({ icon: 'error', title: t('messages.error'), customClass: { popup: 'swal-fp' } });
      else alert(t('messages.error'));
    }
  }
}

export class DetailsModal extends Modal {
  /**
   * @param {object} options { title, icon, hero (HTML), rows: [{ label, value (HTML) }], actions (HTML) }
   */
  constructor({ title, icon = 'bi-eye', hero = '', rows = [], actions = '' }) {
    super('modal--details');
    this.dialog.innerHTML = `
      ${this.header(title, icon)}
      <div class="modal__body">
        ${hero}
        <dl class="details">
          ${rows.map((row) => `
            <div class="details__row">
              <dt>${escapeHtml(row.label)}</dt>
              <dd>${row.value}</dd>
            </div>`).join('')}
        </dl>
      </div>
      <footer class="modal__footer">
        ${actions}
        <button type="button" class="btn btn--ghost" data-close>${t('common.close')}</button>
      </footer>`;
    this.show();
  }
}
