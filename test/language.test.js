import test from 'node:test';
import assert from 'node:assert/strict';
import { languageName, withReplyLanguage } from '../src/language.js';

test('language codes and names map to a language name', () => {
  assert.equal(languageName('en'), 'English');
  assert.equal(languageName('EN-us'), 'English');
  assert.equal(languageName('ja'), 'Japanese');
  assert.equal(languageName('ja_JP'), 'Japanese');
  assert.equal(languageName('English'), 'English');
  assert.equal(languageName('日本語'), 'Japanese');
  assert.equal(languageName('ko'), 'ko');
  assert.equal(languageName(''), null);
  assert.equal(languageName(undefined), null);
});

test('action results carry the reply language back to the agent', () => {
  const out = withReplyLanguage({ portCall: 'PORT-1', tasksCreated: 20 }, 'en');
  assert.equal(out.replyLanguage, 'English');
  assert.match(out.replyInstruction, /in English/);
  assert.equal(out.portCall, 'PORT-1');
  assert.deepEqual(Object.keys(out).slice(0, 2), ['replyLanguage', 'replyInstruction']);
  const err = withReplyLanguage({ error: 'boom' }, 'ja');
  assert.equal(err.replyLanguage, 'Japanese');
  assert.equal(err.error, 'boom');
  assert.deepEqual(withReplyLanguage({ a: 1 }, undefined), { a: 1 });
});
