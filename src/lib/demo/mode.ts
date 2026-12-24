// Demo mode swaps the Supabase client for an in-browser one, so visitors can use
// every feature without an account and without touching the real database.
const FLAG = 'crm-demo';
/** Raise the number when the sample data changes shape, so open tabs start fresh. */
export const DEMO_DATA_KEY = 'crm-demo-data-5';

function detect(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    if (window.location.pathname === '/demo') sessionStorage.setItem(FLAG, '1');
    return sessionStorage.getItem(FLAG) === '1';
  } catch {
    return window.location.pathname === '/demo';
  }
}

export const isDemo = detect();

/** Reloads into the demo. A full load is needed because the client is chosen once at start-up. */
export function enterDemo() {
  window.location.assign('/demo');
}

export function exitDemo() {
  try {
    sessionStorage.removeItem(FLAG);
    sessionStorage.removeItem(DEMO_DATA_KEY);
  } catch {
    // Storage is unavailable; the reload below still leaves the demo.
  }
  window.location.assign('/login');
}

export function resetDemo() {
  try {
    sessionStorage.removeItem(DEMO_DATA_KEY);
  } catch {
    // Without storage, the reload alone restores the original data.
  }
  window.location.assign('/demo');
}
