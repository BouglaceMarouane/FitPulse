/**
 * ui.js — Alerts, confirmations and toasts with SweetAlert2 (global "Swal"),
 * styled with our own CSS classes, plus the offline indicator and service worker.
 */
import { t } from './i18n.js';

const swalClasses = {
  popup: 'swal-fp',
  title: 'swal-fp__title',
  htmlContainer: 'swal-fp__text',
  confirmButton: 'btn btn--primary',
  cancelButton: 'btn btn--ghost',
  denyButton: 'btn btn--danger',
  actions: 'swal-fp__actions',
};

/** Small notification in the corner that disappears by itself. */
export const toast = (title, icon = 'success', text = '') =>
  Swal.fire({
    toast: true,
    position: document.documentElement.dir === 'rtl' ? 'top-start' : 'top-end',
    icon,
    title,
    text,
    showConfirmButton: false,
    timer: 2600,
    timerProgressBar: true,
    customClass: { popup: 'swal-fp swal-fp--toast' },
  });

/** Confirmation modal. Resolves to true if the user confirms. */
export const confirmDialog = async ({ title, html, confirmText, danger = false, icon = 'warning' }) => {
  const result = await Swal.fire({
    title,
    html,
    icon,
    showCancelButton: true,
    confirmButtonText: confirmText,
    cancelButtonText: t('common.cancel'),
    reverseButtons: true,
    focusCancel: danger,
    buttonsStyling: false,
    customClass: { ...swalClasses, confirmButton: danger ? 'btn btn--danger' : 'btn btn--primary' },
  });
  return result.isConfirmed;
};

/** Simple message box (success / error / info). */
export const alertBox = (title, text = '', icon = 'info') =>
  Swal.fire({
    title,
    text,
    icon,
    confirmButtonText: 'OK',
    buttonsStyling: false,
    customClass: swalClasses,
  });

/** Shows an "offline" badge and a toast when the connection is lost / back (bonus). */
export const watchConnection = () => {
  const update = (notify) => {
    document.body.classList.toggle('is-offline', !navigator.onLine);
    if (notify) toast(navigator.onLine ? t('messages.online') : t('messages.offline'), navigator.onLine ? 'success' : 'warning');
  };
  window.addEventListener('online', () => update(true));
  window.addEventListener('offline', () => update(true));
  update(false);
};

/** Registers the service worker so the app keeps working without internet (bonus). */
export const registerServiceWorker = async () => {
  if (!('serviceWorker' in navigator)) return;
  try {
    await navigator.serviceWorker.register('sw.js');
  } catch (error) {
    console.warn('Service worker registration failed:', error);
  }
};
