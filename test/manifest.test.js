import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// forge lint rejects an action with more than 10 inputs; catch that before a deploy does.
test('every Rovo action declares at most 10 inputs', () => {
  const manifest = readFileSync(new URL('../manifest.yml', import.meta.url), 'utf8');
  const actions = [...manifest.matchAll(/^    - key: (\S+)\n      name:[\s\S]*?(?=^    - key:|^  \S)/gm)];
  assert.ok(actions.length >= 5);
  for (const [block, key] of actions) {
    const inputs = block.match(/^        \w+:\n          title:/gm) || [];
    assert.ok(inputs.length <= 10, `${key} has ${inputs.length} inputs`);
  }
});
