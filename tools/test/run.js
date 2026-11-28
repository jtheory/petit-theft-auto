// Autoplay tests: each one plays part of the game in headless Chromium and checks where it ends up.
//   node tools/test/run.js            run everything (about 12 minutes; tests run 3 at a time)
//   node tools/test/run.js m5 chase   run tests whose name starts with any of these
// Needs Playwright (npm i -g playwright, then npx playwright install chromium). Serves app/ itself on a free port.
// Screenshots of failures land in tools/test/out/.

const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');

const APP = path.join(__dirname, '../../app'), OUT = path.join(__dirname, 'out');
const M2_FLAGS = { roofFixed: true, porchPainted: true, grouted: true, ma: 'honest' };

// name → what to run. Mission tests: picks = which choice to tap each time one comes up (0 = first).
const TESTS = {
  m1:        { n: 1, picks: [1, 0, 0] },
  'm1-lucita-ma':   { n: 1, file: 'beat1-lucita', picks: [0], expect: { money: 2, 'flags.roofFixed': true, 'flags.porchPainted': true, 'flags.ma': 'lucita' } },
  'm1-lucita-jase': { n: 1, file: 'beat1-lucita', picks: [1], expect: { money: 1, 'flags.roofFixed': true, 'flags.porchPainted': false } },
  'm1-lucita-none': { n: 1, file: 'beat1-lucita', picks: [2], expect: { money: 0, 'flags.roofFixed': false, 'flags.porchPainted': true } },
  m2:        { n: 2, picks: [0], flags: M2_FLAGS },
  'm2-lucita': { n: 2, lead: 'lucita', picks: [], flags: { ...M2_FLAGS, ma: 'lucita' }, expect: { hearts: 3, 'flags.openedDoor': true } },
  'm2-lucita-idle': { n: 2, lead: 'lucita', picks: [], noSwipe: true, flags: M2_FLAGS, expect: { 'flags.drive.jasePicked': true, 'flags.drive.station': 'seniors' } },
  'm2-after-lucita': { n: 2, picks: [0], flags: { start: 'lucita', call: 'jase', ma: 'lucita', roofFixed: true, grouted: true, porchPainted: false } },
  m3:        { n: 3, picks: [2, 0, 0] },
  m4:        { n: 4, picks: [0], flags: { roofFixed: true } },
  'm3-lucita': { n: 3, lead: 'lucita', picks: [1, 1], expect: { 'flags.approach': 'quiet', 'flags.jerky': 'original' } },
  'm4-lucita': { n: 4, lead: 'lucita', picks: [0], flags: { roofFixed: true }, expect: { 'flags.date.lead': 'lucita', 'flags.date.asked': 'kayak' } },
  'm4-lucita-brunch': { n: 4, lead: 'lucita', picks: [1], expect: { 'flags.date.asked': 'brunch' } },
  'm4-lucita-skip': { n: 4, lead: 'lucita', picks: [2], expect: { 'flags.skippedDate': 'lucita' } },
  'm5-yes':  { n: 5, picks: [0, 0] },
  'm5-ignore': { n: 5, picks: [2, 0] },
  'm5-lucita': { n: 5, lead: 'lucita', picks: [], expect: { 'flags.ring': 'got', 'flags.lookout.route': true, money: 2352 } },
  'm5-lucita-idle': { n: 5, lead: 'lucita', picks: [], ignore: ['scout'], expect: { 'flags.ring': 'unseen', 'flags.lookout.route': false } },
  m6:        { n: 6, picks: [] },
  'm6-lucita': { n: 6, lead: 'lucita', picks: [] },
  'm6-miss':  { n: 6, picks: [], missChannel: 1, expect: { 'flags.channelBusts': 1, 'flags.hardLeft': false } },
  'm7-L-talk': { n: 7, lead: 'lucita', picks: [0, 0, 0, 1, 2], expect: { 'flags.trusted': 'lucita', 'flags.take': 1050000, hearts: 3 } },
  'm7-L-talkfail': { n: 7, lead: 'lucita', picks: [0, 0, 1, 0, 0], expect: { 'flags.trusted': 'talkFailed', 'flags.take': 700000, hearts: 2 } },
  'm7-L-pay': { n: 7, lead: 'lucita', picks: [1, 1], expect: { 'flags.trusted': 'pay', 'flags.take': 700000 } },
  'm7-lucita': { n: 7, picks: [0, 0], expect: { 'flags.trusted': 'lucita', 'flags.take': 1050000 } },
  'm7-pay':  { n: 7, picks: [1, 1, 1, 1, 1, 1], expect: { 'flags.trusted': 'pay', 'flags.take': 700000 } },
  'm7-jump': { n: 7, picks: [2, 2, 2, 2, 2, 2], expect: { 'flags.take': 700000 } },  // the autoplayer is too slow to win the struggle
  m8:        { n: 8, picks: [], flags: { ring: 'got', trusted: 'lucita', take: 1050000 }, money: 1050000 },
  'm8-lucita': { n: 8, picks: [], hearts: 1, flags: { start: 'lucita', lucitaLed: true, ring: 'got' }, expect: { 'flags.ending': 'Walking Away' } },
  'm8-lucita-together': { n: 8, picks: [], hearts: 3, flags: { start: 'lucita' }, expect: { 'flags.ending': 'Still Here' } },
  chase:     { scenario: 'chase' },
  continue:  { page: 'continue' },
  switch:    { page: 'switch' },
};

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
function serve() {
  const server = http.createServer((req, res) => {
    const u = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    const file = u.startsWith('/__test/') ? path.join(__dirname, u.slice(8)) : path.join(APP, u === '/' ? 'index.html' : u);
    fs.readFile(file, (err, data) => {
      if (err) { res.writeHead(404); return res.end(); }
      res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] ?? 'application/octet-stream' });
      res.end(data);
    });
  });
  return new Promise(r => server.listen(0, '127.0.0.1', () => r(server)));
}

// The title screen offers Continue / New game for a save past Mission 1.
async function continueTest(browser, base) {
  const out = [];
  for (const pick of ['continue', 'new']) {
    const p = await browser.newPage({ viewport: { width: 360, height: 640 } });
    await p.goto(base + '/sfx.html');
    await p.evaluate(() => localStorage.setItem('pta-save-v1', JSON.stringify({ mission: 3, hearts: 1, money: 196, flags: { porchPainted: true } })));
    await p.goto(base + '/index.html?desktop');
    const tap = async ms => { await p.waitForTimeout(ms); await p.mouse.click(180, 320); };
    await tap(800); await tap(1400); await tap(5000);   // desktop gate, warning, shaders → title
    await p.waitForSelector('[data-choice="continue"]', { timeout: 8000 });
    await p.click(`[data-choice="${pick}"]`);
    await p.waitForTimeout(2500);
    if (pick === 'new') { await p.waitForSelector('.pickhint.show', { timeout: 10000 }); await p.click('[data-choice="jase"]'); await p.waitForTimeout(600); }
    out.push([pick, await p.evaluate(() => game.state.mission)]);
    await p.close();
  }
  const [[, cont], [, fresh]] = out;
  // A save from the ending: no Continue, straight to "Play as", and a fresh game as whoever you pick
  const p = await browser.newPage({ viewport: { width: 360, height: 640 } });
  await p.goto(base + '/sfx.html');
  await p.evaluate(() => localStorage.setItem('pta-save-v1', JSON.stringify({ mission: 8, hearts: 3, money: 1050000, flags: { take: 1050000 } })));
  await p.goto(base + '/index.html?desktop');
  const tap = async ms => { await p.waitForTimeout(ms); await p.mouse.click(180, 320); };
  await tap(800); await tap(1400); await tap(5000);
  await p.waitForSelector('.pickhint.show', { timeout: 10000 });
  const offeredContinue = !!(await p.$('[data-choice="continue"]'));
  await p.click('[data-choice="lucita"]');
  await p.waitForTimeout(3000);
  const after = await p.evaluate(() => ({ mission: game.state.mission, lead: game.state.lead, money: game.state.money }));
  await p.close();
  const ok = cont === 3 && fresh === 1 && !offeredContinue && after.mission === 1 && after.lead === 'lucita';
  return { ok, summary: `continue → mission ${cont}, new game → mission ${fresh}; after the ending: continue offered=${offeredContinue}, then mission ${after.mission} as ${after.lead}` };
}

// A new game starts as Jase; the Mission 1 title card's "Switch to Lucita" restarts it as hers.
async function switchTest(browser, base) {
  const p = await browser.newPage({ viewport: { width: 360, height: 640 } });
  const errors = [];
  p.on('pageerror', e => errors.push(e.message));
  await p.goto(base + '/sfx.html');
  await p.evaluate(() => localStorage.removeItem('pta-save-v1'));
  await p.goto(base + '/index.html?desktop&skip');
  await p.waitForSelector('.mission.show .sw', { timeout: 15000 });
  const label = await p.textContent('.mission .sw');
  await p.click('.mission .sw');
  await p.waitForTimeout(6000);   // her cold open
  const st = await p.evaluate(() => ({ lead: game.state.lead, card: document.querySelector('.mission.show .title')?.textContent ?? null, cold: document.querySelector('.cold')?.textContent ?? '' }));
  await p.waitForSelector('.mission.show .sw', { timeout: 15000 });
  const label2 = await p.textContent('.mission .sw');
  await p.close();
  const ok = label === 'Switch to Lucita' && st.lead === 'lucita' && label2 === 'Switch to Jase' && !errors.length;
  return { ok, summary: `card said "${label}", then lead=${st.lead}, her card says "${label2}"${errors.length ? ' · ' + errors.join(' | ') : ''}` };
}

async function runOne(browser, base, name, t) {
  if (t.page === 'continue') return continueTest(browser, base);
  if (t.page === 'switch') return switchTest(browser, base);
  const p = await browser.newPage({ viewport: { width: 360, height: 640 } });
  const errors = [];
  p.on('pageerror', e => errors.push(e.message));
  const [scenario, o] = t.scenario ? [t.scenario, {}] : ['mission', t];
  await p.goto(`${base}/__test/page.html?s=${scenario}&o=${encodeURIComponent(JSON.stringify(o))}`);
  let r;
  try { r = await (await p.waitForFunction(() => window.result, null, { timeout: 300000, polling: 500 })).jsonValue(); }
  catch (e) { r = { ok: false, summary: String(e.message).split('\n')[0] }; }
  if (errors.length) r = { ok: false, summary: `${r.summary} · page errors: ${errors.join(' | ')}` };
  if (!r.ok) { fs.mkdirSync(OUT, { recursive: true }); await p.screenshot({ path: path.join(OUT, name + '.png') }).catch(() => {}); }
  await p.close();
  return r;
}

(async () => {
  const want = process.argv.slice(2);
  const names = Object.keys(TESTS).filter(n => !want.length || want.some(w => n.startsWith(w)));
  const server = await serve(), base = `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const queue = [...names], results = {};
  const t0 = Date.now();
  await Promise.all([0, 1, 2].map(async () => {
    while (queue.length) {
      const name = queue.shift();
      const r = await runOne(browser, base, name, TESTS[name]);
      results[name] = r;
      console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${name.padEnd(10)} ${r.summary}`);
    }
  }));
  await browser.close(); server.close();
  const failed = names.filter(n => !results[n].ok);
  console.log(`\n${names.length - failed.length}/${names.length} passed in ${Math.round((Date.now() - t0) / 1000)}s${failed.length ? ' · failed: ' + failed.join(', ') : ''}`);
  process.exit(failed.length ? 1 : 0);
})();
