import test from 'node:test';
import assert from 'node:assert/strict';
import { formatGeminiError } from './apiErrors.ts';

test('unknown errors return a generic message instead of the raw internal error', () => {
  const result = formatGeminiError(new Error('ECONNRESET at /srv/app/node_modules/@google/genai/dist/index.js:812'));

  assert.equal(result.status, 500);
  assert.doesNotMatch(result.message, /ECONNRESET|node_modules/);
});

test('quota errors are mapped to 429', () => {
  const result = formatGeminiError(new Error('got status: 429 RESOURCE_EXHAUSTED'));

  assert.equal(result.status, 429);
});

test('missing API key is mapped to 503', () => {
  const result = formatGeminiError(new Error('GEMINI_API_KEY ortam değişkeni tanımlı değil.'));

  assert.equal(result.status, 503);
});
