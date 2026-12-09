'use strict';

const assert = require('node:assert/strict');

function verifyRelease(tag, pkg, lock) {
  assert.match(
    tag ?? '',
    /^v\d+\.\d+\.\d+$/,
    'A stable vX.Y.Z release tag is required',
  );
  assert.equal(pkg.name, 'pal-crawl', 'Unexpected package name');
  assert.equal(
    tag,
    `v${pkg.version}`,
    'Release tag must match package version',
  );
  assert.equal(lock.name, pkg.name, 'Lockfile package name must match');
  assert.equal(lock.version, pkg.version, 'Lockfile version must match');
  assert.equal(
    lock.packages?.['']?.name,
    pkg.name,
    'Lockfile root name must match',
  );
  assert.equal(
    lock.packages?.['']?.version,
    pkg.version,
    'Lockfile root version must match',
  );
}

if (require.main === module) {
  verifyRelease(
    process.env.RELEASE_TAG,
    require('../package.json'),
    require('../package-lock.json'),
  );
  console.log(`Release identity verified: ${process.env.RELEASE_TAG}`);
}

module.exports = { verifyRelease };
