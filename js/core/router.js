/**
 * router.js — Minimal hash router for the single-page app.
 * URLs look like: app.html#/members  or  app.html#/members?q=Youssef
 */
export class Router {
  /**
   * @param {object} routes  { name: (params) => page }
   * @param {function} onNavigate  called with (page, name, params)
   * @param {string} fallback default route name
   */
  constructor(routes, onNavigate, fallback = 'dashboard') {
    this.routes = routes;
    this.onNavigate = onNavigate;
    this.fallback = fallback;
    window.addEventListener('hashchange', () => this.resolve());
  }

  /** Reads the current hash and returns { name, params }. */
  parse() {
    const hash = window.location.hash.replace(/^#\/?/, '');
    const [path, query = ''] = hash.split('?');
    const params = Object.fromEntries(new URLSearchParams(query));
    const name = this.routes[path] ? path : this.fallback;
    return { name, params };
  }

  resolve() {
    const { name, params } = this.parse();
    const page = this.routes[name](params);
    this.onNavigate(page, name, params);
  }

  static go(path) {
    window.location.hash = `#/${path}`;
  }
}
