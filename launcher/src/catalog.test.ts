import assert from 'node:assert/strict';
import test from 'node:test';
import { readReleases } from './catalog.ts';

function version(id: string, type = 'release', releaseTime = '2024-08-08T00:00:00Z') {
  return { id, type, releaseTime };
}

test('includes releases from 1.8.9, sorted by release date', () => {
  const result = readReleases({ versions: [
    version('1.8.9', 'release', '2015-12-09T00:00:00Z'),
    version('26.1', 'release', '2026-03-01T00:00:00Z'),
    version('1.8.8'),
    version('26.2-snapshot-1', 'snapshot'),
    version('1.21.1'),
    version('1.21.1'),
    version('unknown'),
  ] });
  assert.deepEqual(result.map(entry => entry.id), ['26.1', '1.21.1', '1.8.9']);
});

test('rejects malformed manifests and invalid dates', () => {
  assert.throws(() => readReleases(null));
  assert.throws(() => readReleases({ versions: [null] }));
  assert.throws(() => readReleases({ versions: [version('1.21.1', 'release', 'bad')] }));
});
