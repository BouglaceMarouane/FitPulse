/**
 * DataTable.js — Reusable list component used by the 5 entities.
 *
 * Features: real-time search (with debouncing), filters, column sorting (asc/desc),
 * pagination (10 / 25 / 50), CSV export, table or card view, and action buttons
 * (view / edit / delete). All clicks are handled with ONE listener (event delegation).
 */
import { t, i18n } from '../core/i18n.js';
import { debounce, escapeHtml, downloadCSV, today } from '../core/utils.js';
import { toast } from '../core/ui.js';

const PAGE_SIZES = [10, 25, 50];

export class DataTable {
  /**
   * @param {HTMLElement} container
   * @param {object} config  columns, filters, getData, searchText, actions, cardRenderer,
   *                         csvName, onAction, state (to restore a previous state)
   */
  constructor(container, config) {
    this.container = container;
    this.config = config;
    this.state = {
      search: '',
      filters: {},
      sortKey: null,
      sortDir: 'asc',
      page: 1,
      pageSize: 10,
      view: config.cardRenderer ? 'cards' : 'table',
      ...config.state,
    };
    this.render();
    this.bindEvents();
  }

  // ---------- Data pipeline: filter -> search -> sort -> paginate ----------

  getRows() {
    const { columns, filters = [], getData, searchText } = this.config;
    const { search, filters: active, sortKey, sortDir } = this.state;
    const query = search.trim().toLowerCase();

    let rows = getData();

    // 1. Filters (each filter can define its own match function)
    filters.forEach((filter) => {
      const value = active[filter.key];
      if (!value) return;
      rows = rows.filter((item) =>
        filter.match ? filter.match(item, value) : String(item[filter.key]) === value
      );
    });

    // 2. Real-time search
    if (query) rows = rows.filter((item) => searchText(item).toLowerCase().includes(query));

    // 3. Sorting
    if (sortKey) {
      const column = columns.find((col) => col.key === sortKey);
      const valueOf = column.sortValue || ((item) => item[sortKey]);
      const direction = sortDir === 'asc' ? 1 : -1;
      rows = [...rows].sort((a, b) => {
        const va = valueOf(a);
        const vb = valueOf(b);
        if (typeof va === 'number' && typeof vb === 'number') return (va - vb) * direction;
        return String(va ?? '').localeCompare(String(vb ?? ''), i18n.locale, { numeric: true }) * direction;
      });
    }
    return rows;
  }

  // ---------- Rendering ----------

  render() {
    const { filters = [], cardRenderer } = this.config;
    const { search, filters: active, view } = this.state;

    this.container.innerHTML = `
      <div class="dt">
        <div class="dt__toolbar">
          <label class="search-box">
            <i class="bi bi-search"></i>
            <input type="search" class="search-box__input" value="${escapeHtml(search)}"
              placeholder="${t('common.search')}" aria-label="${t('common.search')}">
          </label>
          <div class="dt__filters">
            ${filters.map((filter) => `
              <label class="select-pill">
                <span class="select-pill__label">${t(filter.label)}</span>
                <select class="select-pill__select" data-filter="${filter.key}">
                  <option value="">${t('common.all')}</option>
                  ${this.filterOptions(filter).map((opt) => `
                    <option value="${escapeHtml(opt.value)}"${active[filter.key] === opt.value ? ' selected' : ''}>${escapeHtml(opt.label)}</option>`).join('')}
                </select>
              </label>`).join('')}
          </div>
          <div class="dt__tools">
            ${cardRenderer ? `
              <div class="segmented" role="group" aria-label="${t('common.tableView')} / ${t('common.cardView')}">
                <button type="button" class="segmented__btn${view === 'cards' ? ' is-active' : ''}" data-view="cards" title="${t('common.cardView')}" aria-label="${t('common.cardView')}"><i class="bi bi-grid-3x3-gap"></i></button>
                <button type="button" class="segmented__btn${view === 'table' ? ' is-active' : ''}" data-view="table" title="${t('common.tableView')}" aria-label="${t('common.tableView')}"><i class="bi bi-list-ul"></i></button>
              </div>` : ''}
            <button type="button" class="btn btn--outline" data-export>
              <i class="bi bi-download"></i><span>${t('common.exportCsv')}</span>
            </button>
          </div>
        </div>
        <div class="dt__body"></div>
        <div class="dt__footer"></div>
      </div>`;

    this.body = this.container.querySelector('.dt__body');
    this.footer = this.container.querySelector('.dt__footer');
    this.renderBody();
  }

  filterOptions(filter) {
    if (typeof filter.options === 'function') return filter.options();
    return filter.options.map((value) => ({ value, label: t(`options.${filter.optionGroup}.${value}`) }));
  }

  renderBody() {
    const rows = this.getRows();
    const { page, pageSize, view } = this.state;
    const pageCount = Math.max(1, Math.ceil(rows.length / pageSize));
    if (page > pageCount) this.state.page = pageCount;

    const start = (this.state.page - 1) * pageSize;
    const pageRows = rows.slice(start, start + pageSize);

    if (rows.length === 0) {
      this.body.innerHTML = `
        <div class="empty-state">
          <i class="bi bi-search"></i>
          <h3>${t('common.noResults')}</h3>
          <p>${t('common.noResultsHint')}</p>
        </div>`;
    } else if (view === 'cards' && this.config.cardRenderer) {
      this.body.innerHTML = `<div class="card-grid">${pageRows
        .map((item) => this.config.cardRenderer(item, this.actionButtons(item)))
        .join('')}</div>`;
    } else {
      this.body.innerHTML = this.tableHTML(pageRows);
    }
    this.renderFooter(rows.length, pageCount);
  }

  tableHTML(rows) {
    const { columns } = this.config;
    const { sortKey, sortDir } = this.state;
    const cls = (col) => (col.className ? ` class="${col.className}"` : '');
    const head = columns.map((col) => {
      const label = t(col.label);
      if (col.sortable === false) return `<th scope="col"${cls(col)}>${label}</th>`;
      const isSorted = sortKey === col.key;
      const ariaSort = isSorted ? (sortDir === 'asc' ? 'ascending' : 'descending') : 'none';
      const icon = isSorted ? (sortDir === 'asc' ? 'bi-sort-up' : 'bi-sort-down') : 'bi-arrow-down-up';
      return `<th scope="col" aria-sort="${ariaSort}"${cls(col)}>
          <button type="button" class="th-sort${isSorted ? ' is-sorted' : ''}" data-sort="${col.key}" title="${t('common.sortBy', { col: label })}">
            ${label} <i class="bi ${icon}"></i>
          </button>
        </th>`;
    }).join('');

    const body = rows.map((item) => `
      <tr data-id="${item.id}">
        ${columns.map((col) => `<td data-label="${escapeHtml(t(col.label))}"${cls(col)}>${col.render ? col.render(item) : escapeHtml(item[col.key])}</td>`).join('')}
        <td class="td-actions">${this.actionButtons(item)}</td>
      </tr>`).join('');

    return `
      <div class="table-wrap">
        <table class="table">
          <thead><tr>${head}<th scope="col" class="th-actions">${t('common.actions')}</th></tr></thead>
          <tbody>${body}</tbody>
        </table>
      </div>`;
  }

  actionButtons(item) {
    const { actions = {} } = this.config;
    const btn = (action, icon, label, extra = '') =>
      `<button type="button" class="icon-btn icon-btn--sm ${extra}" data-action="${action}" data-id="${item.id}" title="${label}" aria-label="${label}"><i class="bi ${icon}"></i></button>`;
    return `<div class="row-actions">
      ${btn('view', 'bi-eye', t('common.view'))}
      ${actions.edit ? btn('edit', 'bi-pencil', t('common.edit')) : ''}
      ${actions.delete ? btn('delete', 'bi-trash3', t('common.delete'), 'icon-btn--danger') : ''}
    </div>`;
  }

  renderFooter(total, pageCount) {
    const { page, pageSize } = this.state;
    const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
    const to = Math.min(page * pageSize, total);

    this.footer.innerHTML = `
      <label class="dt__size">
        <span>${t('common.perPage')}</span>
        <select class="input input--sm" data-page-size>
          ${PAGE_SIZES.map((size) => `<option value="${size}"${size === pageSize ? ' selected' : ''}>${size}</option>`).join('')}
        </select>
      </label>
      <span class="dt__info">${t('common.showing', { from: i18n.formatNumber(from), to: i18n.formatNumber(to), total: i18n.formatNumber(total) })}</span>
      <nav class="pagination" aria-label="Pagination">
        <button type="button" class="page-btn" data-page="${page - 1}" ${page === 1 ? 'disabled' : ''} aria-label="${t('common.previous')}"><i class="bi bi-chevron-left flip-rtl"></i></button>
        ${this.pageNumbers(page, pageCount).map((n) => n === '…'
          ? '<span class="page-gap">…</span>'
          : `<button type="button" class="page-btn${n === page ? ' is-active' : ''}" data-page="${n}"${n === page ? ' aria-current="page"' : ''}>${n}</button>`).join('')}
        <button type="button" class="page-btn" data-page="${page + 1}" ${page === pageCount ? 'disabled' : ''} aria-label="${t('common.next')}"><i class="bi bi-chevron-right flip-rtl"></i></button>
      </nav>`;
  }

  /** Builds a short list of page numbers: 1 … 4 5 6 … 12 */
  pageNumbers(current, count) {
    if (count <= 7) return Array.from({ length: count }, (_, i) => i + 1);
    const pages = new Set([1, count, current, current - 1, current + 1]);
    const sorted = [...pages].filter((n) => n >= 1 && n <= count).sort((a, b) => a - b);
    return sorted.reduce((acc, n, i) => {
      if (i > 0 && n - sorted[i - 1] > 1) acc.push('…');
      acc.push(n);
      return acc;
    }, []);
  }

  // ---------- Events (event delegation: one listener for many buttons) ----------

  bindEvents() {
    // Debounced search: filtering happens 300 ms after the user stops typing
    const runSearch = debounce((value) => {
      this.state.search = value;
      this.state.page = 1;
      this.renderBody();
    }, 300);

    this.container.addEventListener('input', (event) => {
      if (event.target.matches('.search-box__input')) runSearch(event.target.value);
    });

    this.container.addEventListener('change', (event) => {
      const target = event.target;
      if (target.dataset.filter) {
        this.state.filters[target.dataset.filter] = target.value;
        this.state.page = 1;
        this.renderBody();
      } else if (target.matches('[data-page-size]')) {
        this.state.pageSize = Number(target.value);
        this.state.page = 1;
        this.renderBody();
      }
    });

    this.container.addEventListener('click', (event) => {
      const sortBtn = event.target.closest('[data-sort]');
      const pageBtn = event.target.closest('[data-page]');
      const actionBtn = event.target.closest('[data-action]');
      const viewBtn = event.target.closest('[data-view]');

      if (sortBtn) this.sortBy(sortBtn.dataset.sort);
      else if (pageBtn && !pageBtn.disabled) this.goTo(Number(pageBtn.dataset.page));
      else if (actionBtn) this.config.onAction(actionBtn.dataset.action, actionBtn.dataset.id);
      else if (viewBtn) this.setView(viewBtn.dataset.view);
      else if (event.target.closest('[data-export]')) this.exportCSV();
    });
  }

  sortBy(key) {
    if (this.state.sortKey === key) {
      this.state.sortDir = this.state.sortDir === 'asc' ? 'desc' : 'asc';
    } else {
      this.state.sortKey = key;
      this.state.sortDir = 'asc';
    }
    this.renderBody();
  }

  goTo(page) {
    this.state.page = page;
    this.renderBody();
    this.container.querySelector('.dt__body').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  setView(view) {
    this.state.view = view;
    this.container.querySelectorAll('[data-view]').forEach((btn) =>
      btn.classList.toggle('is-active', btn.dataset.view === view)
    );
    this.renderBody();
  }

  /** Exports the filtered + sorted rows (all pages) to a CSV file. */
  exportCSV() {
    const { columns, csvName } = this.config;
    const rows = this.getRows();
    const headers = columns.map((col) => t(col.label));
    const lines = rows.map((item) => columns.map((col) => (col.csv ? col.csv(item) : item[col.key])));
    downloadCSV(`${csvName}_${today()}.csv`, headers, lines);
    toast(t('messages.exported', { n: rows.length }));
  }

  refresh() {
    this.renderBody();
  }
}
