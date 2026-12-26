/**
 * landing.js — Public home page. The numbers (members, coaches, classes),
 * the programs, the team and the prices come from the same data as the app.
 * In the light theme, the navbar, the hero, the call to action and the footer
 * stay dark (class "theme-dark" in index.html).
 */
import { i18n, t } from '../core/i18n.js';
import { Theme, bindThemeToggles } from '../core/theme.js';
import { Auth } from '../core/auth.js';
import { db, initDatabase } from '../core/db.js';
import { registerServiceWorker } from '../core/ui.js';
import { Storage } from '../core/storage.js';
import { validateField } from '../core/validator.js';
import { escapeHtml, $, $$ } from '../core/utils.js';
import { PLANS } from '../entities/subscriptions.js';
import { CATEGORIES } from '../entities/classes.js';
import { mountLangSwitchers } from '../components/LangSwitcher.js';
import { FormModal } from '../components/Modal.js';
import { CustomSelect } from '../components/CustomSelect.js';
import { requestFields, createRequest } from '../entities/requests.js';

Theme.init();
i18n.apply();
registerServiceWorker();
bindThemeToggles();
CustomSelect.autoEnhance(); // same styled dropdowns as in the app (request form)

const FOUNDED_YEAR = 2016; // FitPulse opened in 2016
const stats = { members: 0, coaches: 0, classes: 0, experience: 0 };

// ---------- Dynamic sections ----------

const renderMarquee = () => {
  const words = i18n.list('landing.marquee');
  const items = words.map((w) => `<span>${escapeHtml(w)}</span><i class="bi bi-asterisk"></i>`).join('');
  $('#marquee-track').innerHTML = items + items; // duplicated for an infinite loop

  // Dark band above the footer: other words, a small dumbbell between them
  const dumbbell = '<svg class="strip__icon" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M2 9.5h2V8a1 1 0 0 1 1-1h1a1 1 0 0 1 1 1v3h10V8a1 1 0 0 1 1-1h1a1 1 0 0 1 1 1v1.5h2v5h-2V16a1 1 0 0 1-1 1h-1a1 1 0 0 1-1-1v-3H7v3a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-1.5H2z"/></svg>';
  const stripItems = i18n.list('landing.strip').map((w) => `<span>${escapeHtml(w)}</span>${dumbbell}`).join('');
  $('#strip-track').innerHTML = stripItems + stripItems;
};

const renderPrograms = () => {
  const classes = db.classes.getAll();
  $('#programs-grid').innerHTML = CATEGORIES.map((category, index) => `
    <article class="photo-card photo-card--wide reveal" style="--delay:${index * 60}ms">
      <img src="assets/images/classes/${category}.jpg" alt="" loading="lazy" width="800" height="500">
      <div class="photo-card__body">
        <span class="tag">${t('landing.programs.classesCount', { n: classes.filter((c) => c.category === category).length })}</span>
        <h3 class="photo-card__title display">${i18n.option('category', category)}</h3>
      </div>
    </article>`).join('');
};

const renderTeam = () => {
  const coaches = db.coaches.getAll()
    .filter((c) => c.status === 'active' && c.photo)
    .sort((a, b) => b.rating - a.rating)
    .slice(0, 4);
  $('#team-grid').innerHTML = coaches.map((c, index) => `
    <article class="photo-card photo-card--tall reveal" style="--delay:${index * 80}ms">
      <img src="${escapeHtml(c.photo)}" alt="${escapeHtml(`${c.firstName} ${c.lastName}`)}" loading="lazy" width="500" height="600">
      <div class="photo-card__body">
        <span class="tag">${t('landing.team.experience', { n: c.experience })}</span>
        <h3 class="photo-card__title display">${escapeHtml(`${c.firstName} ${c.lastName}`)}</h3>
        <p class="photo-card__text">${i18n.option('category', c.specialty)}</p>
      </div>
    </article>`).join('');
};

const renderPricing = () => {
  const periods = { monthly: 'perMonth', quarterly: 'perQuarter', annual: 'perYear' };
  // Every card lists the same rows, so the three cards line up and are easy to compare.
  // A plan includes the first n features; the others are shown as "not included".
  const features = ['access', 'classes', 'coach', 'nutrition', 'priority', 'locker'];
  const included = { monthly: 2, quarterly: 4, annual: 6 };
  const featureRow = (feature, isIncluded) => (isIncluded
    ? `<li><i class="bi bi-check2-circle" aria-hidden="true"></i><span>${t(`landing.pricing.features.${feature}`)}</span></li>`
    : `<li class="is-excluded"><i class="bi bi-x-circle" aria-hidden="true"></i><span>${t(`landing.pricing.features.${feature}`)}<span class="visually-hidden"> (${t('landing.pricing.notIncluded')})</span></span></li>`);
  $('#pricing-grid').innerHTML = Object.entries(PLANS).map(([plan, info], index) => `
    <article class="plan${plan === 'quarterly' ? ' plan--popular' : ''} reveal" style="--delay:${index * 80}ms">
      <div class="plan__head">
        <h3 class="label">${i18n.option('plan', plan)}</h3>
        ${plan === 'quarterly' ? `<span class="tag">${t('landing.pricing.popular')}</span>` : ''}
      </div>
      <p class="plan__price"><strong>${i18n.formatNumber(info.price)}</strong> <span>${t('common.currency')} ${t(`landing.pricing.${periods[plan]}`)}</span></p>
      <ul class="plan__features">
        ${features.map((feature, i) => featureRow(feature, i < included[plan])).join('')}
      </ul>
      <button type="button" class="btn ${plan === 'quarterly' ? 'btn--primary' : 'btn--outline'} btn--block" data-request="${plan}">${t('landing.pricing.choose')}</button>
    </article>`).join('');
};

const renderDynamic = () => {
  renderMarquee();
  renderPrograms();
  renderTeam();
  renderPricing();
  observeReveals();
  $$('[data-count]').forEach((el) => { if (el.dataset.done) el.textContent = i18n.formatNumber(stats[el.dataset.count]); });
};

// ---------- Animations ----------

/** Elements with .reveal fade in when they enter the screen (IntersectionObserver). */
const revealObserver = new IntersectionObserver((entries) => {
  entries.forEach((entry) => {
    if (entry.isIntersecting) {
      entry.target.classList.add('is-visible');
      revealObserver.unobserve(entry.target);
    }
  });
}, { threshold: 0.12 });

const observeReveals = () => $$('.reveal:not(.is-visible)').forEach((el) => revealObserver.observe(el));

/** Numbers count from 0 to their value when they become visible. */
const animateCount = (el) => {
  const target = stats[el.dataset.count];
  const duration = 1400;
  const start = performance.now();
  const step = (now) => {
    const progress = Math.min((now - start) / duration, 1);
    const eased = 1 - (1 - progress) ** 3;
    el.textContent = i18n.formatNumber(Math.round(target * eased));
    if (progress < 1) requestAnimationFrame(step);
    else el.dataset.done = 'true';
  };
  requestAnimationFrame(step);
};

const countObserver = new IntersectionObserver((entries) => {
  entries.forEach((entry) => {
    if (entry.isIntersecting) {
      animateCount(entry.target);
      countObserver.unobserve(entry.target);
    }
  });
}, { threshold: 0.5 });

// ---------- Navigation ----------

const nav = $('#lnav');
const links = $('#lnav-links');
const burger = $('#lnav-burger');

/** Frosted navbar background once the page is scrolled. */
const updateNav = () => nav.classList.toggle('is-scrolled', window.scrollY > 30);
window.addEventListener('scroll', updateNav, { passive: true });
updateNav();

// ---------- Back to top button ----------
// Visible after the hero; its ring shows how far down the page we are.
const toTop = $('#to-top');
const toTopProgress = $('#to-top-progress');
let toTopFrame = 0;
const updateToTop = () => {
  toTopFrame = 0;
  const max = document.documentElement.scrollHeight - window.innerHeight;
  const progress = max > 0 ? Math.min(1, window.scrollY / max) : 0;
  toTop.classList.toggle('is-visible', window.scrollY > window.innerHeight * 0.8);
  toTopProgress.style.strokeDashoffset = String(100 - progress * 100);
};
window.addEventListener('scroll', () => {
  if (!toTopFrame) toTopFrame = requestAnimationFrame(updateToTop); // at most once per frame
}, { passive: true });
window.addEventListener('resize', updateToTop);
toTop.addEventListener('click', () => {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
  $('.lnav .brand')?.focus({ preventScroll: true }); // keyboard users continue from the top
});
updateToTop();

// ---------- Phone / tablet menu ----------
// Closes with: a link, a tap on an empty area, Escape, the X button, or a wider screen.
const setMenu = (open) => {
  nav.classList.toggle('is-open', open);
  document.documentElement.classList.toggle('menu-open', open); // the page behind does not scroll
  burger.setAttribute('aria-expanded', String(open));
  burger.querySelector('i').className = `bi ${open ? 'bi-x-lg' : 'bi-list'}`;
  if (open) $('a', links).focus({ preventScroll: true });
};
const isMenuOpen = () => nav.classList.contains('is-open');
burger.addEventListener('click', () => setMenu(!isMenuOpen()));
links.addEventListener('click', (event) => {
  // a link, or the empty area around the links
  if (event.target.closest('a') || event.target === links) setMenu(false);
});
document.addEventListener('click', (event) => {
  if (isMenuOpen() && !nav.contains(event.target)) setMenu(false);
});
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && isMenuOpen()) {
    setMenu(false);
    burger.focus();
  }
});
window.matchMedia('(min-width: 1081px)').addEventListener('change', (event) => {
  if (event.matches) setMenu(false);
});

// Highlight the menu link of the section currently on screen
const sectionObserver = new IntersectionObserver((entries) => {
  entries.forEach((entry) => {
    if (!entry.isIntersecting) return;
    $$('a[href^="#"]', links).forEach((a) => a.classList.toggle('is-active', a.getAttribute('href') === `#${entry.target.id}`));
  });
}, { rootMargin: '-45% 0px -50% 0px' });
$$('main section[id], footer[id]').forEach((section) => sectionObserver.observe(section));

// "Management area" goes straight to the dashboard if already connected
if (Auth.isLoggedIn()) $$('a[href="login.html"]').forEach((a) => { a.href = 'app.html#/dashboard'; });

// Language
mountLangSwitchers();
i18n.onChange(renderDynamic);

$('#year').textContent = new Date().getFullYear();

// ---------- Footer: opening hours with a live "open / closed" status ----------

/** Opening hours per day of the week (0 = Sunday ... 6 = Saturday): [opening hour, closing hour]. */
const OPENING_HOURS = { 0: [8, 22], 1: [6, 23], 2: [6, 23], 3: [6, 23], 4: [6, 23], 5: [6, 23], 6: [7, 22] };
const formatHour = (hour) => `${String(hour).padStart(2, '0')}:00`;

const renderOpeningStatus = () => {
  const now = new Date();
  const day = now.getDay();
  const hour = now.getHours() + now.getMinutes() / 60;
  const [open, close] = OPENING_HOURS[day];
  const isOpen = hour >= open && hour < close;
  // Closed: next opening is today (early morning) or tomorrow
  const nextOpen = hour < open ? open : OPENING_HOURS[(day + 1) % 7][0];

  const status = $('#open-status');
  status.classList.toggle('is-closed', !isOpen);
  status.textContent = isOpen
    ? t('landing.footer.openNow', { time: formatHour(close) })
    : t('landing.footer.closedNow', { time: formatHour(nextOpen) });

  $$('#footer-hours li').forEach((li) => {
    li.classList.toggle('is-today', li.dataset.days.split(',').map(Number).includes(day));
  });
};
renderOpeningStatus();
setInterval(renderOpeningStatus, 60 * 1000);
i18n.onChange(renderOpeningStatus);

// ---------- Footer: newsletter (shared validator + localStorage) ----------

const newsForm = $('#newsletter-form');
const newsInput = $('#newsletter-email');
const newsMessage = $('#newsletter-msg');
let newsState = { key: '', type: '' }; // kept so the message can be translated again

const renderNewsMessage = () => {
  const icons = { error: 'bi-exclamation-circle', success: 'bi-check-circle', info: 'bi-info-circle' };
  const { key, type } = newsState;
  newsMessage.className = `footer__msg${type ? ` is-${type}` : ''}`;
  newsMessage.innerHTML = key ? `<i class="bi ${icons[type]}" aria-hidden="true"></i><span>${escapeHtml(t(key))}</span>` : '';
  newsInput.closest('.footer__field').classList.toggle('is-invalid', type === 'error');
  newsInput.setAttribute('aria-invalid', String(type === 'error'));
};
const setNewsMessage = (key = '', type = '') => {
  newsState = { key, type };
  renderNewsMessage();
};

newsForm.addEventListener('submit', (event) => {
  event.preventDefault();
  const email = newsInput.value.trim().toLowerCase();
  if (validateField({ type: 'email', required: true }, email)) {
    setNewsMessage(email ? 'validation.email' : 'validation.required', 'error');
    newsInput.focus();
    return;
  }
  const subscribers = Storage.get('newsletter', []);
  if (subscribers.some((subscriber) => subscriber.email === email)) {
    setNewsMessage('landing.footer.newsExists', 'info');
    return;
  }
  Storage.set('newsletter', [...subscribers, { email, date: new Date().toISOString() }]);
  newsForm.reset();
  setNewsMessage('landing.footer.newsSuccess', 'success');
});
// Remove the error as soon as the visitor corrects the address
newsInput.addEventListener('input', () => {
  if (newsState.type === 'error') setNewsMessage();
});
i18n.onChange(renderNewsMessage);

// ---------- Requests: "Choose this plan" and "Book a session" ----------
// The visitor's request is saved in localStorage (db.requests) and appears
// on the dashboard, where an admin can turn it into a member.

const showRequestSent = (modal, request) => {
  const { dialog } = modal;
  dialog.innerHTML = `
    ${modal.header(t('landing.request.sentTitle'), 'bi-check2-circle')}
    <div class="modal__body request-sent" role="status">
      <span class="request-sent__icon" aria-hidden="true"><i class="bi bi-check-lg"></i></span>
      <p class="request-sent__text">${escapeHtml(t('landing.request.sentText', { name: request.firstName, offer: i18n.option('offer', request.offer) }))}</p>
      <p class="request-sent__note">${escapeHtml(t('landing.request.sentNote', { email: request.email }))}</p>
    </div>
    <footer class="modal__footer">
      <button type="button" class="btn btn--primary" data-close>${t('common.close')}</button>
    </footer>`;
  dialog.querySelectorAll('[data-close]').forEach((button) => button.addEventListener('click', () => modal.close()));
  dialog.querySelector('.modal__footer [data-close]').focus();
};

const openRequestForm = (offer) => {
  const isTrial = offer === 'trial';
  const modal = new FormModal({
    title: isTrial ? t('landing.request.trialTitle') : i18n.option('offer', offer),
    icon: isTrial ? 'bi-calendar-check' : 'bi-lightning-charge',
    hint: t('landing.request.hint'),
    fields: requestFields,
    values: { offer },
    submitLabel: t('landing.request.submit'),
    submitIcon: 'bi-send',
    onSubmit: (values) => {
      const request = createRequest({ ...values, email: values.email.toLowerCase() });
      showRequestSent(modal, request);
      return false; // keep the dialog open to show the confirmation
    },
  });
};

document.addEventListener('click', (event) => {
  const button = event.target.closest('[data-request]');
  if (button) openRequestForm(button.dataset.request);
});

// ---------- Start ----------

const start = async () => {
  renderMarquee();
  observeReveals();
  try {
    await initDatabase();
  } catch (error) {
    console.error(error);
  }
  stats.members = db.members.getAll().filter((m) => m.status === 'active').length;
  stats.coaches = db.coaches.getAll().length;
  stats.classes = db.classes.getAll().length;
  stats.experience = new Date().getFullYear() - FOUNDED_YEAR; // how long the gym exists
  renderDynamic();
  $$('[data-count]').forEach((el) => countObserver.observe(el));
};

start();
