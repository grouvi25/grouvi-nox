import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluate } from '../../src/metrics/alerts.js';
import { settleContainers } from '../../src/metrics/index.js';

test('a container that finished with code 0 raises no alert, a crashed one does', () => {
  const alerts = evaluate({ containers: { items: [
    { name: 'init', state: 'exited', status: 'Exited (0) 13 hours ago' },
    { name: 'worker', state: 'exited', status: 'Exited (1) 2 hours ago' },
    { name: 'paused', state: 'paused', status: 'Up 1 hour (Paused)' },
  ] } });
  const keys = alerts.map(a => a.key);
  assert.ok(!keys.includes('docker:init'));
  assert.ok(keys.includes('docker:worker'));
  assert.ok(keys.includes('docker:paused'));
});

test('a late Docker broker keeps the last good container list instead of clearing alerts', () => {
  const good = { available: true, items: [{ name: 'worker', state: 'exited', status: 'Exited (1)' }] };
  const failed = { available: false, items: [] };
  const first = settleContainers(good, null, 1000);
  assert.equal(first.value, good);
  const second = settleContainers(failed, first.last, 1000 + 60_000);
  assert.equal(second.value.items.length, 1);
  assert.equal(second.value.stale, true);
  const expired = settleContainers(failed, first.last, 1000 + 6 * 60_000);
  assert.equal(expired.value, failed);
});
