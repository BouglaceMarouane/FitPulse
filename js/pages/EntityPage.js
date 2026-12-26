/**
 * EntityPage.js — Generic CRUD page. ONE class handles the 5 entities:
 * it receives an entity configuration (members, coaches...) and builds
 * the header, the statistics, the DataTable and the create / edit / view / delete flows.
 */
import { t } from '../core/i18n.js';
import { Auth } from '../core/auth.js';
import { escapeHtml } from '../core/utils.js';
import { toast, confirmDialog, alertBox } from '../core/ui.js';
import { DataTable } from '../components/DataTable.js';
import { FormModal, DetailsModal } from '../components/Modal.js';

export class EntityPage {
  /**
   * @param {object} config entity configuration
   * @param {object} params query parameters from the URL (e.g. { q: 'Youssef' })
   */
  constructor(config, params = {}) {
    this.config = config;
    this.params = params;
    this.tableState = params.q ? { search: params.q } : {};
  }

  get repo() {
    return this.config.repo;
  }

  render(container) {
    const { name, icon } = this.config;
    const canCreate = Auth.can('create');

    container.innerHTML = `
      <section class="page page--entity" aria-labelledby="page-title">
        <header class="page-header">
          <div class="page-header__text">
            <span class="page-header__icon"><i class="bi ${icon}"></i></span>
            <div>
              <h1 class="page-title" id="page-title">${t(`${name}.title`)}</h1>
              <p class="page-subtitle">${t(`${name}.subtitle`)}</p>
            </div>
          </div>
          <div class="page-header__actions">
            ${canCreate
              ? `<button type="button" class="btn btn--primary" data-create><i class="bi bi-plus-lg"></i> ${t(`${name}.add`)}</button>`
              : `<span class="badge badge--neutral"><i class="bi bi-lock"></i>${t('common.readOnly')}</span>`}
          </div>
        </header>
        <div class="mini-stats"></div>
        <div class="panel" data-table></div>
      </section>`;

    this.statsEl = container.querySelector('.mini-stats');
    this.renderStats();

    this.table = new DataTable(container.querySelector('[data-table]'), {
      columns: this.config.columns,
      filters: this.config.filters,
      getData: () => this.repo.getAll(),
      searchText: this.config.searchText,
      cardRenderer: this.config.cardRenderer,
      csvName: name,
      state: this.tableState,
      actions: { edit: Auth.can('update'), delete: Auth.can('delete') },
      onAction: (action, id) => this.handleAction(action, id),
    });

    container.querySelector('[data-create]')?.addEventListener('click', () => this.openForm());
  }

  renderStats() {
    const stats = this.config.stats?.(this.repo.getAll()) || [];
    this.statsEl.innerHTML = stats.map((stat) => `
      <div class="mini-stat">
        <span class="mini-stat__icon"><i class="bi ${stat.icon}"></i></span>
        <div>
          <span class="mini-stat__value">${stat.value}</span>
          <span class="mini-stat__label">${t(stat.label)}</span>
        </div>
      </div>`).join('');
  }

  /** Called after every create / update / delete. */
  refresh() {
    this.renderStats();
    this.table.refresh();
  }

  handleAction(action, id) {
    const item = this.repo.getById(id);
    if (!item) return;
    if (action === 'view') this.openDetails(item);
    if (action === 'edit') this.openForm(item);
    if (action === 'delete') this.confirmDelete(item);
  }

  // ---------- Create & Update ----------

  openForm(item = null) {
    const action = item ? 'update' : 'create';
    if (!Auth.can(action)) {
      alertBox(t('messages.noPermission'), '', 'error');
      return;
    }
    const { name, fields, onChange, formHint, itemName } = this.config;

    new FormModal({
      title: item ? t(`${name}.editTitle`) : t(`${name}.add`),
      icon: item ? 'bi-pencil-square' : 'bi-plus-circle',
      hint: formHint ? t(formHint) : '',
      fields,
      values: item || {},
      context: { id: item?.id },
      onChange,
      onSubmit: (values) => {
        if (item) {
          const updated = this.repo.update(item.id, values);
          toast(t('messages.updated'), 'success', t('messages.updatedText', { name: itemName(updated) }));
        } else {
          const created = this.repo.create(values);
          toast(t('messages.created'), 'success', t('messages.createdText', { name: itemName(created) }));
        }
        this.refresh();
        return true;
      },
    });
  }

  // ---------- Read (details) ----------

  openDetails(item) {
    const { name, icon, detailsRows, detailsHero, itemName } = this.config;
    const canEdit = Auth.can('update');
    const modal = new DetailsModal({
      title: `${t(`${name}.singular`)} · ${itemName(item)}`,
      icon,
      hero: detailsHero ? detailsHero(item) : '',
      rows: detailsRows(item),
      actions: canEdit ? `<button type="button" class="btn btn--outline" data-edit><i class="bi bi-pencil"></i> ${t('common.edit')}</button>` : '',
    });
    modal.dialog.querySelector('[data-edit]')?.addEventListener('click', () => {
      modal.close();
      setTimeout(() => this.openForm(item), 180);
    });
  }

  // ---------- Delete ----------

  async confirmDelete(item) {
    if (!Auth.can('delete')) {
      alertBox(t('messages.noPermission'), '', 'error');
      return;
    }
    const { itemName, deleteWarning, onDelete } = this.config;
    const label = itemName(item);
    const warning = deleteWarning?.(item);

    const confirmed = await confirmDialog({
      title: t('messages.deleteTitle'),
      html: `<p>${escapeHtml(t('messages.deleteText', { name: label }))}</p>
        ${warning ? `<p class="swal-fp__warning"><i class="bi bi-exclamation-triangle"></i> ${escapeHtml(warning)}</p>` : ''}`,
      confirmText: t('messages.deleteConfirm'),
      danger: true,
    });
    if (!confirmed) return;

    onDelete?.(item);
    this.repo.delete(item.id);
    toast(t('messages.deleted'), 'success', t('messages.deletedText', { name: label }));
    this.refresh();
  }

  /** Keeps search/filters/page when the page is re-rendered (language change). */
  saveState() {
    if (this.table) this.tableState = { ...this.table.state };
  }

  destroy() {}
}
