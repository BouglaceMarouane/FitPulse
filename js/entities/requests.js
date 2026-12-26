/**
 * requests.js — Requests sent by visitors from the public site
 * ("Choose this plan" and "Book a session" buttons).
 * They are saved in localStorage and shown on the dashboard, where an admin
 * can turn a request into a member (and its subscription) in one click.
 */
import { db } from '../core/db.js';
import { t } from '../core/i18n.js';
import { addDays, today } from '../core/utils.js';
import { PLANS } from './subscriptions.js';

/** What a visitor can ask for: a free trial session or one of the plans. */
export const OFFERS = ['trial', ...Object.keys(PLANS)];

/** One pending request per email and offer (the same person cannot send it twice). */
const notAlreadySent = (value, values) =>
  db.requests.getAll().some((r) => r.status === 'new'
    && r.email.toLowerCase() === value.toLowerCase() && r.offer === values.offer)
    ? t('validation.requestExists')
    : '';

/** Fields of the public form (same validation rules as the member form). */
export const requestFields = [
  { name: 'firstName', label: 'members.fields.firstName', required: true, letters: true, minLength: 2, maxLength: 30 },
  { name: 'lastName', label: 'members.fields.lastName', required: true, letters: true, minLength: 2, maxLength: 30 },
  { name: 'email', label: 'members.fields.email', type: 'email', required: true, maxLength: 60, validate: notAlreadySent },
  { name: 'phone', label: 'members.fields.phone', type: 'tel', required: true, placeholder: '+212612345678' },
  { name: 'offer', label: 'requests.fields.offer', type: 'select', required: true, options: OFFERS, optionGroup: 'offer', full: true },
];

/** Saves a new request sent from the public site. */
export const createRequest = (values) =>
  db.requests.create({ ...values, status: 'new', date: today() });

/** Pending requests, newest first. */
export const pendingRequests = () =>
  db.requests.getAll()
    .filter((r) => r.status === 'new')
    .sort((a, b) => (b.createdAt || b.date).localeCompare(a.createdAt || a.date));

/**
 * Turns a request into a member. When the visitor chose a plan, a subscription
 * starting today is also created (payment "pending": paid at the front desk).
 * Returns the new member.
 */
export const convertRequest = (request, memberValues) => {
  const member = db.members.create(memberValues);
  const plan = PLANS[request.offer];
  if (plan) {
    const start = today();
    db.subscriptions.create({
      memberId: member.id,
      plan: request.offer,
      price: plan.price,
      startDate: start,
      endDate: addDays(start, plan.days),
      paymentMethod: 'cash',
      paymentStatus: 'pending',
    });
  }
  db.requests.update(request.id, { status: 'converted', memberId: member.id });
  return member;
};
