/**
 * auth.js — Authentication and role-based permissions.
 *
 * Two default accounts (from the project brief):
 *   admin@app.com / admin123  -> role "admin" : full access (create, edit, delete, reset)
 *   user@app.com  / user123   -> role "user"  : read-only access
 * The session is stored in localStorage.
 */
import { Storage } from './storage.js';

const USERS = [
  { email: 'admin@app.com', password: 'admin123', name: 'Admin', role: 'admin' },
  { email: 'user@app.com', password: 'user123', name: 'User', role: 'user' },
];

const PERMISSIONS = {
  admin: ['read', 'create', 'update', 'delete', 'reset'],
  user: ['read'],
};

export class Auth {
  static login(email, password) {
    const user = USERS.find(
      (u) => u.email === email.trim().toLowerCase() && u.password === password
    );
    if (!user) return null;
    const session = {
      email: user.email,
      name: user.name,
      role: user.role,
      loginAt: new Date().toISOString(),
    };
    Storage.set('session', session);
    return session;
  }

  static logout() {
    Storage.remove('session');
    // replace(): the app page is removed from the history, like a real site
    window.location.replace('login.html');
  }

  static getSession() {
    return Storage.get('session');
  }

  static isLoggedIn() {
    return Boolean(this.getSession());
  }

  /** Redirects to the login page if nobody is connected. */
  static requireAuth() {
    if (!this.isLoggedIn()) {
      window.location.replace('login.html');
      return false;
    }
    return true;
  }

  /**
   * Keeps a closed session closed:
   * - "Back" button after logout: the browser can show the page from its cache
   *   (bfcache) without running the scripts again -> "pageshow" checks the session;
   * - logout in another tab: the "storage" event tells this tab.
   */
  static guardPage() {
    const leave = () => {
      document.documentElement.style.visibility = 'hidden'; // no flash of private data
      window.location.replace('login.html');
    };
    window.addEventListener('pageshow', (event) => {
      if (event.persisted && !this.isLoggedIn()) leave();
    });
    window.addEventListener('storage', (event) => {
      if (event.key === null || (event.key === 'fitpulse_session' && !event.newValue)) {
        if (!this.isLoggedIn()) leave();
      }
    });
  }

  static isAdmin() {
    return this.getSession()?.role === 'admin';
  }

  /** Checks if the connected user is allowed to do an action. */
  static can(action) {
    const role = this.getSession()?.role;
    return Boolean(role && PERMISSIONS[role]?.includes(action));
  }
}
