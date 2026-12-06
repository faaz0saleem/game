/**
 * Mobile playtest of the production build with voices.
 *   npm run build && npm run preview   (in another shell)
 *   npm run playtest                   (BASE=http://localhost:4173/ by default)
 * Writes screenshots and report.json to playtest-output/.
 */
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const require = createRequire(import.meta.url);
let playwright;
try { playwright = require('playwright'); } catch { playwright = require('/opt/node-tools/node_modules/playwright'); }
const { chromium } = playwright;

const BASE = process.env.BASE || 'http://localhost:4173/';
const OUT = new URL('../playtest-output/', import.meta.url).pathname;
mkdirSync(OUT, { recursive: true });
const MANIFEST = JSON.parse(readFileSync(new URL('../voice-addon/voice-lines.json', import.meta.url), 'utf8'));
const sub = (id) => MANIFEST.lines[id].subtitle;

const results = [];
const check = (name, ok, detail = '') => { results.push({ name, ok: !!ok, detail }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`); };

const browser = await chromium.launch();

async function open({ width = 390, height = 844, dsf = 1, settings = null, offlineReady = false, block = null } = {}) {
  // A blocked clip must not be rescued by the offline cache, so that test runs without a service worker.
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: dsf, hasTouch: true, isMobile: true, serviceWorkers: block ? 'block' : 'allow' });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('dialog', (d) => d.accept());
  if (block) await page.route(block, (r) => r.abort());
  if (settings) await ctx.addInitScript((s) => { if (!localStorage.getItem('tdsy:settings')) localStorage.setItem('tdsy:settings', s); }, JSON.stringify(settings));
  await page.goto(BASE);
  if (offlineReady) {
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.reload();
    await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 15000 });
  }
  await page.waitForSelector('.title-card');
  return { ctx, page, errors };
}

const T = {
  begin: async (p) => { await p.click('[data-act="new-main"]'); await p.waitForSelector('[data-act="skip"]'); },
  skipPrologue: async (p) => { await p.click('[data-act="skip"]'); await p.waitForSelector('button.choice'); },
  choose: async (p, id) => { await p.tap(`.panel button.choice[data-option="${id}"]`); await p.waitForSelector('[data-act="continue"]'); },
  cont: async (p) => { await p.click('[data-act="continue"]'); await p.waitForTimeout(250); },
  status: (p) => p.evaluate(() => window.__tdsy.voice.status),
  log: (p) => p.evaluate(() => window.__tdsy.voice.log.slice()),
  state: (p) => p.evaluate(() => JSON.stringify(window.__tdsy.state)),
  waitStatus: (p, st, timeout = 9000) => p.waitForFunction((s) => window.__tdsy.voice.status === s, st, { timeout }).then(() => true, () => false),
  route: async (p, ids) => { for (const id of ids) { await T.choose(p, id); await T.cont(p); } },
};

// 1–3. The three first moves, each from a fresh save, each speaking its own line.
const FIRST = { work: 'd0001-paid-chores', dad: 'd0001-tell-dad', mom: 'd0001-tell-mom' };
for (const [opt, id] of Object.entries(FIRST)) {
  const { ctx, page, errors } = await open({ dsf: 2 });
  await T.begin(page); await T.skipPrologue(page);
  if (opt === 'work') await page.screenshot({ path: `${OUT}v00-first-choices.png` });
  const before = JSON.parse(await T.state(page));
  await T.choose(page, opt);
  const playing = await T.waitStatus(page, 'playing');
  const subtitle = await page.textContent('.voice-bar .vb-sub');
  const who = await page.textContent('.voice-bar .vb-who');
  const mouth = await page.locator('.stage-svg:not(.fade-out) .actor.speaking[data-who="miles"]').count();
  const svgs = await page.locator('.stage-svg').count();
  await page.screenshot({ path: `${OUT}v01-first-${opt}.png` });
  const ended = await T.waitStatus(page, 'ended', 12000);
  const after = JSON.parse(await T.state(page));
  check(`first move “${opt}” plays ${id}`, playing && ended && subtitle === sub(id) && who === 'Miles',
    `subtitle “${subtitle}”, played=${playing}, ended=${ended}`);
  check(`first move “${opt}” animates Miles’s mouth while playing`, mouth === 1, `${mouth} speaking actor(s), ${svgs} stage svg(s) in DOM`);
  check(`first move “${opt}” logs exactly one line`, JSON.stringify(await T.log(page)) === JSON.stringify([id]), JSON.stringify(await T.log(page)));
  check(`first move “${opt}” commits once`, after.commits === before.commits + 1);

  if (opt === 'dad') {
    // Replay never re-commits or changes trust.
    const snap = await T.state(page);
    await page.click('[data-act="voice-play"]');
    await T.waitStatus(page, 'playing');
    await page.click('.voice-bar [data-v="replay"]');
    await T.waitStatus(page, 'playing');
    await T.waitStatus(page, 'ended', 12000);
    check('replay (panel ▶ and bar ↻) leaves the save untouched', (await T.state(page)) === snap, `log ${JSON.stringify(await T.log(page))}`);
    // Skip during the first line of a two-line exchange: the reply stays silent.
    await T.cont(page);
    await T.choose(page, 'musk');
    await T.waitStatus(page, 'playing');
    await page.click('.voice-bar [data-v="skip"]');
    await page.waitForTimeout(7000);
    const lg = await T.log(page);
    check('skip during Musk line keeps Dad’s reply silent', !lg.includes('reply-dad-musk') && (await page.isHidden('.voice-bar')), JSON.stringify(lg.slice(-2)));
    // Unskipped: the reply follows the selected line.
    await page.click('[data-act="voice-play"]');
    await T.waitStatus(page, 'playing');
    await page.waitForFunction(() => window.__tdsy.voice.log.includes('reply-dad-musk'), null, { timeout: 12000 }).catch(() => {});
    const lg2 = await T.log(page);
    check('without skipping, Dad’s Musk reply follows', lg2.slice(-2).join() === 'd0002-musk,reply-dad-musk', JSON.stringify(lg2.slice(-2)));
    // Continue works instantly during speech and silences the next screen.
    await page.click('[data-act="voice-play"]');
    await T.waitStatus(page, 'playing');
    await page.click('[data-act="continue"]');
    await page.waitForTimeout(5000);
    check('Continue during speech stops it at once; next screen stays silent',
      (await T.status(page)) === 'stopped' && !(await T.log(page)).slice(lg2.length).includes('reply-dad-musk') && (await page.isVisible('button.choice')));
  }
  check(`no page errors (${opt})`, errors.length === 0, errors.join('; '));
  await ctx.close();
}

// 4. Quiet action stays silent (star map print).
{
  const { ctx, page } = await open();
  await T.begin(page); await T.skipPrologue(page);
  await T.route(page, ['work', 'lights', 'finish']);
  const n = (await T.log(page)).length;
  await T.choose(page, 'map');
  await page.waitForTimeout(1500);
  const extra = (await T.log(page)).slice(n);
  check('quiet star-map action is silent', extra.length === 0 && (await page.isHidden('.voice-bar')) && !(await page.locator('[data-act="voice-play"]').count()), JSON.stringify(extra));
  await ctx.close();
}

// 5. Bank gate: only the actual parent's matching reply plays.
const BANK = {
  'mom-yes': [['work', 'lights', 'finish', 'bakery', 'walk', 'help'], 'mom', 'reply-mom-approved'],
  'mom-refused': [['work', 'lights', 'blank', 'bakery', 'walk', 'help'], 'mom', 'reply-mom-declined'],
  'dad-yes': [['work', 'lights', 'finish', 'bakery', 'walk', 'help'], 'dad', 'reply-dad-approved'],
  'dad-refused': [['work', 'lights', 'finish', 'bakery', 'walk', 'wait'], 'dad', 'reply-dad-declined'],
};
for (const [name, [route, who, reply]] of Object.entries(BANK)) {
  const { ctx, page } = await open({ dsf: name === 'mom-yes' ? 2 : 1 });
  await T.begin(page); await T.skipPrologue(page);
  await T.route(page, route);
  const n = (await T.log(page)).length;
  await T.choose(page, who);
  await page.waitForFunction((r) => window.__tdsy.voice.log.includes(r) || window.__tdsy.voice.status === 'ended', reply, { timeout: 15000 }).catch(() => {});
  if (name === 'mom-yes') { await T.waitStatus(page, 'playing'); await page.screenshot({ path: `${OUT}v02-bank-mom-approved.png` }); }
  await T.waitStatus(page, 'ended', 12000);
  const lg = (await T.log(page)).slice(n);
  const st = JSON.parse(await T.state(page));
  check(`bank ${name}: plays link line then ${reply} only`, lg.join() === `d0007-link-${who},${reply}`, JSON.stringify(lg));
  check(`bank ${name}: household balance matches`, st.money.bankCents === (name.endsWith('yes') ? 100 : 0), `bank ${st.money.bankCents}¢`);

  if (name === 'mom-yes') {
    // Reload on the purchase receipt: one purchase, silent restore, explicit Replay.
    await T.cont(page);
    await T.choose(page, 'buy');
    await T.waitStatus(page, 'ended', 12000);
    const snap = await T.state(page);
    await page.reload();
    await page.waitForSelector('.title-card');
    await page.click('[data-act="resume-main"]');
    await page.waitForSelector('[data-act="continue"]');
    await page.waitForTimeout(1500);
    const restored = await T.state(page);
    const silent = (await T.log(page)).length === 0 && (await page.isHidden('.voice-bar'));
    const s = JSON.parse(restored);
    check('reload on purchase receipt restores silently with a Replay button', silent && (await page.isVisible('[data-act="voice-play"]')));
    check('reload keeps exactly one purchase of 398,406,374 sats', restored === snap && s.money.sats === 398406374 && s.ledger.filter((t) => t.kind === 'buy').length === 1);
    await page.click('[data-act="voice-play"]');
    await T.waitStatus(page, 'ended', 12000);
    await page.evaluate(() => window.__tdsy.choose('buy'));
    const s2 = JSON.parse(await T.state(page));
    check('replaying the purchase line never buys again', (await T.log(page)).join() === 'd0008-buy' && s2.ledger.filter((t) => t.kind === 'buy').length === 1 && s2.commits === s.commits);
  }
  await ctx.close();
}

// 6. Mute and unmute.
{
  const { ctx, page } = await open();
  await page.click('[data-act="voices"]');
  await T.begin(page); await T.skipPrologue(page);
  await T.choose(page, 'work');
  await page.waitForTimeout(1500);
  check('muted: tapping a spoken choice stays silent', (await T.log(page)).length === 0 && (await page.textContent('[data-act="voice-mute"]')).includes('off'));
  await page.click('[data-act="voice-mute"]');
  await page.click('[data-act="voice-play"]');
  check('unmuted: Replay plays the line', await T.waitStatus(page, 'playing'));
  await page.click('.voice-bar [data-v="mute"]');
  check('bar mute stops speech at once and persists', (await T.status(page)) === 'stopped' && (await page.evaluate(() => JSON.parse(localStorage.getItem('tdsy:settings')).voices)) === false);
  await ctx.close();
}

// 7. Missing clip keeps the subtitle and the story usable.
{
  const { ctx, page } = await open({ block: '**/d0001-tell-mom-*.mp3' });
  await T.begin(page); await T.skipPrologue(page);
  await T.choose(page, 'mom');
  const missing = await T.waitStatus(page, 'missing');
  check('missing clip: subtitle stays with a note', missing && (await page.textContent('.voice-bar .vb-sub')) === sub('d0001-tell-mom') && (await page.textContent('.voice-bar .vb-note')).includes('unavailable'));
  await T.cont(page);
  check('missing clip: Continue still advances', await page.isVisible('button.choice'));
  await ctx.close();
}

// 8. Backgrounding the app stops speech and the queued reply.
{
  const { ctx, page } = await open();
  await T.begin(page); await T.skipPrologue(page);
  await T.choose(page, 'dad'); await T.cont(page);
  await T.choose(page, 'musk');
  await T.waitStatus(page, 'playing');
  await page.evaluate(() => { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
  await page.waitForTimeout(6500);
  check('backgrounding stops speech and cancels the reply', (await T.status(page)) === 'stopped' && !(await T.log(page)).includes('reply-dad-musk'));
  await ctx.close();
}

// 9. Offline resume after a first load: audio comes from the offline cache.
{
  const { ctx, page } = await open({ offlineReady: true });
  await T.begin(page); await T.skipPrologue(page);
  await ctx.setOffline(true);
  await page.reload();
  await page.waitForSelector('.title-card');
  await page.click('[data-act="resume-main"]');
  await page.waitForSelector('button.choice');
  await T.choose(page, 'dad');
  check('offline resume: game loads and the clip plays from cache', await T.waitStatus(page, 'playing'));
  await ctx.close();
}

// 10. Prologue cues: Next plays the beat's line; knocks stay silent.
{
  const { ctx, page } = await open({ dsf: 2 });
  await T.begin(page);
  await page.click('[data-act="next"]');
  check('prologue: Dad’s 2026 voicemail plays on its beat', await T.waitStatus(page, 'playing'));
  await page.screenshot({ path: `${OUT}v03-prologue-voicemail.png` });
  for (let i = 0; i < 5; i++) { await page.click('[data-act="next"]'); await page.waitForTimeout(150); }
  const lg = await T.log(page);
  check('prologue: knock and mirror beats are silent', lg.join() === 'intro-dad-voicemail', JSON.stringify(lg));
  await page.click('[data-act="next"]');
  check('prologue: “what year is it?” follows the mirror beat', await T.waitStatus(page, 'playing') && (await T.log(page)).includes('intro-miles-year'));
  await ctx.close();
}

// 11. Small screen + largest text: captions fit, controls reachable.
for (const [w, h] of [[320, 568], [360, 800]]) {
  const { ctx, page } = await open({ width: w, height: h, dsf: 2, settings: { textScale: 1.5, motion: 'system', sound: true, voices: true, meters: true } });
  await T.begin(page); await T.skipPrologue(page);
  const choiceH = await page.$$eval('button.choice', (bs) => Math.min(...bs.map((b) => b.getBoundingClientRect().height)));
  await T.choose(page, 'dad');
  await T.waitStatus(page, 'playing');
  const fit = await page.evaluate(() => {
    const bar = document.querySelector('.voice-bar').getBoundingClientRect();
    const panel = document.querySelector('.panel').getBoundingClientRect();
    const stage = document.querySelector('.stage-wrap').getBoundingClientRect();
    const btns = [...document.querySelectorAll('.voice-bar button')].map((b) => b.getBoundingClientRect());
    return {
      inPanel: bar.left >= panel.left - 1 && bar.right <= panel.right + 1 && bar.top >= panel.top - 1 && bar.bottom <= panel.bottom,
      clearOfArt: bar.top >= stage.bottom - 24, // overlaps at most the panel's rounded lip
      minBtn: Math.min(...btns.map((b) => Math.min(b.width, b.height))),
    };
  });
  await page.screenshot({ path: `${OUT}v04-large-text-${w}x${h}.png` });
  await page.locator('[data-act="continue"]').scrollIntoViewIfNeeded();
  check(`${w}×${h} largest text: subtitle bar fits the panel without covering the art; buttons and choices ≥44px`, fit.inPanel && fit.clearOfArt && fit.minBtn >= 44 && choiceH >= 44, JSON.stringify({ ...fit, choiceH: Math.round(choiceH) }));
  check(`${w}×${h} largest text: Continue reachable`, await page.isVisible('[data-act="continue"]'));
  await ctx.close();
}

await browser.close();
writeFileSync(`${OUT}report.json`, JSON.stringify({ base: BASE, browser: `Chromium ${browser.version?.() ?? ''}`, results }, null, 2));
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
process.exit(failed.length ? 1 : 0);
