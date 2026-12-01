'use strict';

const { app } = require('@azure/functions');
const { handleAuth, handleCallback } = require('./oauth');

function toInput(request) {
  return { url: request.url, headers: request.headers, env: process.env };
}

function logFailure(context, name, response) {
  if (response.status >= 400) {
    context.warn(`${name}: logowanie zakończone błędem (HTTP ${response.status}).`);
  }
  return response;
}

app.http('auth', {
  methods: ['GET'],
  authLevel: 'anonymous',
  route: 'auth',
  handler: async (request, context) => logFailure(context, 'auth', handleAuth(toInput(request))),
});

app.http('callback', {
  methods: ['GET'],
  authLevel: 'anonymous',
  route: 'callback',
  handler: async (request, context) =>
    logFailure(context, 'callback', await handleCallback(toInput(request))),
});
