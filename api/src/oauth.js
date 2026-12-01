'use strict';

// Serwer OAuth dla Sveltia CMS (backend GitHub) — port protokołu sveltia-cms-auth
// na Azure Functions. Czyste funkcje: wejście { url, headers, env }, wyjście
// { status, headers, body }. Rejestracja funkcji HTTP jest w index.js.
//
// Protokół (okno popup otwierane przez CMS):
//   1. GET /api/auth?provider=github&site_id=...&scope=repo
//      → 302 do GitHuba z losowym `state` (kopia w ciasteczku HttpOnly).
//   2. GET /api/callback?code=...&state=...
//      → weryfikacja `state`, wymiana `code` na token, strona HTML, która
//        oddaje token oknu CMS przez postMessage — WYŁĄCZNIE do zaufanego originu
//        (origin strony callbacku + opcjonalnie ALLOWED_ORIGINS).

const crypto = require('node:crypto');

const PROVIDER = 'github';
const GITHUB_ORIGIN = 'https://github.com';
const STATE_COOKIE = 'sveltia_cms_oauth_state';
const STATE_TTL_SECONDS = 600;
const TOKEN_TIMEOUT_MS = 10000;
const DEFAULT_SCOPE = 'repo';
const ALLOWED_SCOPE_PARTS = new Set(['repo', 'public_repo', 'user', 'read:user', 'user:email']);

class OAuthError extends Error {
  constructor(code, message, status = 400) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

function parseOrigin(value, label) {
  let url;
  try {
    url = new URL(value);
  } catch {
    throw new OAuthError('CONFIG_INVALID', `Niepoprawny adres w ${label}.`, 500);
  }
  if (url.protocol !== 'https:' && url.hostname !== 'localhost') {
    throw new OAuthError('CONFIG_INVALID', `${label} musi używać https.`, 500);
  }
  return url.origin;
}

function readConfig(env) {
  const clientId = (env.GITHUB_CLIENT_ID || '').trim();
  const clientSecret = (env.GITHUB_CLIENT_SECRET || '').trim();
  if (!clientId || !clientSecret) {
    throw new OAuthError('CONFIG_MISSING', 'Brak konfiguracji serwera logowania.', 500);
  }
  const allowedOrigins = (env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)
    .map((item) => parseOrigin(item, 'ALLOWED_ORIGINS'));
  const baseUrl = env.OAUTH_BASE_URL ? parseOrigin(env.OAUTH_BASE_URL, 'OAUTH_BASE_URL') : null;
  return Object.freeze({ clientId, clientSecret, allowedOrigins, baseUrl });
}

function getHeader(headers, name) {
  if (!headers) return '';
  if (typeof headers.get === 'function') return headers.get(name) || '';
  return headers[name] || headers[name.toLowerCase()] || '';
}

// Origin, pod którym działa ten serwer. SWA ustawia X-Forwarded-Host; GitHub i tak
// odrzuci redirect_uri niezgodny z zarejestrowanym adresem callback.
function resolveBaseUrl(requestUrl, headers, config) {
  if (config.baseUrl) return config.baseUrl;
  const url = new URL(requestUrl);
  const host = getHeader(headers, 'x-forwarded-host').split(',')[0].trim() || url.host;
  const proto = getHeader(headers, 'x-forwarded-proto').split(',')[0].trim() || url.protocol.slice(0, -1);
  return parseOrigin(`${proto}://${host}`, 'adresie żądania');
}

function normalizeScope(raw) {
  const value = (raw || DEFAULT_SCOPE).trim();
  const parts = value.split(/[\s,]+/).filter(Boolean);
  if (!parts.length || parts.some((part) => !ALLOWED_SCOPE_PARTS.has(part))) {
    throw new OAuthError('UNSUPPORTED_SCOPE', 'Nieobsługiwany zakres uprawnień.');
  }
  if (!parts.includes('repo') && !parts.includes('public_repo')) {
    throw new OAuthError('UNSUPPORTED_SCOPE', 'Zakres musi zawierać repo lub public_repo.');
  }
  return parts.join(',');
}

function parseCookies(header) {
  return String(header || '')
    .split(';')
    .map((part) => part.trim())
    .filter(Boolean)
    .reduce((acc, part) => {
      const index = part.indexOf('=');
      if (index > 0) acc.set(part.slice(0, index), part.slice(index + 1));
      return acc;
    }, new Map());
}

function stateCookie(value, maxAge) {
  return `${STATE_COOKIE}=${value}; Path=/api; Max-Age=${maxAge}; HttpOnly; Secure; SameSite=Lax`;
}

function safeEqual(a, b) {
  const left = Buffer.from(String(a));
  const right = Buffer.from(String(b));
  return left.length === right.length && left.length > 0 && crypto.timingSafeEqual(left, right);
}

// JSON osadzany w <script>: bez możliwości zamknięcia znacznika ani wstrzyknięcia HTML.
function scriptJson(value) {
  return JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

function renderHandshakePage({ result, allowedOrigins, nonce }) {
  const state = result.token ? 'success' : 'error';
  const content = result.token
    ? { provider: PROVIDER, token: result.token }
    : { provider: PROVIDER, error: result.error, errorCode: result.errorCode };
  const message = `authorization:${PROVIDER}:${state}:${JSON.stringify(content)}`;
  const info = result.token
    ? 'Trwa logowanie… To okno zamknie się automatycznie.'
    : 'Logowanie nie powiodło się. Zamknij to okno i spróbuj ponownie.';
  return `<!doctype html>
<html lang="pl">
<head><meta charset="utf-8"><meta name="robots" content="noindex"><title>Logowanie do panelu</title></head>
<body>
<p id="info">${info}</p>
<script nonce="${nonce}">
(() => {
  const message = ${scriptJson(message)};
  const trusted = new Set([window.location.origin].concat(${scriptJson(allowedOrigins)}));
  if (!window.opener) {
    document.getElementById('info').textContent = 'Otwórz panel /admin i zaloguj się stamtąd.';
    return;
  }
  window.addEventListener('message', (event) => {
    if (event.source !== window.opener || !trusted.has(event.origin)) return;
    if (event.data !== 'authorizing:${PROVIDER}') return;
    window.opener.postMessage(message, event.origin);
  });
  window.opener.postMessage('authorizing:${PROVIDER}', '*');
})();
</script>
</body>
</html>
`;
}

function htmlResponse({ status = 200, result, allowedOrigins = [] }) {
  const nonce = crypto.randomBytes(16).toString('base64');
  return {
    status,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
      'Content-Security-Policy': `default-src 'none'; script-src 'nonce-${nonce}'; base-uri 'none'; frame-ancestors 'none'`,
      'Referrer-Policy': 'no-referrer',
      'X-Content-Type-Options': 'nosniff',
      'Set-Cookie': stateCookie('', 0),
    },
    body: renderHandshakePage({ result, allowedOrigins, nonce }),
  };
}

function errorResponse(error, allowedOrigins) {
  const known = error instanceof OAuthError;
  return htmlResponse({
    status: known ? error.status : 500,
    result: {
      error: known ? error.message : 'Nieoczekiwany błąd serwera logowania.',
      errorCode: known ? error.code : 'SERVER_ERROR',
    },
    allowedOrigins,
  });
}

function handleAuth({ url, headers, env }) {
  let config;
  try {
    config = readConfig(env);
    const query = new URL(url).searchParams;
    if (query.get('provider') !== PROVIDER) {
      throw new OAuthError('UNSUPPORTED_BACKEND', 'Obsługiwany jest wyłącznie GitHub.');
    }
    const scope = normalizeScope(query.get('scope'));
    const state = crypto.randomBytes(32).toString('hex');
    const authorize = new URL('/login/oauth/authorize', GITHUB_ORIGIN);
    authorize.search = new URLSearchParams({
      client_id: config.clientId,
      redirect_uri: `${resolveBaseUrl(url, headers, config)}/api/callback`,
      scope,
      state,
      allow_signup: 'false',
    }).toString();
    return {
      status: 302,
      headers: {
        Location: authorize.toString(),
        'Cache-Control': 'no-store',
        'Set-Cookie': stateCookie(state, STATE_TTL_SECONDS),
      },
      body: '',
    };
  } catch (error) {
    return errorResponse(error, config ? config.allowedOrigins : []);
  }
}

async function exchangeCode({ code, redirectUri, config, fetchImpl }) {
  let response;
  try {
    response = await fetchImpl(`${GITHUB_ORIGIN}/login/oauth/access_token`, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        'User-Agent': 'sveltia-cms-auth-azure',
      },
      body: JSON.stringify({
        client_id: config.clientId,
        client_secret: config.clientSecret,
        code,
        redirect_uri: redirectUri,
      }),
      signal: AbortSignal.timeout(TOKEN_TIMEOUT_MS),
    });
  } catch {
    throw new OAuthError('TOKEN_REQUEST_FAILED', 'Brak odpowiedzi z GitHuba.', 502);
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok || !data.access_token) {
    const code = typeof data.error === 'string' ? data.error.slice(0, 64) : 'unknown';
    throw new OAuthError('TOKEN_REQUEST_FAILED', `GitHub odrzucił logowanie (${code}).`, 502);
  }
  return data.access_token;
}

async function handleCallback({ url, headers, env, fetchImpl = fetch }) {
  let config;
  try {
    config = readConfig(env);
    const query = new URL(url).searchParams;
    if (query.get('error')) {
      throw new OAuthError('AUTH_DENIED', 'Logowanie zostało anulowane lub odrzucone.');
    }
    const code = query.get('code');
    const state = query.get('state');
    const expected = parseCookies(getHeader(headers, 'cookie')).get(STATE_COOKIE);
    if (!code || !state || !expected || !safeEqual(state, expected)) {
      throw new OAuthError('CSRF_DETECTED', 'Sesja logowania wygasła lub jest niepoprawna. Spróbuj ponownie.');
    }
    const redirectUri = `${resolveBaseUrl(url, headers, config)}/api/callback`;
    const token = await exchangeCode({ code, redirectUri, config, fetchImpl });
    return htmlResponse({ result: { token }, allowedOrigins: config.allowedOrigins });
  } catch (error) {
    return errorResponse(error, config ? config.allowedOrigins : []);
  }
}

module.exports = {
  handleAuth,
  handleCallback,
  readConfig,
  normalizeScope,
  parseCookies,
  scriptJson,
  renderHandshakePage,
  OAuthError,
  STATE_COOKIE,
};
