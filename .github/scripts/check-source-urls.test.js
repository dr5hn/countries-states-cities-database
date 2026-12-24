const test = require('node:test');
const assert = require('node:assert/strict');
const dns = require('node:dns');
const { promisify } = require('node:util');
const { checkUrl, publicLookup } = require('./check-source-urls');

test('reject invalid links, credentials, literal addresses and custom ports before networking', async () => {
  for (const url of ['invalid', 'file:///tmp/example', 'https://name:secret@example.org/', 'http://127.0.0.1',
    'https://[::1]/', 'https://example.org:8080']) {
    const result = await checkUrl(url);
    assert.equal(result.ok, false);
    assert.doesNotMatch(JSON.stringify(result), /secret/);
  }
});

test('socket lookup excludes local and special ranges and returns only checked addresses', async t => {
  const addresses = ['10.0.0.1', '169.254.169.254', '::1', '::ffff:127.0.0.1', 'fc00::1', 'fe80::1', '2001:db8::1']
    .map(address => ({ address, family: address.includes(':') ? 6 : 4 }));
  t.mock.method(dns, 'lookup', (host, options, cb) => cb(null, addresses));
  const lookup = promisify(publicLookup);
  await assert.rejects(lookup('example.org', { all: true }), /No public address/);
  const publicIP = { address: '93.184.216.34', family: 4 };
  addresses.push(publicIP);
  assert.deepEqual(await lookup('example.org', { all: true }), [publicIP]);
  assert.equal(await lookup('example.org', {}), publicIP.address);
});
