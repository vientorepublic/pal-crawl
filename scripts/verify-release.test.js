'use strict';

const assert = require('node:assert/strict');
const { test } = require('node:test');
const { verifyRelease } = require('./verify-release');

const pkg = { name: 'pal-crawl', version: '2.3.6' };
const lock = { ...pkg, packages: { '': { ...pkg } } };

test('accepts a matching stable release', () => {
  assert.doesNotThrow(() => verifyRelease('v2.3.6', pkg, lock));
});

for (const tag of [undefined, 'main', '2.3.6', 'v2.3.6-beta.1', 'v2.3.5']) {
  test(`rejects invalid or mismatched tag ${tag}`, () => {
    assert.throws(() => verifyRelease(tag, pkg, lock));
  });
}

for (const field of ['name', 'version']) {
  test(`rejects a mismatched package ${field}`, () => {
    assert.throws(() =>
      verifyRelease('v2.3.6', { ...pkg, [field]: 'wrong' }, lock),
    );
  });
  test(`rejects a mismatched lockfile ${field}`, () => {
    assert.throws(() =>
      verifyRelease('v2.3.6', pkg, { ...lock, [field]: 'wrong' }),
    );
  });
  test(`rejects a mismatched lockfile root ${field}`, () => {
    const changed = { ...lock, packages: { '': { ...pkg, [field]: 'wrong' } } };
    assert.throws(() => verifyRelease('v2.3.6', pkg, changed));
  });
}

test('rejects a missing lockfile root', () => {
  assert.throws(() => verifyRelease('v2.3.6', pkg, { ...lock, packages: {} }));
});
