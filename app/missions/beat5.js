// Mission 5: Cash for Gold. A pawn-shop safe; Lucita is lookout, and she spots something in the window.
// See docs/storyboard.md, Beat 5.
//
//   drill   HOLD to drill. The drill heats up while held; let go to cool it. Overheat and it jams.
//   patrol  a real timer. If the patrol arrives before the safe opens: BUSTED, retry the drill.
//   text    arrives halfway: her sister Marisol's stolen quinceañera ring is in the front window. Can you grab it?
//           You can't drill while you're on your phone, and the timer keeps running.
//   ring    only if the safe opens with RING_SECS or more left on the patrol clock. Then it's your call.
//           Got it: +1 heart. Promised and didn't: -1. Said "no time" and didn't: no change. Ignored her: -1.
// As Lucita (state.lead): you're the lookout, out front in the car. Jase drills on his own clock.
//   radio   SWIPE to change station; it's 2 AM and you have time to kill
//   scout   the Look around button. 1st: the alley, a back way out (a clean getaway; otherwise you pass the
//           patrol on the main road, 1 siren). 2nd: the corner, nothing new... distant sirens. 3rd: wait, what's
//           in the window? Marisol's ring. She texts him. If he's still inside he takes it on his way out (it
//           quietly vanishes from the window just before he comes out; +1 heart); he needs RING_SECS for it, so
//           he stays in a little longer. Already out: too late. After that, nothing new.

import { sfx } from '../audio/sfx.js';
import { playLoop } from '../audio/music.js';
import { makeChatter } from '../game/say.js';

const PATROL_SECS = 45;
const DRILL_SECS = 20;
const RING_SECS = 8;   // time you need left on the patrol clock to get the ring out of the window case

export default async function cashForGold(game, radio) {
  const { ui, say, input, state } = game;
  const f = state.flags;

  // ---------------- Drop-off ----------------
  game.setScene(a => {
    a.alley();
    a.convertible(84, 262);
    a.sprite(a.LUCITA_CASUAL.slice(0, 9), 140, 224);
    a.sprite(a.JASE, 54, 228);
  });
  ui.letterbox(true);
  if (f.robbedStore) {
    sfx.play('textPing');
    ui.phone('Ma', 'voicemail');
    await game.wait(400);
    await say('MA', "Benny's mother called me. We'll talk about it.", 'ma');
    ui.phone(null);
    await game.wait(300);
  }
  await say('LUCITA', "I'll be out front. I'll text you.", 'lucita');
  await say('JASE', "It's a pawn shop. What could happen.", 'jase');
  sfx.play('card');
  await ui.card('Mission 4  ·  Lucita is lookout', 'Cash for\nGold', 3200, { top: true });
  ui.letterbox(false);
  ui.dim(true, 1);
  await game.wait(500);
  if (state.lead === 'lucita') return lookout(game, radio);

  // ---------------- The safe ----------------
  let reply = null, ring = null, busts = 0;
  for (;;) {
    const result = await drill(game, reply, busts);
    if (result.text !== undefined) reply = result.text;
    if (result.ok) { ring = result.ring; break; }
    busts++;
    sfx.play('busted');
    ui.hud(null);
    ui.dim(true, 0.55);
    ui.el('busted', 'passed busted', `<div class="big">BUSTED</div><div class="mn">Cash for Gold</div>
      <div class="fx">Lucita (text): "i said patrol was coming"</div><div class="cont">Tap to retry the safe</div>`);
    await game.wait(1200);
    await input.tap();
    ui.hide('busted');
    ui.dim(false);
  }
  f.text = reply;
  f.ring = ring === 'got' ? 'got' : { yes: 'promised', no: 'declined', ignore: 'ignored' }[reply];
  f.safeBusts = busts;

  // ---------------- Escape ----------------
  const es = { ring: false, heartY: null };
  game.setScene(a => {
    a.alley();
    a.convertible(84, 262);
    a.sprite(a.LUCITA_CASUAL.slice(0, 9), 140, 224);
    a.sprite(a.JASE_MASK, 54, 228); a.duffel(40, 246);
    if (es.ring) { a.R(128, 236, 4, 3, '#f2c14e'); a.R(129, 235, 2, 1, '#3fdc7a'); }
    if (es.heartY !== null) a.pixelHeart(132, Math.round(es.heartY));
  });
  state.money += 2340;
  const hud = () => ui.hud({ hearts: state.hearts, money: state.money, time: '2:16 AM', wanted: 1 });
  hud();
  ui.dim(false);
  sfx.play('carDoor');
  await say('LUCITA', 'Did you get it?', 'lucita');
  await say('JASE', 'The safe? Yeah.', 'jase');
  await say('LUCITA', 'Jase.', 'lucita');
  if (f.ring === 'got') {
    await say('JASE', '...And this.', 'jase');
    es.ring = true;
    sfx.play('toast');
    await game.wait(900);
    await say('LUCITA', "That's hers. That's really hers.", 'lucita');
    state.hearts = Math.min(4, state.hearts + 1);
    es.heartY = 222;
    game.tween(es, 'heartY', 206, 1400, 'out');
    sfx.play('heartUp');
    hud();
    ui.toast('Relationship ↑', "You got Marisol's ring back.", '#ff5d8f');
    await game.wait(2400);
  } else if (f.ring === 'promised') {
    await say('JASE', "There wasn't time.", 'jase');
    await say('LUCITA', "You said you were on it.", 'lucita');
    state.hearts = Math.max(0, state.hearts - 1);
    sfx.play('heartDown');
    hud();
    ui.toast('Relationship ↓', 'You promised.', '#ff5d8f');
    await game.wait(2200);
  } else if (f.ring === 'declined') {
    await say('JASE', 'I told you. No time.', 'jase');
    await say('LUCITA', 'I know. You told me.', 'lucita');
    sfx.play('toast');
    ui.toast('Relationship unchanged', 'She understands. Mostly.', '#aaaaaa');
    await game.wait(2200);
  } else {
    await say('LUCITA', "You didn't even answer me.", 'lucita');
    state.hearts = Math.max(0, state.hearts - 1);
    sfx.play('heartDown');
    hud();
    ui.toast('Relationship ↓', 'Lucita felt ignored.', '#ff5d8f');
    await game.wait(2200);
  }
  sfx.play('engine');
  await game.wait(800);

  ui.hud(null);
  ui.dim(true, 0.45);
  sfx.play('passed');
  await ui.passed('MISSION PASSED', 'Cash for Gold', '$2,340', f.ring === 'got' ? "Marisol's ring: recovered." : "Marisol's ring: still in the window.", () => input.tap());
  ui.dim(false);
  state.mission = 6;
  game.save();
}

// One attempt at the safe. Returns { ok, text, ring } (text = the reply, if the text arrived this attempt;
// ring = 'got' | 'late' | 'left' once the safe is open and she asked).
async function drill(game, reply, busts) {
  const { ui, input, state } = game;
  const withText = reply === null;
  const d = { progress: 0, heat: 0, jam: 0, left: PATROL_SECS + busts * 6, holding: false, text: undefined, phone: false, jx: 70, drillOut: true, ringGone: false, glint: false, bob: false };
  game.setScene((a, t) => {
    a.pawnRoom();
    a.windowCase(!d.ringGone, d.glint && Math.floor(t * 4) % 2 === 0);
    a.sprite(a.JASE_MASK, Math.round(d.jx), 200 - (d.bob && Math.floor(t * 8) % 2 ? 1 : 0));
    if (!d.drillOut) return;
    const hot = Math.min(1, d.heat);
    a.R(86, 214, 12, 4, hot > 0.75 ? '#e0502a' : hot > 0.45 ? '#e08a20' : '#e0a020');
    a.R(96, 215, 6, 2, '#aaa');
    if (d.holding && d.jam <= 0 && !d.phone) a.sparks(104, 214);
    if (d.jam > 0) for (let i = 0; i < 6; i++) a.R(88 + ((i * 5 + Math.floor(t * 12)) % 10), 204 - ((i * 7 + Math.floor(t * 20)) % 16), 3, 3, 'rgba(200,200,200,.6)');
  });
  ui.dim(false);
  const hud = () => ui.hud({ hearts: state.hearts, money: state.money, time: '2:14 AM' });
  hud();
  const music = await playLoop('chase', { vol: 0.35 });
  ui.prompt('HOLD', 'Drill  ·  let go to cool it', 'high');
  setTimeout(() => { if (!d.phone) ui.prompt(null); }, 3500);

  input.waiter = { down() { d.holding = true; }, up() { d.holding = false; }, move() {}, done() {} };
  let drillSound = 0, textShown = false;

  const outcome = await new Promise(resolve => {
    let last = performance.now();
    const step = async now => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      d.left -= dt;
      const drilling = d.holding && d.jam <= 0 && !d.phone;
      if (d.jam > 0) { d.jam -= dt; if (d.jam <= 0) d.heat = 0.6; }   // a jammed drill doesn't cool; it restarts warm
      if (drilling) {
        d.progress = Math.min(1, d.progress + dt / DRILL_SECS);
        d.heat += dt / 3.5;
        if (now - drillSound > 1300) { drillSound = now; sfx.play('drill'); }
        if (d.heat >= 1) {
          d.jam = 3;
          d.heat = 1;
          sfx.play('crash');
          ui.toast('Drill jammed', 'Overheated. Give it a second.', '#ff5a4a', 2000);
        }
      } else if (d.jam <= 0) d.heat = Math.max(0, d.heat - dt / 1.6);
      ui.progress('Drilling', d.progress * 100, 'left');
      const secs = Math.max(0, Math.ceil(d.left));
      ui.el('timer', 'timer' + (secs <= 10 ? ' urgent' : ''), `<span>Patrol arrives in</span> 0:${String(secs).padStart(2, '0')}`);
      ui.el('heat', 'heat', `<span>Heat</span><div><i style="width:${Math.min(100, d.heat * 100)}%"></i></div>`);

      if (withText && !textShown && d.progress >= 0.5) {
        textShown = true;
        d.phone = true;
        d.holding = false;
        input.waiter = null;
        handleText().then(reply => {
          d.text = reply;
          d.phone = false;
          input.waiter = { down() { d.holding = true; }, up() { d.holding = false; }, move() {}, done() {} };
        });
      }
      if (d.progress >= 1) return resolve(true);
      if (d.left <= 0) return resolve(false);
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });

  // The text: read it, reply (or don't). The patrol clock doesn't stop for this.
  async function handleText() {
    sfx.play('textPing');
    const msgs = [['them', 'all clear out here']];
    ui.thread('Lucita', msgs);
    await game.wait(900);
    d.glint = true;
    for (const m of ['jase. front window. gold ring w the little green stone', "that's marisol's. her quince ring. somebody stole it in march", 'can u grab it??']) {
      sfx.play('textPing');
      msgs.push(['them', m]);
      ui.thread('Lucita', msgs, m.endsWith('??') ? [['yes', '❤️ "On it"'], ['no', '"No time, babe"'], ['ignore', 'Ignore']] : null);
      if (!m.endsWith('??')) await game.wait(1100);
    }
    const r = await input.pick();
    sfx.play('click');
    if (r === 'ignore') ui.thread(null);
    else {
      msgs.push(['me', r === 'yes' ? '❤️ On it' : 'No time, babe']);
      ui.thread('Lucita', msgs);
      await game.wait(700);
      ui.thread(null);
    }
    if (r === 'ignore') setTimeout(() => { if (!d.done) { sfx.play('textPing'); ui.toast('Lucita', 'ok.', '#aaaaaa', 2200); } }, 4000);
    return r;
  }

  d.done = true;
  input.waiter = null;
  music.stop(0.5);
  ui.prompt(null);
  ui.thread(null);
  ui.progress(false);
  ui.hide('timer');
  ui.hide('heat');
  let ring = null;
  if (outcome) {
    sfx.play('register');
    ui.el('lost', 'passed', '<div class="big" style="font-size:26px;color:#9be37a;text-shadow:0 2px 0 #1b3a12;margin-top:40px">SAFE OPEN</div>');
    await game.wait(1500);
    ui.hide('lost');
    d.drillOut = false;
    // The ring: only if she asked, and only if there's time left on the clock.
    const asked = reply ?? d.text;
    if (asked) {
      const secs = Math.max(0, Math.floor(d.left));
      ui.el('timer', 'timer' + (secs < RING_SECS ? ' urgent' : ''), `<span>Patrol arrives in</span> 0:${String(secs).padStart(2, '0')}`);
      if (secs < RING_SECS) {
        sfx.play('heartDown');
        await ui.toast('No time for the window', `The ring case takes ${RING_SECS} seconds. You have ${secs}.`, '#ff5a4a', 2600);
        ring = 'late';
      } else {
        ui.choices(`The ring  ·  ${secs}s left`, [['grab', 'Grab the ring (front window)'], ['leave', 'Leave it']]);
        const c = await input.pick();
        sfx.play('click');
        ui.choices(null);
        if (c === 'grab') {
          d.bob = true;
          await game.tween(d, 'jx', 34, 700, 'linear');
          d.bob = false;
          const fill = ui.prompt('HOLD', 'Pop the case', 'high');
          await input.hold(1200, p => fill(p));
          ui.prompt(null);
          sfx.play('grout');
          d.ringGone = true;
          d.glint = false;
          ui.toast('Got it', "Marisol's ring", '#f2c14e', 1800);
          await game.wait(900);
          ring = 'got';
        } else ring = 'left';
      }
      ui.hide('timer');
    }
  } else {
    sfx.play('siren');
    await game.wait(900);
  }
  ui.hud(null);
  return { ok: outcome, text: d.text, ring };
}

// ---------------- As Lucita: lookout ----------------
const JASE_SECS = 26;   // how long the safe takes him
const RING_GRAB = 6;    // how long he needs, after her text, to get the ring out of the case

async function lookout(game, radio) {
  const { ui, say, input, state, art } = game;
  const f = state.flags;
  const L = { t: 0, progress: 0, out: false, lx: 0, ly: 242, bob: false, scouted: 0, route: false, ringSeen: false,
    glint: false, ringGone: false, jx: null, jaseOut: false, carX: 30, ring: 'unseen', scouting: false, askedAt: null, sirens: false };
  window.__lookout = L;   // for tests and the console
  game.setScene((a, t) => {
    a.pawnFront({ glint: L.glint && Math.floor(t * 4) % 2 === 0, ringGone: L.ringGone, lit: !L.jaseOut });
    a.convertible(Math.round(L.carX), 314, L.out ? false : 'lucita');
    if (L.out) a.sprite(a.LUCITA_CASUAL, Math.round(L.lx), Math.round(L.ly) - (L.bob && Math.floor(t * 8) % 2 ? 1 : 0));
    if (L.jx !== null) { a.sprite(a.JASE_MASK, Math.round(L.jx), 200); a.duffel(Math.round(L.jx) - 12, 220); }
  });
  const hud = (wanted = 0) => ui.hud({ hearts: state.hearts, money: state.money, time: '2:14 AM', minimap: false, wanted });
  hud();
  ui.dim(false);
  await radio.turnOn('gator', { quiet: true });
  radio.volume(0.35, 1);
  const lookBtn = () => {
    if (L.scouting || L.jaseOut) ui.hide('scout');
    else ui.el('scout', 'scout', '<div class="tip">SWIPE ← → for the radio</div><div class="btn" data-choice="scout">Look around</div>');
  };
  lookBtn();

  const chat = makeChatter(say);
  const toCar = { x: 70, y: 270 };   // where she steps out
  const walkTo = async (x, y, ms) => { L.bob = true; await Promise.all([game.tween(L, 'lx', x, ms, 'linear'), game.tween(L, 'ly', y, ms, 'linear')]); L.bob = false; };

  async function scout() {
    L.scouting = true;
    lookBtn();
    const n = L.scouted++;
    const which = ['alley', 'corner', 'alley'][n] ?? (n % 2 ? 'corner' : 'alley');   // the 3rd: back past the window
    const [sx] = art.PAWN[which];
    sfx.play('carDoor');
    Object.assign(L, { out: true, lx: toCar.x, ly: toCar.y - 32 });
    await walkTo(sx - 9, 210, 1600);
    await game.wait(700);
    if (n === 0) {
      L.route = true;
      sfx.play('toast');
      ui.toast('Escape route', 'The alley cuts through to Bayshore.', '#5ad1ff', 2400);
      chat.line('', 'Back way out. Good.', 'lucitaInner');
    } else if (n === 1) {   // nothing... and then, a long way off, sirens
      chat.line('', 'Nothing.', 'lucitaInner');
      await game.wait(900);
      sfx.play('sirenFar');
      L.sirens = true;
      chat.line('', '...Not for us. Not yet.', 'lucitaInner');
      await game.wait(1400);
    } else if (n === 2) {   // walking back past the shop: wait, what's that in the window?
      chat.line('', 'Nothing new.', 'lucitaInner');
      await walkTo(art.PAWN.window[0] - 9, 210, 900);
      L.glint = true;
      sfx.play('drip');
      await game.wait(500);
      await say('', "Espérate. What's that in the window?", 'lucitaInner', { italic: true, hold: 600 });
      L.ringSeen = true;
      await textJase();
    } else chat.line('', ['Nothing new.', 'Still nothing.', 'Quiet.'][n % 3], 'lucitaInner');
    await walkTo(toCar.x, toCar.y - 32, 1400);
    sfx.play('carDoor');
    L.out = false;
    L.scouting = false;
    lookBtn();
  }

  async function textJase() {
    const msgs = [];
    const send = async (who, m, gap = 900) => { msgs.push([who, m]); ui.thread('Jase', msgs); sfx.play(who === 'me' ? 'click' : 'textPing'); await game.wait(gap); };
    await send('me', 'jase. front window. gold ring w the little green stone');
    await send('me', "that's marisol's. her quince ring");
    await send('me', 'grab it on ur way out??', 1400);
    if (!L.jaseOut) { await send('them', '❤️ on it', 1200); L.ring = 'got'; L.askedAt = L.t; }
    else { await send('them', "i'm already out", 600); await send('them', 'sorry babe', 1200); L.ring = 'late'; }
    ui.thread(null);
  }

  input.waiter = {
    down() {}, move() {}, done() {},
    up(g) {
      if (L.scouting || L.jaseOut) return;
      if (Math.abs(g.dx) > 50 && Math.abs(g.dx) > Math.abs(g.dy)) { g.dx < 0 ? radio.next() : radio.prev(); return; }
      if (g.tap && document.elementFromPoint(g.x, g.y)?.closest('[data-choice="scout"]')) scout();
    },
  };

  // Jase drills on his own; the safe opens at JASE_SECS. If she asked for the ring, he takes RING_GRAB more
  // after her text. He comes out once she's back in the car.
  await new Promise(resolve => {
    let last = performance.now();
    const step = now => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      L.t += dt;
      L.progress = Math.min(1, L.t / JASE_SECS);
      ui.progress('Safe', L.progress * 100, 'left');
      ui.radioLive(radio.status());
      if (L.progress >= 1 && !L.safeOpen) { L.safeOpen = true; sfx.play('register'); ui.toast('Safe open', 'Jase is on his way out.', '#9be37a', 1800); }
      const outAt = Math.max(JASE_SECS, L.askedAt !== null ? L.askedAt + RING_GRAB : 0) + 1.5;
      if (L.t >= outAt - 0.8 && L.ring === 'got' && !L.ringGone) { L.ringGone = true; L.glint = false; }   // quietly, from inside
      if (L.t >= outAt && !L.jaseOut) { L.jaseOut = true; lookBtn(); }
      if (L.jaseOut && !L.scouting) return resolve();
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });
  input.waiter = null;
  ui.progress(false);
  ui.prompt(null);

  // He comes out the door and gets in
  L.jx = 92;
  sfx.play('carDoor');
  await game.wait(500);
  L.jx = null;
  sfx.play('carDoor');
  await chat.idle();
  ui.radio(null);
  radio.volume(0, 1); setTimeout(() => radio.turnOff(), 1100);

  // ---------------- Escape ----------------
  f.lookout = { route: L.route, ringSeen: L.ringSeen, checks: L.scouted };
  f.ring = L.ring;
  f.safeBusts = 0;
  state.money += 2340;
  const es = { ring: false, heartY: null, carX: 30 };
  game.setScene(a => {
    a.alley();
    a.convertible(Math.round(es.carX), 262, true);
    if (es.ring) { a.R(68, 228, 4, 3, '#f2c14e'); a.R(69, 227, 2, 1, '#3fdc7a'); }
    if (es.heartY !== null) a.pixelHeart(72, Math.round(es.heartY));
  });
  hud(L.route ? 0 : 1);
  if (L.route) {
    await say('LUCITA', 'Alley. Cuts through to Bayshore.', 'lucita');
    sfx.play('engine');
    ui.toast('Clean getaway', 'Took the back way.', '#5ad1ff', 2000);
    await game.wait(1200);
  } else {
    sfx.play('siren');
    await say('JASE', 'Was that the patrol?', 'jase');
    await say('LUCITA', "Don't look at it.", 'lucita');
  }
  const hud2 = () => hud(L.route ? 0 : 1);
  if (L.ring === 'got') {
    await say('JASE', '...And this.', 'jase');
    es.ring = true;
    sfx.play('toast');
    await game.wait(900);
    await say('LUCITA', "That's hers. That's really hers.", 'lucita');
    state.hearts = Math.min(4, state.hearts + 1);
    es.heartY = 214;
    game.tween(es, 'heartY', 198, 1400, 'out');
    sfx.play('heartUp');
    hud2();
    ui.toast('Relationship ↑', "He got Marisol's ring back.", '#ff5d8f');
    await game.wait(2400);
  } else if (L.ring === 'late') {
    await say('JASE', 'I was already out. I\'m sorry.', 'jase');
    await say('LUCITA', '...It\'s still there. Next time.', 'lucita');
  }
  await game.wait(500);
  ui.hud(null);
  ui.dim(true, 0.45);
  sfx.play('passed');
  await ui.passed('MISSION PASSED', 'Cash for Gold', '$2,340',
    L.ring === 'got' ? "Marisol's ring: recovered." : L.route ? 'Clean getaway.' : 'Hidden effect logged.', () => input.tap());
  ui.dim(false);
  state.mission = 6;
  game.save();
}
