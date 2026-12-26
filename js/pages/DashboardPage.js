/**
 * DashboardPage.js — Dashboard with KPI cards, 7 Chart.js charts and dynamic filters
 * (period: day / week / month / year, plan, class category). Every filter change
 * recomputes the statistics and redraws the charts automatically.
 */
import { db, coachName } from '../core/db.js';
import { t, i18n } from '../core/i18n.js';
import { Auth } from '../core/auth.js';
import { Theme } from '../core/theme.js';
import { Storage } from '../core/storage.js';
import { STATUS, ORDER, categorical, colorOf } from '../core/palette.js';
import { escapeHtml, toISODate, parseDate, today, addDays, countBy, sumBy, percentChange } from '../core/utils.js';
import { avatar, chip } from '../entities/helpers.js';
import { DAYS } from '../entities/classes.js';
import { membersConfig } from '../entities/members.js';
import { PLANS } from '../entities/subscriptions.js';
import { pendingRequests, convertRequest } from '../entities/requests.js';
import { FormModal } from '../components/Modal.js';
import { toast, confirmDialog } from '../core/ui.js';

const PERIOD_BUCKETS = { day: 14, week: 12, month: 12, year: 3 };
const LIME = '#c6f432';

export class DashboardPage {
  constructor() {
    this.charts = [];
    this.filters = Storage.get('dashboardFilters', { period: 'month', plan: '', category: '' });
  }

  // ---------- Time buckets (the X axis of the time charts) ----------

  /** Returns the list of periods to display, e.g. the last 12 months. */
  buildBuckets(period) {
    const count = PERIOD_BUCKETS[period];
    const now = parseDate(today());
    const buckets = [];

    for (let i = count - 1; i >= 0; i -= 1) {
      let start;
      let end;
      let label;
      if (period === 'day') {
        start = end = toISODate(new Date(now.getFullYear(), now.getMonth(), now.getDate() - i));
        label = i18n.formatDate(start, { day: '2-digit', month: 'short' });
      } else if (period === 'week') {
        const monday = new Date(now);
        monday.setDate(now.getDate() - ((now.getDay() + 6) % 7) - i * 7);
        start = toISODate(monday);
        end = addDays(start, 6);
        label = i18n.formatDate(start, { day: '2-digit', month: 'short' });
      } else if (period === 'month') {
        const first = new Date(now.getFullYear(), now.getMonth() - i, 1);
        start = toISODate(first);
        end = toISODate(new Date(first.getFullYear(), first.getMonth() + 1, 0));
        label = i18n.formatDate(start, { month: 'short', year: '2-digit' });
      } else {
        const year = now.getFullYear() - i;
        start = `${year}-01-01`;
        end = `${year}-12-31`;
        label = String(year);
      }
      buckets.push({ start, end, label });
    }
    return buckets;
  }

  inBucket(iso, bucket) {
    return iso >= bucket.start && iso <= bucket.end;
  }

  // ---------- Data preparation ----------

  getData() {
    const { period, plan, category } = this.filters;
    const members = db.members.getAll();
    const subscriptions = db.subscriptions.getAll().filter((s) => !plan || s.plan === plan);
    const classes = db.classes.getAll().filter((c) => !category || c.category === category);
    const coaches = db.coaches.getAll();
    const equipment = db.equipment.getAll();
    const buckets = this.buildBuckets(period);
    const current = buckets[buckets.length - 1];
    const previous = buckets[buckets.length - 2];
    const now = today();

    const paid = subscriptions.filter((s) => s.paymentStatus === 'paid');
    const revenueIn = (bucket) => sumBy(paid.filter((s) => this.inBucket(s.startDate, bucket)), (s) => s.price);
    const joinsIn = (bucket) => members.filter((m) => this.inBucket(m.joinDate, bucket)).length;

    const capacity = sumBy(classes, (c) => c.capacity);
    const enrolled = sumBy(classes, (c) => c.enrolled);
    const activeMembers = members.filter((m) => m.status === 'active').length;
    const goodEquipment = equipment.filter((e) => e.condition === 'good').length;

    return {
      members, subscriptions, classes, coaches, equipment, buckets, current, previous,
      revenueSeries: buckets.map(revenueIn),
      joinsSeries: buckets.map(joinsIn),
      revenue: revenueIn(current),
      revenueTrend: percentChange(revenueIn(current), revenueIn(previous)),
      joins: joinsIn(current),
      joinsTrend: percentChange(joinsIn(current), joinsIn(previous)),
      activeMembers,
      activeSubs: subscriptions.filter((s) => s.startDate <= now && s.endDate >= now).length,
      expiring: subscriptions.filter((s) => s.endDate >= now && s.endDate <= addDays(now, 7)).length,
      activeCoaches: coaches.filter((c) => c.status === 'active').length,
      onLeave: coaches.filter((c) => c.status !== 'active').length,
      fillRate: capacity ? Math.round((enrolled / capacity) * 100) : 0,
      activeRate: members.length ? Math.round((activeMembers / members.length) * 100) : 0,
      equipmentRate: equipment.length ? Math.round((goodEquipment / equipment.length) * 100) : 0,
      attention: equipment.length - goodEquipment,
    };
  }

  // ---------- Rendering ----------

  render(container) {
    this.container = container;
    container.innerHTML = `
      <section class="page page--dashboard" aria-labelledby="page-title">
        <header class="page-header">
          <div class="page-header__text">
            <span class="page-header__icon"><i class="bi bi-grid-1x2"></i></span>
            <div>
              <h1 class="page-title" id="page-title">${t('dashboard.pageTitle')}</h1>
              <p class="page-subtitle">${i18n.formatDate(today(), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</p>
            </div>
          </div>
          <div class="dash-filters" role="group" aria-label="${t('common.filters')}">
            <div class="segmented segmented--lg" role="radiogroup" aria-label="${t('dashboard.filters.period')}">
              ${Object.keys(PERIOD_BUCKETS).map((p) => `
                <button type="button" role="radio" class="segmented__btn${this.filters.period === p ? ' is-active' : ''}"
                  aria-checked="${this.filters.period === p}" data-period="${p}">${t(`dashboard.period.${p}`)}</button>`).join('')}
            </div>
            <label class="select-pill">
              <span class="select-pill__label">${t('dashboard.filters.plan')}</span>
              <select class="select-pill__select" data-dash-filter="plan">
                <option value="">${t('common.all')}</option>
                ${ORDER.plan.map((p) => `<option value="${p}"${this.filters.plan === p ? ' selected' : ''}>${i18n.option('plan', p)}</option>`).join('')}
              </select>
            </label>
            <label class="select-pill">
              <span class="select-pill__label">${t('dashboard.filters.category')}</span>
              <select class="select-pill__select" data-dash-filter="category">
                <option value="">${t('common.all')}</option>
                ${ORDER.category.map((c) => `<option value="${c}"${this.filters.category === c ? ' selected' : ''}>${i18n.option('category', c)}</option>`).join('')}
              </select>
            </label>
          </div>
        </header>
        <div class="dash-content"></div>
      </section>`;

    this.content = container.querySelector('.dash-content');
    this.bindFilters();
    this.renderContent();
  }

  bindFilters() {
    this.container.querySelector('.dash-filters').addEventListener('click', (event) => {
      const button = event.target.closest('[data-period]');
      if (!button) return;
      this.filters.period = button.dataset.period;
      this.container.querySelectorAll('[data-period]').forEach((b) => {
        b.classList.toggle('is-active', b === button);
        b.setAttribute('aria-checked', String(b === button));
      });
      this.update();
    });
    this.container.querySelector('.dash-filters').addEventListener('change', (event) => {
      const key = event.target.dataset.dashFilter;
      if (!key) return;
      this.filters[key] = event.target.value;
      this.update();
    });
  }

  /** Filters changed: save them and redraw everything. */
  update() {
    Storage.set('dashboardFilters', this.filters);
    this.renderContent();
  }

  renderContent() {
    this.destroyCharts();
    const data = this.getData();
    const periodText = t(`dashboard.currentPeriod.${this.filters.period}`);

    this.content.innerHTML = `
      <div class="dash-grid">
        ${this.heroHTML(data)}
        ${this.upcomingHTML()}
      </div>

      <div class="kpi-grid">
        ${this.kpiHTML('bi-people', t('dashboard.kpi.totalMembers'), i18n.formatNumber(data.members.length), `${data.activeRate}% ${t('members.stats.active').toLowerCase()}`)}
        ${this.kpiHTML('bi-cash-stack', `${t('dashboard.kpi.revenue')} · ${periodText}`, i18n.formatMoney(data.revenue), '', data.revenueTrend, true)}
        ${this.kpiHTML('bi-person-plus', `${t('dashboard.kpi.newMembers')} · ${periodText}`, i18n.formatNumber(data.joins), '', data.joinsTrend)}
        ${this.kpiHTML('bi-credit-card-2-front', t('dashboard.kpi.activeSubs'), i18n.formatNumber(data.activeSubs), this.filters.plan ? i18n.option('plan', this.filters.plan) : '')}
        ${this.kpiHTML('bi-hourglass-split', t('dashboard.kpi.expiring'), i18n.formatNumber(data.expiring), t('dashboard.kpi.next7days'), null, false, data.expiring > 0 ? 'warning' : '')}
        ${this.kpiHTML('bi-person-badge', t('dashboard.kpi.coaches'), i18n.formatNumber(data.activeCoaches), t('dashboard.kpi.onLeave', { n: data.onLeave }))}
        ${this.kpiHTML('bi-calendar2-week', t('dashboard.kpi.classes'), i18n.formatNumber(data.classes.length), t('dashboard.kpi.avgFill', { p: data.fillRate }))}
        ${this.kpiHTML('bi-wrench-adjustable', t('dashboard.kpi.equipment'), i18n.formatNumber(data.attention), t('dashboard.kpi.needAttention'), null, false, data.attention > 0 ? 'critical' : '')}
      </div>

      ${this.requestsHTML()}

      <div class="chart-grid">
        ${this.chartCardHTML('revenue', 'bi-graph-up-arrow', 'chart-card--wide')}
        ${this.chartCardHTML('plans', 'bi-pie-chart')}
        ${this.chartCardHTML('newMembers', 'bi-person-plus')}
        ${this.chartCardHTML('payments', 'bi-bar-chart-steps')}
        ${this.chartCardHTML('goals', 'bi-trophy')}
        ${this.chartCardHTML('enrollment', 'bi-bar-chart')}
        ${this.chartCardHTML('categories', 'bi-bullseye')}
        ${this.recentMembersHTML(data)}
      </div>`;

    this.drawCharts(data);
    this.bindChartTableToggles();
    this.bindRequests();
  }

  heroHTML(data) {
    const session = Auth.getSession();
    const hour = new Date().getHours();
    const greeting = hour < 12 ? 'morning' : hour < 18 ? 'afternoon' : 'evening';
    const rings = [
      { label: t('dashboard.rings.occupancy'), value: data.fillRate, color: LIME },
      { label: t('dashboard.rings.activeMembers'), value: data.activeRate, color: categorical()[2] },
      { label: t('dashboard.rings.equipment'), value: data.equipmentRate, color: categorical()[0] },
    ];
    // Three concentric SVG rings (like activity rings): circumference = 2πr
    const circles = rings.map((ring, i) => {
      const r = 54 - i * 14;
      const c = 2 * Math.PI * r;
      return `
        <circle class="rings__track" cx="64" cy="64" r="${r}"></circle>
        <circle class="rings__value" cx="64" cy="64" r="${r}" stroke="${ring.color}"
          stroke-dasharray="${c}" stroke-dashoffset="${c}" style="--target:${c * (1 - ring.value / 100)}"></circle>`;
    }).join('');

    return `
      <article class="hero-card">
        <div class="hero-card__content">
          <p class="hero-card__greeting">${t(`dashboard.greeting.${greeting}`)}, ${escapeHtml(session?.name || '')} 👋</p>
          <h2 class="hero-card__title">${t('dashboard.overviewTitle')}</h2>
          <p class="hero-card__text">${t('dashboard.overviewText')}</p>
          <div class="rings">
            <svg class="rings__svg" viewBox="0 0 128 128" role="img" aria-label="${rings.map((r) => `${r.label} ${r.value}%`).join(', ')}">${circles}</svg>
            <ul class="rings__legend">
              ${rings.map((ring) => `
                <li>
                  <span class="rings__dot" style="--dot:${ring.color}"></span>
                  <span class="rings__label">${ring.label}</span>
                  <strong class="rings__val">${ring.value}%</strong>
                </li>`).join('')}
            </ul>
          </div>
        </div>
        <div class="hero-card__media" aria-hidden="true"></div>
      </article>`;
  }

  upcomingHTML() {
    const now = new Date();
    const todayKey = DAYS[(now.getDay() + 6) % 7];
    const tomorrowKey = DAYS[now.getDay() % 7];
    const time = now.toTimeString().slice(0, 5);
    const classes = db.classes.getAll();

    const list = [
      ...classes.filter((c) => c.day === todayKey && c.time >= time).map((c) => ({ ...c, when: t('common.today') })),
      ...classes.filter((c) => c.day === tomorrowKey).map((c) => ({ ...c, when: t('common.tomorrow') })),
    ]
      .sort((a, b) => (a.when === b.when ? a.time.localeCompare(b.time) : 0))
      .slice(0, 5);

    return `
      <article class="panel list-card">
        <header class="card-head">
          <h2 class="card-head__title"><i class="bi bi-calendar-event"></i> ${t('dashboard.upcoming')}</h2>
          <a class="link" href="#/classes">${t('common.seeAll')}</a>
        </header>
        ${list.length ? `<ul class="upcoming">
          ${list.map((c) => `
            <li class="upcoming__item">
              <img class="upcoming__img" src="assets/images/classes/${c.category}.jpg" alt="" loading="lazy">
              <div class="upcoming__text">
                <span class="upcoming__title">${escapeHtml(c.title)}</span>
                <span class="upcoming__sub">${t('dashboard.with', { name: escapeHtml(coachName(c.coachId)) })} · ${t('dashboard.spots', { n: c.enrolled, max: c.capacity })}</span>
              </div>
              <div class="upcoming__when">
                <span>${c.when}</span>
                <strong class="num">${c.time}</strong>
              </div>
            </li>`).join('')}
        </ul>` : `<p class="muted">${t('dashboard.noClasses')}</p>`}
      </article>`;
  }

  /** Requests sent from the public site; an admin can convert or dismiss them. */
  requestsHTML() {
    const requests = pendingRequests();
    const canEdit = Auth.can('create');
    const shown = requests.slice(0, 5);
    return `
      <article class="panel list-card requests-card">
        <header class="card-head">
          <div>
            <h2 class="card-head__title"><i class="bi bi-inbox"></i> ${t('requests.title')}
              <span class="count-pill num${requests.length ? ' is-active' : ''}">${i18n.formatNumber(requests.length)}</span></h2>
            <p class="card-head__sub">${t('requests.sub')}</p>
          </div>
        </header>
        ${shown.length ? `<ul class="leads">
          ${shown.map((r) => `
            <li class="lead">
              ${avatar(r)}
              <div class="lead__who">
                <span class="lead__name">${escapeHtml(`${r.firstName} ${r.lastName}`)}</span>
                <span class="lead__contact"><span dir="ltr">${escapeHtml(r.email)}</span><span class="lead__sep" aria-hidden="true">·</span><span class="num" dir="ltr">${escapeHtml(r.phone)}</span></span>
              </div>
              <div class="lead__offer">${chip('plan', r.offer, 'offer')}</div>
              <span class="lead__date num">${i18n.formatDate(r.date, { day: '2-digit', month: 'short' })}</span>
              ${canEdit ? `<div class="lead__actions">
                <button type="button" class="btn btn--primary btn--sm" data-convert="${r.id}"><i class="bi bi-person-check"></i> ${t('requests.convert')}</button>
                <button type="button" class="icon-btn icon-btn--sm" data-dismiss="${r.id}" title="${t('requests.dismiss')}" aria-label="${t('requests.dismiss')} · ${escapeHtml(`${r.firstName} ${r.lastName}`)}"><i class="bi bi-x-lg"></i></button>
              </div>` : ''}
            </li>`).join('')}
        </ul>` : `<p class="requests-card__empty muted"><i class="bi bi-check2-all"></i> ${t('requests.empty')}</p>`}
      </article>`;
  }

  bindRequests() {
    this.content.querySelector('.requests-card')?.addEventListener('click', (event) => {
      const convert = event.target.closest('[data-convert]');
      const dismiss = event.target.closest('[data-dismiss]');
      if (convert) this.openConvert(convert.dataset.convert);
      if (dismiss) this.dismissRequest(dismiss.dataset.dismiss);
    });
  }

  /** Opens the member form pre-filled with the request; on save the request becomes a member. */
  openConvert(id) {
    const request = db.requests.getById(id);
    if (!request || !Auth.can('create')) return;
    const name = `${request.firstName} ${request.lastName}`;
    const offer = i18n.option('offer', request.offer);
    new FormModal({
      title: t('requests.convertTitle', { name }),
      icon: 'bi-person-check',
      hint: t(PLANS[request.offer] ? 'requests.convertHintPlan' : 'requests.convertHint', { offer }),
      fields: membersConfig.fields,
      values: { firstName: request.firstName, lastName: request.lastName, email: request.email, phone: request.phone },
      submitLabel: t('requests.convert'),
      submitIcon: 'bi-person-check',
      onSubmit: (values) => {
        const member = convertRequest(request, values);
        toast(t('requests.converted'), 'success', t('requests.convertedText', { name: `${member.firstName} ${member.lastName}` }));
        this.renderContent(); // KPIs, charts and recent members include the new member
        return true;
      },
    });
  }

  async dismissRequest(id) {
    const request = db.requests.getById(id);
    if (!request || !Auth.can('delete')) return;
    const confirmed = await confirmDialog({
      title: t('requests.dismissTitle'),
      html: `<p>${escapeHtml(t('requests.dismissText', { name: `${request.firstName} ${request.lastName}` }))}</p>`,
      confirmText: t('requests.dismiss'),
      danger: true,
    });
    if (!confirmed) return;
    db.requests.delete(id);
    toast(t('requests.dismissed'), 'success');
    this.renderContent();
  }

  kpiHTML(icon, label, value, sub = '', trend = null, isMoney = false, tone = '') {
    let trendHTML = '';
    if (trend !== null && trend !== undefined) {
      const up = trend >= 0;
      trendHTML = `<span class="trend trend--${up ? 'up' : 'down'}">
          <i class="bi ${up ? 'bi-arrow-up-right' : 'bi-arrow-down-right'}"></i>${Math.abs(trend)}%
        </span> <span class="kpi__sub">${t('dashboard.kpi.vsPrevious')}</span>`;
    }
    return `
      <article class="kpi${tone ? ` kpi--${tone}` : ''}">
        <div class="kpi__top">
          <span class="kpi__icon"><i class="bi ${icon}"></i></span>
          <span class="kpi__label">${label}</span>
        </div>
        <strong class="kpi__value${isMoney ? ' kpi__value--money' : ''}">${value}</strong>
        <div class="kpi__bottom">${trendHTML || `<span class="kpi__sub">${sub}</span>`}</div>
      </article>`;
  }

  chartCardHTML(key, icon, extraClass = '') {
    return `
      <article class="panel chart-card ${extraClass}" data-chart-card="${key}">
        <header class="card-head">
          <div>
            <h2 class="card-head__title"><i class="bi ${icon}"></i> ${t(`dashboard.charts.${key}`)}</h2>
            <p class="card-head__sub">${t(`dashboard.charts.${key}Sub`)}</p>
          </div>
          <button type="button" class="icon-btn icon-btn--sm" data-toggle-table="${key}" title="${t('common.showTable')}" aria-label="${t('common.showTable')}" aria-pressed="false">
            <i class="bi bi-table"></i>
          </button>
        </header>
        <div class="chart-card__canvas"><canvas id="chart-${key}" role="img" aria-label="${t(`dashboard.charts.${key}`)}"></canvas></div>
        <div class="chart-card__table" hidden></div>
      </article>`;
  }

  recentMembersHTML(data) {
    const recent = [...data.members].sort((a, b) => b.joinDate.localeCompare(a.joinDate)).slice(0, 5);
    return `
      <article class="panel list-card">
        <header class="card-head">
          <h2 class="card-head__title"><i class="bi bi-person-plus"></i> ${t('dashboard.recentMembers')}</h2>
          <a class="link" href="#/members">${t('common.seeAll')}</a>
        </header>
        <ul class="recent">
          ${recent.map((m) => `
            <li class="recent__item">
              ${avatar(m)}
              <div class="recent__text">
                <span class="recent__name">${escapeHtml(`${m.firstName} ${m.lastName}`)}</span>
                ${chip('goal', m.goal)}
              </div>
              <span class="recent__date num">${i18n.formatDate(m.joinDate, { day: '2-digit', month: 'short' })}</span>
            </li>`).join('')}
        </ul>
      </article>`;
  }

  // ---------- Charts (Chart.js) ----------

  /** Common options: colors come from CSS variables so they follow the theme. */
  baseOptions() {
    const text = Theme.cssVar('--text-2');
    const grid = Theme.cssVar('--grid');
    const rtl = i18n.isRTL;
    return {
      responsive: true,
      maintainAspectRatio: false,
      animation: { duration: 700, easing: 'easeOutQuart' },
      locale: i18n.locale,
      plugins: {
        legend: {
          position: 'bottom',
          rtl,
          labels: { color: text, usePointStyle: true, pointStyle: 'circle', boxWidth: 8, boxHeight: 8, padding: 14 },
        },
        tooltip: {
          rtl,
          backgroundColor: Theme.cssVar('--surface-3'),
          titleColor: Theme.cssVar('--text'),
          bodyColor: Theme.cssVar('--text'),
          borderColor: Theme.cssVar('--border-strong'),
          borderWidth: 1,
          padding: 10,
          cornerRadius: 10,
          boxPadding: 4,
          usePointStyle: true,
        },
      },
      scales: {
        x: { grid: { display: false }, border: { color: grid }, ticks: { color: text }, reverse: rtl },
        y: { grid: { color: grid }, border: { display: false }, ticks: { color: text, precision: 0 }, beginAtZero: true, position: rtl ? 'right' : 'left' },
      },
    };
  }

  createChart(key, config) {
    const canvas = this.content.querySelector(`#chart-${key}`);
    if (!canvas) return;
    const chart = new Chart(canvas, config);
    chart.$key = key;
    this.charts.push(chart);
  }

  drawCharts(data) {
    Chart.defaults.font.family = getComputedStyle(document.body).fontFamily;
    Chart.defaults.font.size = 12;
    const surface = Theme.cssVar('--surface');
    const labels = data.buckets.map((b) => b.label);
    const base = () => this.baseOptions();
    const money = (value) => i18n.formatMoney(value);
    const noScales = () => ({ ...base(), scales: {} });

    // 1. LINE — revenue per period
    this.createChart('revenue', {
      type: 'line',
      data: {
        labels,
        datasets: [{
          label: t('dashboard.charts.revenue'),
          data: data.revenueSeries,
          borderColor: LIME,
          backgroundColor: LIME,
          borderWidth: 2,
          tension: 0.35,
          pointRadius: 0,
          pointHoverRadius: 5,
          pointHoverBorderWidth: 2,
          pointHoverBorderColor: surface,
        }],
      },
      options: {
        ...base(),
        interaction: { mode: 'index', intersect: false },
        plugins: {
          ...base().plugins,
          legend: { display: false },
          tooltip: { ...base().plugins.tooltip, callbacks: { label: (ctx) => ` ${money(ctx.parsed.y)}` } },
        },
        scales: { ...base().scales, y: { ...base().scales.y, ticks: { ...base().scales.y.ticks, callback: (v) => i18n.formatNumber(v, { notation: 'compact' }) } } },
      },
    });

    // 2. AREA — new members per period
    this.createChart('newMembers', {
      type: 'line',
      data: {
        labels,
        datasets: [{
          label: t('dashboard.charts.newMembers'),
          data: data.joinsSeries,
          borderColor: LIME,
          borderWidth: 2,
          tension: 0.35,
          fill: 'origin',
          backgroundColor: (ctx) => {
            const { chartArea, ctx: c } = ctx.chart;
            if (!chartArea) return 'rgba(198,244,50,0.15)';
            const gradient = c.createLinearGradient(0, chartArea.top, 0, chartArea.bottom);
            gradient.addColorStop(0, 'rgba(198,244,50,0.35)');
            gradient.addColorStop(1, 'rgba(198,244,50,0)');
            return gradient;
          },
          pointRadius: 0,
          pointHoverRadius: 5,
          pointHoverBackgroundColor: LIME,
        }],
      },
      options: { ...base(), interaction: { mode: 'index', intersect: false }, plugins: { ...base().plugins, legend: { display: false } } },
    });

    // 3. STACKED BAR — payment status per period
    const statusKeys = ['paid', 'pending', 'overdue'];
    const statusColors = { paid: STATUS.good, pending: STATUS.warning, overdue: STATUS.critical };
    this.createChart('payments', {
      type: 'bar',
      data: {
        labels,
        datasets: statusKeys.map((status) => ({
          label: i18n.option('paymentStatus', status),
          data: data.buckets.map((b) => data.subscriptions.filter((s) => s.paymentStatus === status && this.inBucket(s.startDate, b)).length),
          backgroundColor: statusColors[status],
          borderColor: surface,
          borderWidth: { top: 2 },
          borderSkipped: false,
          borderRadius: 3,
          maxBarThickness: 22,
        })),
      },
      options: {
        ...base(),
        interaction: { mode: 'index', intersect: false },
        scales: { x: { ...base().scales.x, stacked: true }, y: { ...base().scales.y, stacked: true } },
      },
    });

    // 4. PIE — members by goal
    const goals = countBy(data.members, (m) => m.goal);
    this.createChart('goals', {
      type: 'pie',
      data: {
        labels: ORDER.goal.map((g) => i18n.option('goal', g)),
        datasets: [{
          data: ORDER.goal.map((g) => goals[g] || 0),
          backgroundColor: ORDER.goal.map((g) => colorOf('goal', g)),
          borderColor: surface,
          borderWidth: 2,
          hoverOffset: 6,
        }],
      },
      options: noScales(),
    });

    // 5. DONUT — subscriptions by plan over the displayed range (total in the center)
    const first = data.buckets[0].start;
    const last = data.buckets[data.buckets.length - 1].end;
    const inRange = db.subscriptions.getAll().filter((s) => s.startDate >= first && s.startDate <= last);
    const plans = countBy(inRange, (s) => s.plan);
    this.createChart('plans', {
      type: 'doughnut',
      data: {
        labels: ORDER.plan.map((p) => i18n.option('plan', p)),
        datasets: [{
          data: ORDER.plan.map((p) => plans[p] || 0),
          backgroundColor: ORDER.plan.map((p) => colorOf('plan', p)),
          borderColor: surface,
          borderWidth: 2,
          hoverOffset: 6,
        }],
      },
      options: { ...noScales(), cutout: '68%' },
      plugins: [this.centerTextPlugin(i18n.formatNumber(inRange.length), t('subscriptions.title'))],
    });

    // 6. BAR — booked spots per weekday (class category filter)
    this.createChart('enrollment', {
      type: 'bar',
      data: {
        labels: DAYS.map((d) => i18n.option('day', d).slice(0, i18n.isRTL ? 8 : 3)),
        datasets: [{
          label: t('classes.fields.enrolled'),
          data: DAYS.map((d) => sumBy(data.classes.filter((c) => c.day === d), (c) => c.enrolled)),
          backgroundColor: LIME,
          hoverBackgroundColor: '#d8ff5c',
          borderRadius: 4,
          maxBarThickness: 34,
        }],
      },
      options: { ...base(), plugins: { ...base().plugins, legend: { display: false } } },
    });

    // 7. POLAR AREA — booked spots per class category
    this.createChart('categories', {
      type: 'polarArea',
      data: {
        labels: ORDER.category.map((c) => i18n.option('category', c)),
        datasets: [{
          label: t('classes.fields.enrolled'),
          data: ORDER.category.map((c) => sumBy(data.classes.filter((cl) => cl.category === c), (cl) => cl.enrolled)),
          backgroundColor: ORDER.category.map((c) => `${colorOf('category', c)}d9`),
          borderColor: surface,
          borderWidth: 2,
        }],
      },
      options: {
        ...noScales(),
        scales: {
          r: {
            grid: { color: Theme.cssVar('--grid') },
            angleLines: { color: Theme.cssVar('--grid') },
            ticks: { display: false },
            beginAtZero: true,
          },
        },
      },
    });
  }

  /** Chart.js plugin that writes the total in the middle of the donut. */
  centerTextPlugin(value, label) {
    return {
      id: 'centerText',
      afterDraw: (chart) => {
        const { ctx, chartArea } = chart;
        const x = (chartArea.left + chartArea.right) / 2;
        const y = (chartArea.top + chartArea.bottom) / 2;
        ctx.save();
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = Theme.cssVar('--text');
        ctx.font = `700 26px ${Chart.defaults.font.family}`;
        ctx.fillText(value, x, y - 8);
        ctx.fillStyle = Theme.cssVar('--text-2');
        ctx.font = `500 12px ${Chart.defaults.font.family}`;
        ctx.fillText(label, x, y + 16);
        ctx.restore();
      },
    };
  }

  /** Accessibility: every chart can be shown as a data table. */
  bindChartTableToggles() {
    this.content.querySelectorAll('[data-toggle-table]').forEach((button) => {
      button.addEventListener('click', () => {
        const card = button.closest('.chart-card');
        const tableBox = card.querySelector('.chart-card__table');
        const canvasBox = card.querySelector('.chart-card__canvas');
        const showTable = tableBox.hidden;
        const chart = this.charts.find((c) => c.$key === button.dataset.toggleTable);
        if (showTable) tableBox.innerHTML = this.chartTableHTML(chart);
        tableBox.hidden = !showTable;
        canvasBox.hidden = showTable;
        button.setAttribute('aria-pressed', String(showTable));
        button.title = showTable ? t('common.showChart') : t('common.showTable');
        button.querySelector('i').className = `bi ${showTable ? 'bi-bar-chart-line' : 'bi-table'}`;
      });
    });
  }

  chartTableHTML(chart) {
    const { labels, datasets } = chart.data;
    const isMoney = chart.$key === 'revenue';
    const format = (v) => (isMoney ? i18n.formatMoney(v) : i18n.formatNumber(v));
    return `
      <div class="table-wrap table-wrap--compact">
        <table class="table table--compact">
          <thead><tr><th scope="col">${t('common.label')}</th>${datasets.map((d) => `<th scope="col">${escapeHtml(d.label || t('common.value'))}</th>`).join('')}</tr></thead>
          <tbody>
            ${labels.map((label, i) => `<tr><th scope="row">${escapeHtml(label)}</th>${datasets.map((d) => `<td class="num">${format(d.data[i])}</td>`).join('')}</tr>`).join('')}
          </tbody>
        </table>
      </div>`;
  }

  destroyCharts() {
    this.charts.forEach((chart) => chart.destroy());
    this.charts = [];
  }

  saveState() {}

  destroy() {
    this.destroyCharts();
  }
}
