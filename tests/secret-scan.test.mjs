import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { makeRepo, scriptsDir } from './helpers.mjs';
import { scanLine, forbiddenFile, addedLines } from '../plugins/forge/scripts/secret-scan.mjs';

// Fake secrets are assembled at runtime so no key-like string is committed.
const rnd = (n, chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789') =>
  Array.from({ length: n }, (_, i) => chars[(i * 7 + 3) % chars.length]).join('');
const FAKE = {
  github: ['gh', 'p_', rnd(36)].join(''),
  anthropic: ['sk-', 'ant-', rnd(40)].join(''),
  aws: ['AK', 'IA', rnd(16, 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567')].join(''),
  pem: ['-----BEGIN ', 'RSA PRIVATE', ' KEY-----'].join(''),
};

test('detects common token formats without returning the value', () => {
  assert.deepEqual(scanLine(`token: ${FAKE.github}`).includes('github-token'), true);
  assert.ok(scanLine(`ANTHROPIC_API_KEY=${FAKE.anthropic}`).includes('anthropic-key'));
  assert.ok(scanLine(`aws_access_key_id = ${FAKE.aws}`).includes('aws-access-key'));
  assert.ok(scanLine(FAKE.pem).includes('private-key'));
  for (const hit of scanLine(`x ${FAKE.github}`)) assert.ok(!hit.includes(FAKE.github));
});

test('flags literal secret assignments and passwords in URLs', () => {
  assert.ok(scanLine(`const apiKey = "${rnd(24)}"`).includes('secret-assignment'));
  assert.ok(scanLine(`DATABASE_URL=postgres://app:${rnd(12)}@db.example-prod.net/app`).includes('password-in-url'));
});

test('ignores placeholders, env references and local dev databases', () => {
  assert.deepEqual(scanLine('const apiKey = process.env.API_KEY'), []);
  assert.deepEqual(scanLine('api_key: "${API_KEY_FROM_VAULT}"'), []);
  assert.deepEqual(scanLine('password = "your-password-here"'), []);
  assert.deepEqual(scanLine('postgres://postgres:postgres@localhost:54329/app'), []);
  assert.deepEqual(scanLine(`token: ${FAKE.github} // secret-scan:allow`), []);
  assert.deepEqual(scanLine('curl -H "Authorization: Bearer $TOKEN" https://api.example.com'), []);
});

test('forbidden file names', () => {
  assert.equal(forbiddenFile('.env'), 'env-file');
  assert.equal(forbiddenFile('apps/web/.env.local'), 'env-file');
  assert.equal(forbiddenFile('.env.example'), null);
  assert.equal(forbiddenFile('Eriteach/.claude/settings.local.json'), 'claude-local-settings');
  assert.equal(forbiddenFile('.claude/settings.json'), null);
  assert.equal(forbiddenFile('deploy/id_ed25519'), 'private-key-file');
  assert.equal(forbiddenFile('certs\\server.pem'), 'key-file');
});

test('addedLines reads file names and line numbers from a -U0 diff', () => {
  const diff = [
    'diff --git a/src/a.js b/src/a.js',
    '--- a/src/a.js',
    '+++ b/src/a.js',
    '@@ -3,0 +4,2 @@',
    '+one',
    '+two',
  ].join('\n');
  assert.deepEqual(addedLines(diff), [
    { file: 'src/a.js', line: 4, text: 'one' },
    { file: 'src/a.js', line: 5, text: 'two' },
  ]);
});

function stagedScan(files) {
  const repo = makeRepo({ files });
  // -f: the owner's own git settings may ignore some of these files (Claude Code
  // adds settings.local.json to the global ignore list). The scanner must still
  // block them when someone forces them in.
  spawnSync('git', ['add', '-A', '-f'], { cwd: repo });
  return spawnSync(process.execPath, [path.join(scriptsDir, 'secret-scan.mjs'), '--staged'], { cwd: repo, encoding: 'utf8' });
}

test('--staged blocks a staged secret and never prints it', () => {
  const r = stagedScan({ 'src/config.js': `export const key = "${FAKE.anthropic}";\n` });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /src\/config\.js:1/);
  assert.ok(!r.stderr.includes(FAKE.anthropic));
});

test('--staged blocks .env and settings.local.json even when they look harmless', () => {
  const r = stagedScan({ '.env': 'DEBUG=1\n', '.claude/settings.local.json': '{}\n' });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /env-file/);
  assert.match(r.stderr, /claude-local-settings/);
});

test('--staged passes clean changes', () => {
  const r = stagedScan({ 'src/ok.js': 'export const x = process.env.API_KEY;\n', '.env.example': 'API_KEY=\n' });
  assert.equal(r.status, 0, r.stderr);
});

test('the scanner is self-contained so it can be copied into .git/hooks', () => {
  const text = fs.readFileSync(path.join(scriptsDir, 'secret-scan.mjs'), 'utf8');
  for (const m of text.matchAll(/from '([^']+)'/g)) assert.match(m[1], /^node:/, m[1]);
});

test('a placeholder is the whole value, not a word inside a real-looking secret', () => {
  // Real-looking values that happen to contain placeholder words: still flagged.
  for (const v of [`${rnd(10)}test${rnd(10)}`, 'contest2026!Pw#Long', `sample${rnd(16)}`, `${rnd(8)}example${rnd(8)}`, `fake${rnd(14)}`, 'Password2024!', 'ProdPassword2025', 'production2024', 'secret_token_2024', 'myAccessToken1234', 'dev-secret-key-1', 'password1234']) {
    assert.ok(scanLine(`const apiKey = "${v}"`).includes('secret-assignment'), `should flag a value with a word inside (${v.length} chars)`);
  }
  assert.ok(scanLine(`DATABASE_URL=postgres://app:${rnd(6)}test${rnd(6)}@db.prod-host.net/app`).includes('password-in-url'));
  // Whole-value placeholders and clear markers: still allowed.
  for (const v of ['your-api-key-here', 'CHANGE_ME_PLEASE', 'test_token_1234', 'yourApiKeyHere', 'example-secret-value', 'xxxxxxxxxxxxxx',
    '<your-api-key>', '%API_KEY_VALUE%', '{{ secrets.API_KEY }}', 'replace-with-real-token', 'dummy-password-123']) {
    assert.deepEqual(scanLine(`api_key = "${v}"`), [], `should allow placeholder ${v}`);
  }
});
