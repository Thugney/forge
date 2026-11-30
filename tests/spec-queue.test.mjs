// Spec-køen: én samtale skriver specer, én bygge-økt tar alle godkjente.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { makePluginRoot, makeRepo, tmp, runScript, context, scriptsDir, realPluginRoot, repoRoot } from './helpers.mjs';

const specs = await import(pathToFileURL(path.join(scriptsDir, 'lib', 'specs.mjs')).href);
const cli = await import(pathToFileURL(path.join(scriptsDir, 'spec-queue.mjs')).href);
const { classifyWork } = await import(pathToFileURL(path.join(scriptsDir, 'lib', 'classify.mjs')).href);

const spec = (title, status, { deps = 'none', door = 'two-way', body = '' } = {}) =>
  `# ${title}\nIn plain words: x.\nStatus: ${status}\nDepends on: ${deps}\nDoor: ${door}\n\n## Why\n${body}\n`;

test('parseStatus reads English and Norwegian, the first status word wins, unknown is never approved', () => {
  const cases = {
    Draft: 'draft',
    'Approved by owner 2026-11-30': 'approved',
    'godkjent av eieren 30. november': 'approved',
    'utkast til godkjenning': 'draft',
    'til godkjenning i pull requesten': 'draft',
    'Built (round build/2026-12-01)': 'built',
    'bygget, til testing hos eieren': 'built',
    'ferdig, flettet til main. Før det: godkjent av eieren': 'done',
    'Blocked: the payment provider has no test account': 'blocked',
    'stoppet, venter på svar': 'blocked',
    'Godkjent': 'approved',
    'we will see': 'unknown',
    '': 'unknown',
  };
  for (const [text, want] of Object.entries(cases)) assert.equal(specs.parseStatus(text), want, text);
});

test('listSpecs finds specs in specs/ and docs/specs/, reads the header only, skips files without a status', () => {
  const dir = makeRepo({
    files: {
      'specs/002-login/spec.md': spec('Login', 'Approved by owner 2026-11-30', { deps: '001' }),
      'specs/001-menu/spec.md': spec('Menu', 'Done'),
      'specs/010-notes.md': spec('Notes', 'Draft'),
      'specs/README.md': 'Status: approved\n',
      'specs/003-old/spec.md': '# Old\n\nNo status line here.\n',
      'docs/specs/004-pay.md': spec('Pay', 'godkjent', { door: 'one-way' }),
      'specs/005-late/spec.md': '# Late\nIn plain words: x.\n\n## Why\nStatus: approved\n',
      'specs/006-bold/spec.md': '﻿# Bold\r\n**Status:** godkjent av eieren\r\n**Avhenger av:** 002 og 004\r\n**Dør:** enveis\r\n',
    },
  });
  const list = specs.listSpecs(dir);
  assert.deepEqual(list.map((s) => [s.id, s.status]), [['001', 'done'], ['002', 'approved'], ['004', 'approved'], ['006', 'approved'], ['010', 'draft']]);
  const byId = Object.fromEntries(list.map((s) => [s.id, s]));
  assert.deepEqual(byId['002'].dependsOn, ['001']);
  assert.equal(byId['004'].oneWay, true);
  assert.equal(byId['004'].file, 'docs/specs/004-pay.md');
  assert.deepEqual(byId['006'].dependsOn, ['002', '004']);
  assert.equal(byId['006'].oneWay, true);
  assert.equal(byId['006'].title, 'Bold');
});

test('buildQueue: independent specs share a wave (at most three), dependents wait for their wave, a one-way door goes alone and last', () => {
  const s = (id, status, dependsOn = [], oneWay = false) => ({ id, name: id, file: `specs/${id}.md`, title: id, status, dependsOn, oneWay });
  const q = specs.buildQueue([
    s('001', 'done'),
    s('002', 'approved', ['001']),
    s('003', 'approved'),
    s('004', 'approved'),
    s('005', 'approved'),
    s('006', 'approved', ['002']),
    s('007', 'approved', [], true),
    s('008', 'draft'),
    s('009', 'approved', ['008']),
    s('010', 'approved', ['009']),
    s('011', 'approved', ['404']),
    s('012', 'approved', ['013']),
    s('013', 'approved', ['012']),
    s('014', 'blocked'),
    s('015', 'approved', ['014']),
    s('016', 'built'),
    s('017', 'approved', ['016']),
  ]);
  const ids = q.waves.map((w) => w.map((x) => x.id));
  assert.deepEqual(ids, [['002', '003', '004'], ['005', '006'], ['007']]);
  const why = Object.fromEntries(q.waiting.map((w) => [w.id, w.reason]));
  assert.equal(why['009'], 'depends on 008, which is draft');
  assert.equal(why['010'], 'depends on 009, which is waiting');
  assert.equal(why['011'], 'depends on 404, which does not exist');
  assert.match(why['012'], /loop/);
  assert.match(why['013'], /loop/);
  assert.equal(why['015'], 'depends on 014, which is blocked');
  assert.equal(why['017'], 'depends on 016, which is built but not merged into main yet; merge 016 first');
  assert.equal(q.counts.approved, 13);
  assert.equal(q.waves.flat().length + q.waiting.length, 13);
});

test('a spec never lands in a wave before the spec it depends on', () => {
  const s = (id, dependsOn = []) => ({ id, name: id, file: id, title: id, status: 'approved', dependsOn, oneWay: false });
  const q = specs.buildQueue([s('001'), s('002', ['001']), s('003', ['002']), s('004', ['001', '003']), s('005')]);
  const waveOf = new Map();
  q.waves.forEach((w, i) => w.forEach((x) => waveOf.set(x.id, i)));
  for (const [id, deps] of [['002', ['001']], ['003', ['002']], ['004', ['001', '003']]]) {
    for (const d of deps) assert.ok(waveOf.get(id) > waveOf.get(d), `${id} after ${d}`);
  }
  assert.equal(q.waiting.length, 0);
});

test('spec-queue.mjs prints the queue for people and as JSON, and only reads', () => {
  const dir = makeRepo({
    files: {
      'specs/001-a/spec.md': spec('Fix the menu bug', 'Approved by owner 2026-11-30'),
      'specs/002-b/spec.md': spec('Payments', 'Approved by owner 2026-11-30', { door: 'one-way' }),
      'specs/003-c/spec.md': spec('Later', 'Draft'),
    },
  });
  const before = fs.readdirSync(path.join(dir, 'specs'), { recursive: true }).sort();
  const r = cli.run([dir]);
  assert.equal(r.code, 0);
  assert.match(r.text, /Wave 1: 001\n/);
  assert.match(r.text, /Wave 2: 002 \(one-way door, alone/);
  assert.match(r.text, /003 {3}draft {4}Later/);
  const j = JSON.parse(cli.run([dir, '--json']).text);
  assert.deepEqual(j.waves.map((w) => w.map((x) => x.id)), [['001'], ['002']]);
  assert.equal(j.counts.draft, 1);
  assert.deepEqual(fs.readdirSync(path.join(dir, 'specs'), { recursive: true }).sort(), before);
  assert.match(cli.run([makeRepo({})]).text, /No specs found/);
  const proc = runScript('spec-queue.mjs', { args: [dir] });
  assert.equal(proc.status, 0);
  assert.match(proc.stdout, /^Spec queue in /);
});

test('Forge\'s own specs are all done, so its queue is empty', () => {
  const q = specs.buildQueue(specs.listSpecs(repoRoot));
  assert.deepEqual(q.waves, []);
  assert.deepEqual(q.waiting, []);
});

test('session start names the approved specs waiting for a build round, and says nothing when there are none', () => {
  const s = (files) => ({ pluginRoot: makePluginRoot(), dataDir: tmp('forge-data-'), project: makeRepo({ enrolled: true, files }) });
  const withQueue = s({ 'specs/007-x/spec.md': spec('X', 'Approved by owner 2026-11-30'), 'specs/008-y/spec.md': spec('Y', 'Draft') });
  const c = context(runScript('session-start.mjs', { ...withQueue, input: { source: 'startup' } }));
  assert.match(c, /Spec queue: 1 approved spec\(s\) wait for a build round \(007\)\. They are built together in one session with skill `forge:build`/);
  const none = context(runScript('session-start.mjs', { ...s({ 'specs/008-y/spec.md': spec('Y', 'Draft') }), input: { source: 'startup' } }));
  assert.doesNotMatch(none, /Spec queue/);
});

test('the router sends "build the approved specs" to a build round, and new work to a spec, not to building', () => {
  for (const p of ['bygg alle godkjente specer nå', 'build the queue', 'kjør en bygge-runde', 'build all approved specs']) assert.ok(classifyWork(p).includes('round'), p);
  for (const p of ['the round button is too small', 'bygg en ny side for menyen', 'specify the date format']) assert.ok(!classifyWork(p).includes('round'), p);
  const s = { pluginRoot: makePluginRoot(), dataDir: tmp('forge-data-'), project: makeRepo({ enrolled: true }) };
  const round = context(runScript('prompt-router.mjs', { ...s, input: { hook_event_name: 'UserPromptSubmit', session_id: 'r1', prompt: 'bygg alle godkjente specer' } }));
  assert.match(round, /Bygge-runde: skill `forge:build` tar alle godkjente specer i én økt/);
  const feature = context(runScript('prompt-router.mjs', { ...s, input: { hook_event_name: 'UserPromptSubmit', session_id: 'r2', prompt: 'legg til en ny funksjon for bestilling' } }));
  assert.match(feature, /skriv den som spec \(utkast\) med `forge:spec`, og bygg ikke i denne økten/);
});

test('the skills, rule 16 and the README describe rounds: spec never builds, build takes the whole queue', () => {
  const r = (rel) => fs.readFileSync(path.join(realPluginRoot, rel), 'utf8');
  assert.match(r('baseline/agent-rules.md'), /^16\. .*one session per step, not one session per spec.*writing a spec never starts building it.*skill `build` takes every approved spec/m);
  const specSkill = r('skills/spec/SKILL.md');
  assert.match(specSkill, /\*\*This skill never builds\.\*\*/);
  assert.match(specSkill, /Status: Draft\nDepends on: none/);
  assert.match(specSkill, /scripts\/spec-queue\.mjs/);
  assert.doesNotMatch(specSkill, /fresh session per ticket/);
  const build = r('skills/build/SKILL.md');
  for (const want of [/scripts\/spec-queue\.mjs/, /`sonnet`/, /`opus`/, /`fable` for the plan only/, /`haiku`, never for writing code/, /at most three/, /isolation: "worktree"/, /Status: Blocked/, /one pull request for the two-way specs of the round/, /its own pull request\*\*, built last/, /Do not ask for it again/]) {
    assert.match(build, want);
  }
  assert.doesNotMatch(build, /One task or ticket per session/);
  assert.match(fs.readFileSync(path.join(repoRoot, 'README.md'), 'utf8'), /\| `\/forge:build` in a new session \|/);
});

// ---------- tidy: specs already spread around a repo ----------

test('a status line with history in prose is flagged, and "Before that:" history and "not built" do not count', () => {
  assert.equal(specs.parseStatus('Godkjent av eieren 26.11.2026. Ikke bygd.'), 'approved');
  assert.deepEqual(specs.statusKinds('Godkjent av eieren 26.11.2026. Ikke bygd.'), ['approved']);
  assert.equal(specs.parseStatus('parkert 20.11.2026 (eierens beslutning: Norge først)'), 'blocked');
  assert.equal(specs.parseStatus('Done (merged PR #87). Before that: Approved by owner 2026-11-24. Built on branch ka-04.'), 'done');
  assert.deepEqual(specs.statusKinds('Ferdig (flettet PR #87). Før det: Godkjent av eieren 24.11.2026. Bygget på grenen ka-04.'), ['done']);
  assert.deepEqual(specs.statusKinds('Godkjent av eieren 24.11.2026. Bygget på grenen `ka-04`.'), ['built', 'approved']);
});

test('tidy: loose SPEC-*.md files are read, a messy one never enters a build round, and other documents are listed as candidates', () => {
  const dir = makeRepo({
    files: {
      'docs/SPEC-KA-04.md': '# KA-04: Kvittering\n**Status:** Godkjent av eieren 24.11.2026. Bygget på grenen `ka-04`.\n\n## Hva\n',
      'docs/SPEC-PB32.md': '# PB-32\nStatus: **godkjent av eieren 26.11.2026.** Ikke bygd.\n',
      'docs/SPEC-NEW.md': spec('New and clean', 'Approved by owner 2026-11-30'),
      'docs/SPEC-NO-STATUS.md': '# Arbeidsflaten\n\nNo status.\n',
      'docs/DESIGN-KASSE.md': '# Kasse\n**Status:** godkjent av eieren 24.11.2026.\n',
      'docs/KOM-I-GANG.md': '# Kom i gang\n',
      'docs/EKSPERT-KASSE.md': '# Ekspert\nStatus: venter på svar\n',
      'DESIGN.md': '# Design system\nStatus: approved\n',
      'SPEC-ROOT.md': spec('Root spec', 'Draft'),
    },
  });
  const list = specs.listSpecs(dir);
  const byId = Object.fromEntries(list.map((s) => [s.id, s]));
  assert.deepEqual(Object.keys(byId).sort(), ['KA-04', 'NEW', 'PB32', 'ROOT']);
  assert.match(byId['KA-04'].tidy.join(' '), /mixes built and approved/);
  assert.match(byId.PB32.tidy.join(' '), /no "Depends on:" line/);
  assert.deepEqual(byId.NEW.tidy, []);
  const q = specs.buildQueue(list);
  assert.deepEqual(q.waves.map((w) => w.map((x) => x.id)), [['NEW']]);
  const why = Object.fromEntries(q.waiting.map((w) => [w.id, w.reason]));
  assert.equal(why['KA-04'], 'needs tidying first (skill spec, "tidy")');
  assert.equal(why.PB32, 'needs tidying first (skill spec, "tidy")');
  const cands = specs.findCandidates(dir, list).map((c) => c.file);
  assert.deepEqual(cands, ['docs/DESIGN-KASSE.md', 'docs/EKSPERT-KASSE.md', 'docs/SPEC-NO-STATUS.md']);
  const text = cli.run([dir]).text;
  assert.match(text, /Needs tidying \(2\)/);
  assert.match(text, /Outside the queue, maybe specs \(3\)/);
  assert.match(text, /Not in this round: KA-04, needs tidying first/);
  const after = makeRepo({ files: { 'docs/SPEC-KA-04.md': '# KA-04\nStatus: Done (merged PR #87). Before that: Godkjent av eieren 24.11.2026. Bygget på grenen `ka-04`.\n' } });
  assert.deepEqual(specs.listSpecs(after)[0].tidy, []);
  assert.equal(specs.listSpecs(after)[0].status, 'done');
});

test('session start asks once to tidy messy specs, and the router sends "rydd specene" to the tidy step', () => {
  const setupWith = (files) => ({ pluginRoot: makePluginRoot(), dataDir: tmp('forge-data-'), project: makeRepo({ enrolled: true, files }) });
  const s = setupWith({ 'docs/SPEC-KA-04.md': '# KA-04\nStatus: Godkjent 24.11. Bygget på grenen ka-04.\n' });
  const c = context(runScript('session-start.mjs', { ...s, input: { source: 'startup' } }));
  assert.match(c, /Spec tidy: 1 spec\(s\) have a status the queue cannot trust yet \(KA-04\)\. They are left out of every build round until tidied/);
  assert.doesNotMatch(c, /Spec queue:/);
  assert.doesNotMatch(context(runScript('session-start.mjs', { ...s, input: { source: 'resume' } })), /Spec tidy/);
  for (const p of ['kan du rydde opp i specene', 'tidy the specs please']) assert.ok(classifyWork(p).includes('round'), p);
  const r = context(runScript('prompt-router.mjs', { ...setupWith({}), input: { hook_event_name: 'UserPromptSubmit', session_id: 't1', prompt: 'rydd specene i dette repoet' } }));
  assert.match(r, /skill `forge:spec` med «tidy» \(bevis for status, én tabell, ett ja, ingenting slettes\)/);
});

test('the spec skill describes tidy: evidence, one table, one yes, nothing moved or deleted', () => {
  const t = fs.readFileSync(path.join(realPluginRoot, 'skills/spec/SKILL.md'), 'utf8');
  for (const want of [/## 5\. Tidy the specs already in a repo/, /real\*\* status from evidence/, /\*\*one table\*\*/, /Nothing changes before their yes/, /\*\*Never delete a file, a branch or text\.\*\*/, /Leave the file where it is/, /`Before that:` \(`Før det:`\)/]) assert.match(t, want);
});

test('a dependent spec is built on top of its dependency, never on code that is not on main, and merge follows the same order', () => {
  const r = (rel) => fs.readFileSync(path.join(realPluginRoot, rel), 'utf8');
  assert.match(r('skills/build/SKILL.md'), /`Built` but not merged into `main` also waits/);
  assert.match(r('skills/build/SKILL.md'), /so B is built on top of A and they cannot conflict/);
  assert.match(r('skills/build/SKILL.md'), /merge `origin\/main` into the round branch \(never rebase, never force-push\)/);
  assert.match(r('skills/merge/SKILL.md'), /never merge a pull request whose spec depends on a spec that is not `Done` on `main` yet/);
});

test('review findings: words beyond the five statuses, quoted owner words, loose dependency numbers, duplicates', () => {
  const sp = (status, deps = 'none') => `# T\nStatus: ${status}\nDepends on: ${deps}\nDoor: two-way\n\n## Why\n`;
  const dir = makeRepo({
    files: {
      'specs/001-a/spec.md': sp('Approved — implemented in PR #12, shipped'),
      'specs/002-b/spec.md': sp('Godkjent. Pågår (Codex 29.11)'),
      'specs/003-c/spec.md': sp('Rejected by owner (was approved earlier)'),
      'specs/004-d/spec.md': sp('Approved by owner 2026-12-01 («ja, ferdig snakka, bygg det»)'),
      'specs/005-e/spec.md': sp('Built (round build/2026-11-30). Before that: Approved by owner 2026-11-29'),
      'specs/006-f/spec.md': sp('Del A og del B godkjent av eieren 26.11.2026'),
      'specs/007-g/spec.md': sp('Approved by owner 2026-12-01', 'spec 4'),
      'specs/008-h/spec.md': sp('Approved by owner 2026-12-01', 'spec 4 (approved 2026-11-01)'),
      'specs/009-i/spec.md': sp('Approved (built 30.11 on branch x, merged)'),
      'specs/010-j/spec.md': sp('Approved by owner 2026-12-01 «ja» — se PR #4 (ferdig)'),
      'specs/011-k/spec.md': sp('Approved by owner 2026-12-01. Live in production since PR #9.'),
      'specs/013-m/spec.md': sp('Approved by owner 2026-12-01', 'after 004'),
      'specs/014-n/spec.md': sp('Godkjent av eieren 30. november 2026', '#4 + 007/009'),
      'specs/012-l/spec.md': sp('Approved by owner 2026-12-01'),
      'docs/specs/012-dup.md': sp('Done'),
      'specs/020-x/spec.md': '# X\nStatus: Approved by owner 2026-12-01\nDepends on: none\n\nSome text.\n\n\n\n\n\n\n\n\nDoor: one-way\n',
    },
  });
  const byFile = Object.fromEntries(specs.listSpecs(dir).map((x) => [x.file, x]));
  assert.ok(byFile['specs/001-a/spec.md'].tidy.length, 'approved + implemented/shipped is flagged');
  assert.ok(byFile['specs/002-b/spec.md'].tidy.length, 'approved + in progress is flagged');
  assert.equal(byFile['specs/003-c/spec.md'].status, 'blocked');
  assert.deepEqual(byFile['specs/004-d/spec.md'].tidy, [], 'quoted owner words do not count');
  assert.equal(byFile['specs/004-d/spec.md'].status, 'approved');
  assert.deepEqual(byFile['specs/005-e/spec.md'].tidy, []);
  assert.match(byFile['specs/006-f/spec.md'].tidy.join(' '), /does not start with its status word/);
  assert.deepEqual(byFile['specs/007-g/spec.md'].dependsOn, ['4']);
  assert.match(byFile['specs/008-h/spec.md'].tidy.join(' '), /cannot be read safely/);
  for (const f of ['009-i', '010-j', '011-k']) assert.match(byFile[`specs/${f}/spec.md`].tidy.join(' '), /mixes|more than the status/, f);
  assert.match(byFile['specs/013-m/spec.md'].tidy.join(' '), /cannot be read safely/);
  assert.deepEqual(byFile['specs/014-n/spec.md'].dependsOn, ['4', '007', '009']);
  assert.deepEqual(byFile['specs/014-n/spec.md'].tidy, []);
  assert.match(byFile['specs/012-l/spec.md'].tidy.join(' '), /same number 012/);
  assert.match(byFile['docs/specs/012-dup.md'].tidy.join(' '), /same number 012/);
  assert.equal(byFile['specs/020-x/spec.md'].oneWay, false, 'a Door line far down in a file without ## is not the header');
  assert.match(byFile['specs/020-x/spec.md'].tidy.join(' '), /no "Door:" line/);
  const q = specs.buildQueue(Object.values(byFile));
  const inRound = q.waves.flat().map((x) => x.id).sort();
  assert.deepEqual(inRound, ['004', '007'], 'only clean approved specs are built, and 007 finds 004 through "spec 4"');
  assert.match(q.waiting.find((w) => w.id === '014').reason, /depends on 009/);
  assert.ok(q.waves.findIndex((w) => w.some((x) => x.id === '007')) > q.waves.findIndex((w) => w.some((x) => x.id === '004')));
});
