/**
 * CustomSelect.js — Replaces the look of every native <select> of the app
 * (the open list of a native <select> is drawn by the operating system and
 * cannot be styled with CSS).
 *
 * "Progressive enhancement": the native <select> stays in the page (hidden),
 * so forms, validation and the existing "change" listeners keep working.
 * We only add a button + a list on top of it:
 *   - choosing an option updates select.value and fires a "change" event;
 *   - keyboard: arrows, Home / End, Enter / Space, Escape, Tab, type a letter;
 *   - accessible: role="listbox" / "option", aria-expanded, aria-selected.
 * New <select> elements (pages and modals are re-rendered often) are enhanced
 * automatically with a MutationObserver.
 */
let uid = 0;

export class CustomSelect {
  /** @param {HTMLSelectElement} select */
  constructor(select) {
    this.select = select;
    this.isOpen = false;
    this.activeIndex = -1;
    this.typed = '';
    select.dataset.enhanced = 'true';
    this.build();
    this.bindEvents();
  }

  build() {
    uid += 1;
    const menuId = `cselect-menu-${uid}`;
    this.wrapper = document.createElement('span');
    this.wrapper.className = 'cselect';

    // The button keeps the classes of the select, so it keeps the same look
    // (pill filter, form input, small input...).
    this.button = document.createElement('button');
    this.button.type = 'button';
    this.button.className = `${this.select.className} cselect__btn`;
    this.button.setAttribute('aria-haspopup', 'listbox');
    this.button.setAttribute('aria-expanded', 'false');
    this.button.setAttribute('aria-controls', menuId);
    this.button.innerHTML = '<span class="cselect__value"></span><i class="bi bi-chevron-down cselect__chevron" aria-hidden="true"></i>';

    this.menu = document.createElement('ul');
    this.menu.className = 'cselect__menu';
    this.menu.id = menuId;
    this.menu.setAttribute('role', 'listbox');
    this.menu.tabIndex = -1;

    this.select.before(this.wrapper);
    this.wrapper.append(this.button, this.menu, this.select);
    this.select.classList.add('cselect__native');
    this.select.tabIndex = -1;
    this.select.setAttribute('aria-hidden', 'true');

    this.copyLabel();
    this.sync();
  }

  /** The button gets the accessible name of the select (its <label>). */
  copyLabel() {
    const label = this.select.id
      ? document.querySelector(`label[for="${CSS.escape(this.select.id)}"]`)
      : null;
    const text = (label || this.select.closest('label'))?.querySelector('.select-pill__label')?.textContent
      || label?.textContent
      || this.select.getAttribute('aria-label');
    if (text) this.button.setAttribute('aria-label', text.trim());
    if (label) label.addEventListener('click', (event) => { event.preventDefault(); this.button.focus(); });
  }

  /** Redraws the button text and the list from the native <select>. */
  sync() {
    const options = [...this.select.options];
    const current = this.select.selectedIndex;
    this.button.querySelector('.cselect__value').textContent = options[current]?.text ?? '';
    this.button.disabled = this.select.disabled;
    this.menu.innerHTML = options.map((option, index) => `
      <li class="cselect__option${index === current ? ' is-selected' : ''}" role="option"
        id="${this.menu.id}-${index}" data-index="${index}" aria-selected="${index === current}"${option.disabled ? ' aria-disabled="true"' : ''}>
        <span class="cselect__text"></span><i class="bi bi-check-lg cselect__check" aria-hidden="true"></i>
      </li>`).join('');
    // textContent: option labels come from the data, never injected as HTML
    this.menu.querySelectorAll('.cselect__text').forEach((span, index) => { span.textContent = options[index].text; });
    this.items = [...this.menu.children];
  }

  bindEvents() {
    this.button.addEventListener('click', (event) => {
      event.preventDefault(); // inside a <label>: do not forward the click to the hidden select
      this.toggle();
    });
    this.button.addEventListener('keydown', (event) => this.handleKeys(event));
    this.menu.addEventListener('keydown', (event) => this.handleKeys(event));
    this.menu.addEventListener('mousedown', (event) => event.preventDefault()); // keep the focus on the button
    this.menu.addEventListener('click', (event) => {
      const item = event.target.closest('.cselect__option');
      if (item && !item.hasAttribute('aria-disabled')) this.choose(Number(item.dataset.index));
    });
    this.menu.addEventListener('mousemove', (event) => {
      const item = event.target.closest('.cselect__option');
      if (item) this.setActive(Number(item.dataset.index), false);
    });

    // Code that focuses the select (validation errors) focuses the button instead
    this.select.addEventListener('focus', () => this.button.focus());
    // Value changed by code, form reset or options replaced: redraw the button
    this.select.addEventListener('change', () => this.sync());
    this.select.form?.addEventListener('reset', () => setTimeout(() => this.sync()));
    new MutationObserver(() => this.sync()).observe(this.select, { childList: true, subtree: true, attributes: true, attributeFilter: ['disabled'] });

    this.onOutside = (event) => { if (!this.wrapper.contains(event.target)) this.close(); };
    this.onViewportChange = (event) => {
      if (event.type === 'scroll' && this.menu.contains(event.target)) return; // scrolling inside the list
      // The page scrolls: the list follows its button; it closes once the button leaves the screen
      const rect = this.button.getBoundingClientRect();
      if (event.type === 'resize' || rect.bottom < 0 || rect.top > window.innerHeight) this.close();
      else this.place();
    };
  }

  handleKeys(event) {
    const { key } = event;
    if (!this.isOpen) {
      if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(key)) {
        event.preventDefault();
        this.open();
      }
      return;
    }
    switch (key) {
      case 'ArrowDown': event.preventDefault(); this.move(1); break;
      case 'ArrowUp': event.preventDefault(); this.move(-1); break;
      case 'Home': event.preventDefault(); this.setActive(0); break;
      case 'End': event.preventDefault(); this.setActive(this.items.length - 1); break;
      case 'Enter':
      case ' ':
        event.preventDefault();
        if (this.activeIndex >= 0) this.choose(this.activeIndex);
        break;
      case 'Escape':
        // preventDefault: inside a modal, Escape closes only the list, not the modal
        event.preventDefault();
        event.stopPropagation();
        this.close();
        break;
      case 'Tab': this.close(); break;
      default:
        if (key.length === 1) this.typeAhead(key);
    }
  }

  /** Typing letters jumps to the first option that starts with them. */
  typeAhead(char) {
    clearTimeout(this.typedTimer);
    this.typed += char.toLowerCase();
    this.typedTimer = setTimeout(() => { this.typed = ''; }, 600);
    const index = this.items.findIndex((item) => item.textContent.trim().toLowerCase().startsWith(this.typed));
    if (index >= 0) this.setActive(index);
  }

  move(step) {
    const count = this.items.length;
    let index = this.activeIndex;
    for (let i = 0; i < count; i += 1) {
      index = (index + step + count) % count;
      if (!this.items[index].hasAttribute('aria-disabled')) break;
    }
    this.setActive(index);
  }

  setActive(index, scroll = true) {
    this.items[this.activeIndex]?.classList.remove('is-active');
    this.activeIndex = index;
    const item = this.items[index];
    if (!item) return;
    item.classList.add('is-active');
    this.button.setAttribute('aria-activedescendant', item.id);
    if (scroll) item.scrollIntoView({ block: 'nearest' });
  }

  toggle() {
    if (this.isOpen) this.close();
    else this.open();
  }

  open() {
    if (this.button.disabled) return;
    CustomSelect.openInstance?.close(); // only one list open at a time
    CustomSelect.openInstance = this;
    this.sync();
    this.isOpen = true;
    this.wrapper.classList.add('is-open');
    this.button.setAttribute('aria-expanded', 'true');
    this.place();
    this.setActive(Math.max(0, this.select.selectedIndex));
    document.addEventListener('mousedown', this.onOutside);
    window.addEventListener('scroll', this.onViewportChange, true);
    window.addEventListener('resize', this.onViewportChange);
  }

  close() {
    if (!this.isOpen) return;
    this.isOpen = false;
    if (CustomSelect.openInstance === this) CustomSelect.openInstance = null;
    this.wrapper.classList.remove('is-open', 'opens-up');
    this.button.setAttribute('aria-expanded', 'false');
    this.button.removeAttribute('aria-activedescendant');
    document.removeEventListener('mousedown', this.onOutside);
    window.removeEventListener('scroll', this.onViewportChange, true);
    window.removeEventListener('resize', this.onViewportChange);
  }

  /**
   * The list uses position: fixed, so it is never cut by a scrolling table
   * or a modal. It opens below the button, or above it if there is no room.
   */
  place() {
    // In a filter pill ("Plan  All"), the list goes under the whole pill, same width
    const anchor = this.select.closest('.select-pill') || this.button;
    const rect = anchor.getBoundingClientRect();
    const gap = 6;
    const menu = this.menu.style;
    menu.minWidth = `${Math.max(rect.width, 120)}px`;
    menu.maxHeight = '';
    const height = Math.min(this.menu.scrollHeight, 300);
    const below = window.innerHeight - rect.bottom - gap - 8;
    const above = rect.top - gap - 8;
    const up = height > below && above > below;
    this.wrapper.classList.toggle('opens-up', up);
    menu.maxHeight = `${Math.min(300, up ? above : below)}px`;
    menu.top = up ? 'auto' : `${rect.bottom + gap}px`;
    menu.bottom = up ? `${window.innerHeight - rect.top + gap}px` : 'auto';
    // Aligned on the start side of the button (left in LTR, right in Arabic)
    const rtl = getComputedStyle(this.button).direction === 'rtl';
    const viewport = document.documentElement.clientWidth;
    const width = this.menu.offsetWidth;
    const margin = 8; // never touch the edges of the screen
    const left = rtl ? rect.right - width : rect.left;
    menu.left = `${Math.min(Math.max(margin, left), viewport - width - margin)}px`;
    menu.right = 'auto';
  }

  choose(index) {
    const changed = index !== this.select.selectedIndex;
    this.select.selectedIndex = index;
    this.close();
    this.button.focus();
    if (changed) {
      this.select.dispatchEvent(new Event('input', { bubbles: true }));
      this.select.dispatchEvent(new Event('change', { bubbles: true }));
    }
    this.sync();
  }

  /** Enhances the selects already in the page and every select added later. */
  static autoEnhance(root = document.body) {
    const enhance = (node) => {
      if (node.nodeType !== 1) return;
      const selects = node.matches('select') ? [node] : node.querySelectorAll('select');
      selects.forEach((select) => {
        if (!select.dataset.enhanced && !select.multiple) new CustomSelect(select);
      });
    };
    enhance(root);
    new MutationObserver((mutations) => {
      mutations.forEach((mutation) => mutation.addedNodes.forEach(enhance));
    }).observe(root, { childList: true, subtree: true });
  }
}
