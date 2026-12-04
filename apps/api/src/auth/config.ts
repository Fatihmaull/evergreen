/**
 * Auth settings, read once at startup. Every number is CONFIGURATION, never a
 * constant in code (docs/API.md §3). The defaults are Fatih's starting values
 * of 2026-10-20, and he may tune them; durations are in seconds.
 */
export interface AuthConfig {
  /** A session unused for this long is dead. */
  readonly sessionIdleTimeout: number;
  /** A session older than this is dead, however recently used. */
  readonly sessionAbsoluteTimeout: number;
  /** How long an email sign-in code is valid. */
  readonly signinCodeTtl: number;
  /** Wrong guesses one client (IP and address) may make against one code. */
  readonly signinCodeMaxFailures: number;
  /**
   * Wrong guesses from all clients together after which a code is void. Caps
   * guessing that rotates IPs; a voided code is replaced by the next start.
   */
  readonly signinCodeMaxFailuresTotal: number;
  /** Digits in a sign-in code. */
  readonly signinCodeDigits: number;
  readonly emailSendsPerAddress: { readonly limit: number; readonly window: number };
  readonly emailSendsPerIp: { readonly limit: number; readonly window: number };
  /**
   * Codes issued to one address from all clients together, per
   * `EMAIL_SENDS_PER_ADDRESS_WINDOW`. Caps how many fresh codes rotating IPs can buy.
   */
  readonly emailSendsPerAddressTotal: { readonly limit: number; readonly window: number };
}

/**
 * `SIGNIN_CODE_DIGITS` defaults to 8, not 6. Fatih set the attempt and send
 * limits, not the length, so the arithmetic is written down here:
 *
 * - One client (one IP, one address) gets at most 5 guesses per code and 3
 *   codes per 15 minutes (`SIGNIN_CODE_MAX_FAILURES` × `EMAIL_SENDS_PER_ADDRESS`).
 *   Another IP does not spend this budget.
 * - All clients together get at most 10 guesses per code
 *   (`SIGNIN_CODE_MAX_FAILURES_TOTAL`, then the code is void) and 6 codes per
 *   address per 15 minutes (`EMAIL_SENDS_PER_ADDRESS_TOTAL`). However many IPs
 *   an attacker rotates, that is 60 guesses per 15 minutes, or 5,760 a day.
 * - 6 digits (10^6): about 0.58% chance a day, far too much.
 * - 8 digits (10^8): about 0.006% a day, about 0.17% over a month of trying.
 *
 * The total caps trade a little availability for that bound: someone hammering
 * one address can make its owner wait up to one 15-minute window for a code.
 *
 * A login that is not the authority over money still guards a watchlist, an
 * email address and the "Extend now" trigger, so 4% a month is too much.
 */
export const AUTH_DEFAULTS = {
  SESSION_IDLE_TIMEOUT: 7 * 24 * 60 * 60,
  SESSION_ABSOLUTE_TIMEOUT: 30 * 24 * 60 * 60,
  SIGNIN_CODE_TTL: 10 * 60,
  SIGNIN_CODE_MAX_FAILURES: 5,
  SIGNIN_CODE_MAX_FAILURES_TOTAL: 10,
  SIGNIN_CODE_DIGITS: 8,
  EMAIL_SENDS_PER_ADDRESS: 3,
  EMAIL_SENDS_PER_ADDRESS_WINDOW: 15 * 60,
  EMAIL_SENDS_PER_ADDRESS_TOTAL: 6,
  EMAIL_SENDS_PER_IP: 20,
  EMAIL_SENDS_PER_IP_WINDOW: 60 * 60,
} as const;

export type AuthSetting = keyof typeof AUTH_DEFAULTS;

/** Thrown at startup, so a misconfigured Worker never serves a request. */
export class AuthConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AuthConfigError';
  }
}

/**
 * Settings from the Worker's environment, falling back to the defaults. An
 * empty string counts as unset. Anything else must be a positive whole number:
 * a typo must not silently become a zero limit or an endless session.
 */
export function loadAuthConfig(env: Readonly<Record<string, string | undefined>>): AuthConfig {
  const read = (name: AuthSetting): number => {
    const raw = env[name];
    if (raw === undefined || raw === '') return AUTH_DEFAULTS[name];
    if (!/^[1-9]\d*$/.test(raw)) {
      throw new AuthConfigError(`${name} must be a positive whole number, got "${raw}".`);
    }
    return Number(raw);
  };
  const config: AuthConfig = {
    sessionIdleTimeout: read('SESSION_IDLE_TIMEOUT'),
    sessionAbsoluteTimeout: read('SESSION_ABSOLUTE_TIMEOUT'),
    signinCodeTtl: read('SIGNIN_CODE_TTL'),
    signinCodeMaxFailures: read('SIGNIN_CODE_MAX_FAILURES'),
    signinCodeMaxFailuresTotal: read('SIGNIN_CODE_MAX_FAILURES_TOTAL'),
    signinCodeDigits: read('SIGNIN_CODE_DIGITS'),
    emailSendsPerAddress: {
      limit: read('EMAIL_SENDS_PER_ADDRESS'),
      window: read('EMAIL_SENDS_PER_ADDRESS_WINDOW'),
    },
    emailSendsPerAddressTotal: {
      limit: read('EMAIL_SENDS_PER_ADDRESS_TOTAL'),
      window: read('EMAIL_SENDS_PER_ADDRESS_WINDOW'),
    },
    emailSendsPerIp: {
      limit: read('EMAIL_SENDS_PER_IP'),
      window: read('EMAIL_SENDS_PER_IP_WINDOW'),
    },
  };
  if (config.signinCodeMaxFailuresTotal < config.signinCodeMaxFailures) {
    throw new AuthConfigError(
      'SIGNIN_CODE_MAX_FAILURES_TOTAL cannot be below SIGNIN_CODE_MAX_FAILURES.',
    );
  }
  if (config.emailSendsPerAddressTotal.limit < config.emailSendsPerAddress.limit) {
    throw new AuthConfigError(
      'EMAIL_SENDS_PER_ADDRESS_TOTAL cannot be below EMAIL_SENDS_PER_ADDRESS.',
    );
  }
  if (config.sessionIdleTimeout > config.sessionAbsoluteTimeout) {
    throw new AuthConfigError('SESSION_IDLE_TIMEOUT cannot exceed SESSION_ABSOLUTE_TIMEOUT.');
  }
  return config;
}
