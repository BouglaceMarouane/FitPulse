/**
 * db.js — Creates one Repository per entity and loads them all in parallel.
 */
import { Repository } from './storage.js';

export const db = {
  members: new Repository('members', 'mem', ['birthDate', 'joinDate']),
  coaches: new Repository('coaches', 'coa', ['hireDate']),
  classes: new Repository('classes', 'cls'),
  subscriptions: new Repository('subscriptions', 'sub', ['startDate', 'endDate']),
  equipment: new Repository('equipment', 'equ', ['purchaseDate']),
  // Requests sent from the public site ("Choose this plan", "Book a session")
  requests: new Repository('requests', 'req', ['date']),
};

/** Loads every entity at the same time with Promise.all (faster than one by one). */
export const initDatabase = () => Promise.all(Object.values(db).map((repo) => repo.init()));

/** Restores the original demo data for every entity. */
export const resetDatabase = () => Promise.all(Object.values(db).map((repo) => repo.reset()));

/** Small helpers to show related data (e.g. the member name of a subscription). */
export const memberName = (id) => {
  const member = db.members.getById(id);
  return member ? `${member.firstName} ${member.lastName}` : '—';
};

export const coachName = (id) => {
  const coach = db.coaches.getById(id);
  return coach ? `${coach.firstName} ${coach.lastName}` : '—';
};
