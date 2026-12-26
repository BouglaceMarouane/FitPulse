/**
 * app.js — Entry point of the management application (app.html).
 * Checks the session, loads the data, builds the layout (sidebar, navbar)
 * and shows the right page with the router.
 */
import { Auth } from './core/auth.js';
import { i18n, t } from './core/i18n.js';
import { Theme, bindThemeToggles } from './core/theme.js';
import { db, initDatabase, resetDatabase, coachName } from './core/db.js';
import { Router } from './core/router.js';
import { Storage } from './core/storage.js';
import { toast, confirmDialog, watchConnection, registerServiceWorker } from './core/ui.js';
import { debounce, escapeHtml, $, $$ } from './core/utils.js';
import { avatar } from './entities/helpers.js';
import { mountLangSwitchers } from './components/LangSwitcher.js';
import { CustomSelect } from './components/CustomSelect.js';
import { DashboardPage } from './pages/DashboardPage.js';
import { EntityPage } from './pages/EntityPage.js';
import { membersConfig } from './entities/members.js';
import { coachesConfig } from './entities/coaches.js';
import { classesConfig } from './entities/classes.js';
import { subscriptionsConfig } from './entities/subscriptions.js';
import { equipmentConfig } from './entities/equipment.js';

class App {
  constructor() {
    this.main = $('#main');
    this.page = null;
    this.routeName = null;
  }

  async start() {
    Theme.init();
    if (!Auth.requireAuth()) return;
    Auth.guardPage();
    CustomSelect.autoEnhance(); // styled dropdowns for every <select> of the app
    i18n.apply();

    try {
      await initDatabase();
    } catch (error) {
      console.error(error);
      toast(t('messages.error'), 'error');
    }

    this.renderUser();
    this.bindLayout();
    this.bindGlobalSearch();
    watchConnection();
    registerServiceWorker();

    // Re-render the current page when the language or the theme changes
    i18n.onChange(() => this.rerender());
    Theme.onChange(() => {
      if (this.routeName === 'dashboard') this.rerender();
    });

    this.router = new Router({
      dashboard: () => new DashboardPage(),
      members: (params) => new EntityPage(membersConfig, params),
      coaches: (params) => new EntityPage(coachesConfig, params),
      classes: (params) => new EntityPage(classesConfig, params),
      subscriptions: (params) => new EntityPage(subscriptionsConfig, params),
      equipment: (params) => new EntityPage(equipmentConfig, params),
    }, (page, name) => this.show(page, name));

    this.router.resolve();
    document.body.classList.remove('is-loading');
  }

  /** Displays a page inside <main>. */
  show(page, name) {
    this.page?.destroy();
    this.page = page;
    this.routeName = name;
    this.main.classList.remove('page-enter');
    void this.main.offsetWidth; // restart the CSS animation
    this.main.classList.add('page-enter');
    page.render(this.main);

    document.title = `${t(`nav.${name}`)} · FitPulse`;
    $$('.sidebar__link').forEach((link) => {
      const active = link.dataset.route === name;
      link.classList.toggle('is-active', active);
      if (active) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    });
    this.closeMobileMenu();
    window.scrollTo({ top: 0 });
  }

  rerender() {
    if (!this.page) return;
    this.page.saveState();
    this.page.destroy();
    this.page.render(this.main);
    document.title = `${t(`nav.${this.routeName}`)} · FitPulse`;
    this.renderUser();
  }

  renderUser() {
    const session = Auth.getSession();
    const [first, last = ''] = session.name.split(' ');
    $$('.js-user-name').forEach((el) => { el.textContent = session.name; });
    $$('.js-user-role').forEach((el) => { el.textContent = t(`common.role.${session.role}`); });
    $$('.js-user-avatar').forEach((el) => { el.innerHTML = avatar({ firstName: first, lastName: last }); });
    // Permissions: only the admin can reset the data
    $$('.js-admin-only').forEach((el) => { el.hidden = !Auth.can('reset'); });
  }

  bindLayout() {
    bindThemeToggles();

    // Sidebar: collapsed on desktop, off-canvas on mobile
    if (Storage.get('sidebarCollapsed', false)) document.body.classList.add('sidebar-collapsed');
    $('#sidebar-toggle').addEventListener('click', () => {
      if (window.matchMedia('(max-width: 960px)').matches) {
        document.body.classList.toggle('sidebar-open');
      } else {
        document.body.classList.toggle('sidebar-collapsed');
        Storage.set('sidebarCollapsed', document.body.classList.contains('sidebar-collapsed'));
      }
    });
    $('#sidebar-overlay').addEventListener('click', () => this.closeMobileMenu());
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') this.closeMobileMenu();
    });

    // Language selector (custom dropdown component)
    mountLangSwitchers();

    // User menu (dropdown)
    const menuBtn = $('#user-menu-btn');
    const menu = $('#user-menu');
    menuBtn.addEventListener('click', (event) => {
      event.stopPropagation();
      const open = menu.hidden;
      menu.hidden = !open;
      menuBtn.setAttribute('aria-expanded', String(open));
    });
    document.addEventListener('click', (event) => {
      if (!menu.hidden && !menu.contains(event.target)) {
        menu.hidden = true;
        menuBtn.setAttribute('aria-expanded', 'false');
      }
    });

    $$('.js-logout').forEach((btn) => btn.addEventListener('click', () => this.logout()));
    $$('.js-reset').forEach((btn) => btn.addEventListener('click', () => this.resetData()));
  }

  closeMobileMenu() {
    document.body.classList.remove('sidebar-open');
  }

  async logout() {
    const ok = await confirmDialog({
      title: t('messages.logoutTitle'),
      html: escapeHtml(t('messages.logoutText')),
      confirmText: t('messages.logoutConfirm'),
      icon: 'question',
    });
    if (ok) Auth.logout();
  }

  async resetData() {
    if (!Auth.can('reset')) return;
    const ok = await confirmDialog({
      title: t('messages.resetTitle'),
      html: escapeHtml(t('messages.resetText')),
      confirmText: t('messages.resetConfirm'),
      danger: true,
    });
    if (!ok) return;
    await resetDatabase();
    this.rerender();
    toast(t('messages.resetDone'));
  }

  /** Search across members, coaches, classes and equipment from the navbar. */
  bindGlobalSearch() {
    const input = $('#global-search');
    const results = $('#global-results');

    const search = debounce((query) => {
      const q = query.trim().toLowerCase();
      if (q.length < 2) {
        results.hidden = true;
        return;
      }
      const sources = [
        { route: 'members', icon: 'bi-people', items: db.members.getAll(), text: (m) => `${m.firstName} ${m.lastName}`, sub: (m) => m.email },
        { route: 'coaches', icon: 'bi-person-badge', items: db.coaches.getAll(), text: (c) => `${c.firstName} ${c.lastName}`, sub: (c) => i18n.option('category', c.specialty) },
        { route: 'classes', icon: 'bi-calendar2-week', items: db.classes.getAll(), text: (c) => c.title, sub: (c) => `${i18n.option('day', c.day)} ${c.time} · ${coachName(c.coachId)}` },
        { route: 'equipment', icon: 'bi-tools', items: db.equipment.getAll(), text: (e) => e.name, sub: (e) => e.brand },
      ];
      const found = sources.flatMap((source) =>
        source.items
          .filter((item) => source.text(item).toLowerCase().includes(q))
          .slice(0, 3)
          .map((item) => ({ ...source, label: source.text(item), detail: source.sub(item) }))
      );

      results.innerHTML = found.length
        ? found.map((r) => `
            <li>
              <a class="search-result" href="#/${r.route}?q=${encodeURIComponent(r.label)}">
                <i class="bi ${r.icon}"></i>
                <span><strong>${escapeHtml(r.label)}</strong><small>${t(`nav.${r.route}`)} · ${escapeHtml(r.detail)}</small></span>
              </a>
            </li>`).join('')
        : `<li class="search-empty">${escapeHtml(t('search.noResults', { q: query }))}</li>`;
      results.hidden = false;
    }, 250);

    input.addEventListener('input', () => search(input.value));
    input.addEventListener('focus', () => { if (input.value.trim().length >= 2) search(input.value); });
    results.addEventListener('click', () => {
      results.hidden = true;
      input.value = '';
    });
    document.addEventListener('click', (event) => {
      if (!event.target.closest('.global-search')) results.hidden = true;
    });
    // Keyboard shortcut: "/" focuses the search
    document.addEventListener('keydown', (event) => {
      if (event.key === '/' && !['INPUT', 'SELECT', 'TEXTAREA'].includes(document.activeElement.tagName) && !document.querySelector('dialog[open]')) {
        event.preventDefault();
        input.focus();
      }
    });
  }
}

new App().start();
