/**
 * Source URL Check (Idea 16)
 * Extracts URLs from PR description and verifies they are accessible (not 404).
 */

const core = require('@actions/core');
const github = require('@actions/github');
const https = require('https');
const http = require('http');

const dns = require('node:dns');
const net = require('node:net');
const ipaddr = require('ipaddr.js');

const TIMEOUT_MS = 10000;

/** Resolve once at connection time. Never let the socket repeat an unchecked lookup. */
function publicLookup(host, options, callback) {
  dns.lookup(host, { all: true }, (error, addresses) => {
    if (error) return callback(error);
    const allowed = addresses.filter(({ address }) => {
      const ip = ipaddr.parse(address);
      return ip.range() === 'unicast' && (ip.kind() === 'ipv4' || ip.match(ipaddr.parse('2000::'), 3));
    });
    if (!allowed.length) return callback(new Error('No public address'));
    if (options.all) return callback(null, allowed);
    callback(null, allowed[0].address, allowed[0].family);
  });
}

/** Check one public web URL without following redirects or disclosing query parameters in logs. */
async function checkUrl(raw) {
  const url = URL.parse(raw);
  if (!url || !['http:', 'https:'].includes(url.protocol) || url.username || url.password ||
      url.port || net.isIP(url.hostname.replace(/^\[|\]$/g, ''))) {
    return { url: 'Source link', ok: false, error: 'Expected an HTTP(S) hostname on its default port' };
  }
  const lib = url.protocol === 'https:' ? https : http;
  const signal = AbortSignal.timeout(TIMEOUT_MS);
  return new Promise((resolve) => {
    const req = lib.request(url, { method: 'HEAD', agent: false, signal, lookup: publicLookup }, (res) => {
      res.resume();
      resolve({ url: url.origin, status: res.statusCode, ok: res.statusCode >= 200 && res.statusCode < 300 });
    });
    req.on('error', err => resolve({ url: url.origin, ok: false, error: signal.aborted ? 'Timeout' : err.message }));
    req.end();
  });
}

async function run() {
  const { pull_request: pr } = github.context.payload;

  if (!pr) {
    core.setFailed('This script must run on a pull_request event.');
    return;
  }

  const body = pr.body || '';

  // Extract URLs from PR description
  const urlPattern = /https?:\/\/[^\s)>"',]+/gi;
  const urls = [...new Set(body.match(urlPattern) || [])];

  // Filter out common non-source URLs
  const excludePatterns = [
    /github\.com\/dr5hn/i,
    /github\.com\/.*\/pull\//i,
    /github\.com\/.*\/issues\//i,
    /countrystatecity\.in/i,
  ];

  const sourceUrls = urls.filter(
    (url) => !excludePatterns.some((p) => p.test(url))
  );

  if (sourceUrls.length === 0) {
    core.info('No source URLs found in PR description.');
    core.setOutput('errors', JSON.stringify([]));
    core.setOutput('valid', '0');
    return;
  }

  core.info(`Checking ${sourceUrls.length} source URL(s)...`);

  const errors = [];
  let validCount = 0;

  // Check each URL (limit to 5 to avoid rate limiting)
  const urlsToCheck = sourceUrls.slice(0, 5);

  for (const result of await Promise.all(urlsToCheck.map(checkUrl))) {
    const { url } = result;
    if (result.ok) {
      validCount++;
      core.info(`[OK] ${url} (${result.status})`);
    } else {
      const reason = result.error || `HTTP ${result.status}`;
      errors.push(`Source URL not verified: ${url} (${reason})`);
      core.warning(`[FAIL] ${url} (${reason})`);
    }
  }

  if (sourceUrls.length > 5) {
    core.info(`Only checked first 5 of ${sourceUrls.length} URLs.`);
  }

  core.setOutput('errors', JSON.stringify(errors));
  core.setOutput('valid', validCount.toString());
}

if (require.main === module) run().catch((err) => core.setFailed(err.message));

module.exports = { checkUrl, publicLookup };
