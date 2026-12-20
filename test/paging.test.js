import test from 'node:test';
import assert from 'node:assert/strict';
import { collectPages } from '../src/paging.js';

// A fake Jira with 105 issues (5 port calls x 21), served 100 per page.
const all = Array.from({ length: 105 }, (_, n) => ({ key: `PORT-${n + 1}` }));
const fakePage = async ({ nextPageToken, maxResults }) => {
  const start = nextPageToken ? Number(nextPageToken) : 0;
  const issues = all.slice(start, start + maxResults);
  const next = start + issues.length;
  return next < all.length ? { issues, nextPageToken: String(next) } : { issues };
};

test('search follows nextPageToken past the first page', async () => {
  const got = await collectPages(fakePage);
  assert.equal(got.length, 105);
  assert.equal(got[104].key, 'PORT-105');
});

test('search stops at the limit', async () => {
  const got = await collectPages(fakePage, { limit: 30 });
  assert.equal(got.length, 30);
});
