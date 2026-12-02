'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {
  handleAuth,
  handleCallback,
  normalizeScope,
  readConfig,
  scriptJson,
  STATE_COOKIE,
} = require('../src/oauth');

const BASE = 'https://parmezzan.pl';
const ENV = Object.freeze({
  GITHUB_CLIENT_ID: 'client-id',
  GITHUB_CLIENT_SECRET: 'client-secret',
  OAUTH_BASE_URL: BASE,
});

function authRequest(query, env = ENV) {
  return handleAuth({ url: `${BASE}/api/auth?${query}`, headers: new Headers(), env });
}

function startFlow() {
  const response = authRequest('provider=github&site_id=parmezzan.pl&scope=repo');
  const state = new URL(response.headers.Location).searchParams.get('state');
  return { response, state };
}

function fakeFetch(reply, calls = []) {
  return async (url, init) => {
    calls.push({ url, init });
    return { ok: reply.ok !== false, json: async () => reply.body };
  };
}

function callback({ query, cookie, fetchImpl, env = ENV }) {
  const headers = new Headers(cookie ? { cookie } : {});
  return handleCallback({ url: `${BASE}/api/callback?${query}`, headers, env, fetchImpl });
}

test('auth: przekierowuje do GitHuba ze state, redirect_uri i ciasteczkiem', () => {
  const { response, state } = startFlow();
  assert.equal(response.status, 302);
  const location = new URL(response.headers.Location);
  assert.equal(location.origin + location.pathname, 'https://github.com/login/oauth/authorize');
  assert.equal(location.searchParams.get('client_id'), 'client-id');
  assert.equal(location.searchParams.get('redirect_uri'), `${BASE}/api/callback`);
  assert.equal(location.searchParams.get('scope'), 'repo');
  assert.match(state, /^[0-9a-f]{64}$/);
  const cookie = response.headers['Set-Cookie'];
  assert.ok(cookie.startsWith(`${STATE_COOKIE}=${state};`));
  for (const flag of ['HttpOnly', 'Secure', 'SameSite=Lax', 'Path=/api', 'Max-Age=600']) {
    assert.ok(cookie.includes(flag), flag);
  }
  assert.ok(!response.headers.Location.includes('client-secret'));
});

test('auth: state jest losowy w każdym żądaniu', () => {
  assert.notEqual(startFlow().state, startFlow().state);
});

test('auth: odrzuca innego dostawcę niż github', () => {
  const response = authRequest('provider=gitlab');
  assert.equal(response.status, 400);
  assert.ok(response.body.includes('UNSUPPORTED_BACKEND'));
});

test('auth: brak konfiguracji daje 500 bez szczegółów', () => {
  const response = authRequest('provider=github', {});
  assert.equal(response.status, 500);
  assert.ok(response.body.includes('CONFIG_MISSING'));
});

test('auth: redirect_uri pochodzi z OAUTH_BASE_URL, a nie z nagłówków żądania', () => {
  const env = { ...ENV, OAUTH_BASE_URL: 'https://example.org/' };
  const headers = new Headers({ 'x-forwarded-host': 'evil.example.net', 'x-forwarded-proto': 'https' });
  const response = handleAuth({ url: 'https://app.azurewebsites.net/api/auth?provider=github', headers, env });
  const location = new URL(response.headers.Location);
  assert.equal(location.searchParams.get('redirect_uri'), 'https://example.org/api/callback');
});

test('auth: brak OAUTH_BASE_URL daje CONFIG_MISSING zamiast fallbacku na nagłówki', () => {
  const { OAUTH_BASE_URL, ...env } = ENV;
  for (const value of [undefined, '', '   ']) {
    const response = authRequest('provider=github', value === undefined ? env : { ...env, OAUTH_BASE_URL: value });
    assert.equal(response.status, 500);
    assert.ok(response.body.includes('CONFIG_MISSING'));
  }
});

test('callback: brak OAUTH_BASE_URL daje CONFIG_MISSING przed wymianą kodu', async () => {
  const { OAUTH_BASE_URL, ...env } = ENV;
  const calls = [];
  const response = await callback({
    query: 'code=abc&state=abc',
    cookie: `${STATE_COOKIE}=abc`,
    fetchImpl: fakeFetch({ body: {} }, calls),
    env,
  });
  assert.equal(response.status, 500);
  assert.ok(response.body.includes('CONFIG_MISSING'));
  assert.equal(calls.length, 0);
});

test('callback: wymiana kodu używa OAUTH_BASE_URL, a nie hosta żądania', async () => {
  const env = { ...ENV, OAUTH_BASE_URL: 'https://example.org' };
  const calls = [];
  const response = await handleCallback({
    url: 'https://app.azurewebsites.net/api/callback?code=abc&state=abc',
    headers: new Headers({ cookie: `${STATE_COOKIE}=abc`, 'x-forwarded-host': 'evil.example.net' }),
    env,
    fetchImpl: fakeFetch({ body: { access_token: 'tok' } }, calls),
  });
  assert.equal(response.status, 200);
  assert.equal(calls.length, 1);
  assert.equal(JSON.parse(calls[0].init.body).redirect_uri, 'https://example.org/api/callback');
});

test('readConfig: OAUTH_BASE_URL wymagany, https i normalizowany do originu', () => {
  assert.equal(readConfig({ ...ENV, OAUTH_BASE_URL: 'https://parmezzan.pl/' }).baseUrl, 'https://parmezzan.pl');
  assert.throws(() => readConfig({ ...ENV, OAUTH_BASE_URL: 'http://parmezzan.pl' }), /https/);
  assert.throws(() => readConfig({ ...ENV, OAUTH_BASE_URL: 'nie-adres' }));
  assert.throws(() => readConfig({ GITHUB_CLIENT_ID: 'a', GITHUB_CLIENT_SECRET: 'b' }), /konfiguracji/);
});

test('normalizeScope: domyślnie repo, odrzuca nieznane i bez repo', () => {
  assert.equal(normalizeScope(null), 'repo');
  assert.equal(normalizeScope('repo,user'), 'repo,user');
  assert.throws(() => normalizeScope('repo,admin:org'), /zakres/i);
  assert.throws(() => normalizeScope('user'), /repo/);
});

test('readConfig: ALLOWED_ORIGINS tylko jako poprawne originy https', () => {
  const config = readConfig({ ...ENV, ALLOWED_ORIGINS: 'https://a.example.com, https://b.example.com/x' });
  assert.deepEqual(config.allowedOrigins, ['https://a.example.com', 'https://b.example.com']);
  assert.throws(() => readConfig({ ...ENV, ALLOWED_ORIGINS: 'http://evil.example.com' }));
  assert.throws(() => readConfig({ ...ENV, ALLOWED_ORIGINS: 'nie-adres' }));
});

test('callback: niezgodny state → CSRF_DETECTED i brak zapytania do GitHuba', async () => {
  const { state } = startFlow();
  const calls = [];
  const response = await callback({
    query: `code=abc&state=${state}`,
    cookie: `${STATE_COOKIE}=${'0'.repeat(64)}`,
    fetchImpl: fakeFetch({ body: { access_token: 'x' } }, calls),
  });
  assert.equal(response.status, 400);
  assert.ok(response.body.includes('CSRF_DETECTED'));
  assert.equal(calls.length, 0);
});

test('callback: brak ciasteczka → CSRF_DETECTED', async () => {
  const response = await callback({ query: 'code=abc&state=abc', fetchImpl: fakeFetch({ body: {} }) });
  assert.ok(response.body.includes('CSRF_DETECTED'));
});

test('callback: sukces — token w komunikacie, ciasteczko wyczyszczone, CSP z nonce', async () => {
  const { state } = startFlow();
  const calls = [];
  const response = await callback({
    query: `code=abc&state=${state}`,
    cookie: `other=1; ${STATE_COOKIE}=${state}`,
    fetchImpl: fakeFetch({ body: { access_token: 'gho_TOKEN' } }, calls),
  });
  assert.equal(response.status, 200);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, 'https://github.com/login/oauth/access_token');
  const sent = JSON.parse(calls[0].init.body);
  assert.deepEqual(sent, {
    client_id: 'client-id',
    client_secret: 'client-secret',
    code: 'abc',
    redirect_uri: `${BASE}/api/callback`,
  });
  assert.ok(response.body.includes('authorization:github:success:'));
  assert.ok(response.body.includes('gho_TOKEN'));
  assert.ok(response.body.includes('trusted.has(event.origin)'));
  assert.ok(response.body.includes('event.source !== window.opener'));
  assert.match(response.headers['Set-Cookie'], /Max-Age=0/);
  assert.equal(response.headers['Cache-Control'], 'no-store');
  const nonce = /script-src 'nonce-([^']+)'/.exec(response.headers['Content-Security-Policy'])[1];
  assert.ok(response.body.includes(`<script nonce="${nonce}">`));
});

test('callback: token nie może zamknąć znacznika <script>', async () => {
  const { state } = startFlow();
  const response = await callback({
    query: `code=abc&state=${state}`,
    cookie: `${STATE_COOKIE}=${state}`,
    fetchImpl: fakeFetch({ body: { access_token: '</script><script>alert(1)</script>' } }),
  });
  assert.ok(!response.body.includes('</script><script>alert(1)'));
  assert.equal(response.body.match(/<\/script>/g).length, 1);
});

test('callback: odmowa GitHuba → błąd bez tokenu', async () => {
  const { state } = startFlow();
  const response = await callback({
    query: `code=abc&state=${state}`,
    cookie: `${STATE_COOKIE}=${state}`,
    fetchImpl: fakeFetch({ body: { error: 'bad_verification_code' } }),
  });
  assert.equal(response.status, 502);
  assert.ok(response.body.includes('TOKEN_REQUEST_FAILED'));
  assert.ok(response.body.includes('authorization:github:error:'));
});

test('callback: anulowanie przez użytkownika → AUTH_DENIED', async () => {
  const response = await callback({ query: 'error=access_denied', fetchImpl: fakeFetch({ body: {} }) });
  assert.ok(response.body.includes('AUTH_DENIED'));
});

test('callback: wyjątek sieci → TOKEN_REQUEST_FAILED', async () => {
  const { state } = startFlow();
  const response = await callback({
    query: `code=abc&state=${state}`,
    cookie: `${STATE_COOKIE}=${state}`,
    fetchImpl: async () => {
      throw new Error('ECONNRESET');
    },
  });
  assert.equal(response.status, 502);
  assert.ok(!response.body.includes('ECONNRESET'));
});

test('callback: ALLOWED_ORIGINS trafia do listy zaufanych', async () => {
  const { state } = startFlow();
  const response = await callback({
    query: `code=abc&state=${state}`,
    cookie: `${STATE_COOKIE}=${state}`,
    env: { ...ENV, ALLOWED_ORIGINS: 'https://preview.example.com' },
    fetchImpl: fakeFetch({ body: { access_token: 't' } }),
  });
  assert.ok(response.body.includes('"https://preview.example.com"'));
});

test('scriptJson: neutralizuje znaki HTML i separatory linii', () => {
  assert.equal(scriptJson('<a>&\u2028'), '"\\u003ca\\u003e\\u0026\\u2028"');
});

test('readConfig: http://localhost nie jest akceptowany w ALLOWED_ORIGINS', () => {
  assert.throws(() => readConfig({ ...ENV, ALLOWED_ORIGINS: 'http://localhost:8080' }));
});
