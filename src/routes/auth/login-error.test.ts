import { describe, expect, it } from 'vitest';
import { fr } from '../../lib/locales/fr';
import { loginError } from './login-error';

const cases: Array<[unknown, RegExp]> = [
  [{ message: 'Invalid login credentials', status: 400 }, /^Wrong email/],
  [{ message: 'nope', code: 'invalid_credentials' }, /^Wrong email/],
  [{ message: 'Email not confirmed', status: 400 }, /^Open the link/],
  [{ message: 'Request rate limit reached', status: 429 }, /^Too many tries/],
  [{ name: 'AuthRetryableFetchError', message: '{}', status: 0 }, /^Couldn't reach/],
  [new TypeError('Failed to fetch'), /^Couldn't reach/],
  [new TypeError('NetworkError when attempting to fetch resource.'), /^Couldn't reach/],
  [new TypeError('Load failed'), /^Couldn't reach/],
  [{ message: 'Bad gateway', status: 502 }, /^Couldn't reach/],
  [{ message: 'Something new', status: 400 }, /^Couldn't sign you in/],
  [null, /^Couldn't sign you in/],
];

describe('loginError', () => {
  it.each(cases)('explains %j, in French too', (error, expected) => {
    const text = loginError(error);
    expect(text).toMatch(expected);
    expect(fr[text]).toBeTruthy();
  });
});
