import { Game } from './engine.js';
import { audioCore } from '../audio/core.js';
import { sfx } from '../audio/sfx.js';
import { Radio } from '../audio/radio.js';
import { playLoop } from '../audio/music.js';
import stations from '../audio/stations.js';
import beat1 from '../missions/beat1.js';
import beat1Lucita from '../missions/beat1-lucita.js';
import beat2 from '../missions/beat2.js';
import beat3 from '../missions/beat3.js';
import beat4 from '../missions/beat4.js';
import beat5 from '../missions/beat5.js';
import beat6 from '../missions/beat6.js';
import beat7 from '../missions/beat7.js';
import beat8 from '../missions/beat8.js';

const game = new Game(document.getElementById('stage'));
const radio = new Radio(stations);
window.game = game; // for poking at from the console

const TIPS = [
  'TIP: Partners appreciate thoughtful gestures. Remember birthdays.',
  'TIP: Hurricane season is June through November. Plan accordingly.',
  'TIP: If there is a gator in your pool, it is the gator\'s pool now.',
  'TIP: Answer your mother.',
];

// Mission 1 depends on who you started as
const MISSIONS = [(g, r) => (g.state.lead === 'lucita' ? beat1Lucita : beat1)(g, r), beat2, beat3, beat4, beat5, beat6, beat7, beat8];
// How each one is labelled in the game (the date is unnumbered, so the in-game numbers lag behind after it)
const MISSION_NAMES = [['Mission 1', 'Where the Heart Is'], ['Mission 2', 'Coming Home'], ['Mission 3', 'Late Night Special'],
  ['Date', 'Low Tide'], ['Mission 4', 'Cash for Gold'], ['Mission 5', 'In Deep Water'], ['Mission 6', 'The Job'], ['Finale', 'The Ending']];

// Dev shortcuts: ?mission=2 jumps to a mission (with Mission 1's flags as given), ?skip skips the intro screens,
// ?lead=lucita starts as Lucita.
const params = new URLSearchParams(location.search);
if (params.has('lead')) game.state.lead = params.get('lead');
if (params.has('mission')) {
  game.state.mission = Number(params.get('mission')) || 1;
  game.state.flags = { roofFixed: false, grouted: true, porchPainted: true, ma: 'ignored', ...game.state.flags };
}

// Installing as an app. Chrome/Edge/Android hand us a prompt to show on a tap; iOS has no API, only Share →
// Add to Home Screen, so there we just say how. Nothing shows once it's running as the installed app.
let installPrompt = null, onInstallable = () => {};
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installPrompt = e; onInstallable(); });
const installed = () => matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches || navigator.standalone === true;
const isIOS = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

function installLine(el) {
  const box = el.querySelector('.inst');
  const render = () => {
    if (installed()) box.innerHTML = '';
    else if (installPrompt) box.innerHTML = '<button class="ib">Install the app</button><span>Full screen. Works offline.</span>';
    else if (isIOS()) box.innerHTML = '<span>Best as an app: tap Share <b>⎙</b>, then <b>Add to Home Screen</b>.</span>';
  };
  render();
  onInstallable = render;
  // the button is its own tap: keep it from also counting as "tap to continue"
  for (const t of ['pointerdown', 'pointerup']) box.addEventListener(t, e => { if (e.target.closest('.ib')) e.stopPropagation(); });
  box.addEventListener('click', async e => {
    if (!e.target.closest('.ib') || !installPrompt) return;
    const p = installPrompt;
    installPrompt = null;
    p.prompt();
    const { outcome } = await p.userChoice;
    box.innerHTML = outcome === 'accepted' ? '<span>Installing. Open it from your home screen.</span>' : '';
  });
}

function isPhone() {
  return matchMedia('(pointer: coarse)').matches || new URLSearchParams(location.search).has('desktop');
}

async function gate() {
  if (isPhone()) return;
  const ui = game.ui;
  game.setScene(a => a.R(0, 0, 180, 320, '#0e0f16'));
  ui.el('gate', 'gate', `<div class="gt">Petit Theft Auto is a mobile game.</div><div class="gs">Please steal a phone.</div>
    <div class="gb">Tap anywhere to play on this computer anyway</div>`);
  await game.input.tap();
  ui.hide('gate');
  await game.wait(400);
}

// Phones only allow sound after a tap, so the first screen asks for one. It's also very serious.
async function warning() {
  const ui = game.ui;
  game.setScene(a => a.R(0, 0, 180, 320, '#000'));
  ui.el('warning', 'warning', `<div class="wh">WARNING</div>
    <div class="wt">This game contains scenes of crime, romance, and home improvement. Player discretion is advised.</div>
    <div class="wp">Headphones recommended.</div><div class="inst"></div><div class="cont">Tap to continue</div>`);
  installLine(document.querySelector('.warning'));
  await game.input.tap();
  onInstallable = () => {};
  await audioCore().start();
  const pad = await playLoop('pad', { vol: 0.9, fadeIn: 2 });
  ui.hide('warning');
  await game.wait(500);
  return pad;
}

async function shaders() {
  const ui = game.ui;
  game.setScene(a => a.R(0, 0, 180, 320, '#000'));
  const tip = TIPS[Math.floor(Math.random() * TIPS.length)];
  const total = 2048, ms = 2600, t0 = performance.now();
  while (true) {
    const p = Math.min(1, (performance.now() - t0) / ms);
    ui.el('shaders', 'shaders', `<div class="sl">Compiling shaders</div><div class="sn">${Math.round(p * total).toLocaleString('en-US')} / ${total.toLocaleString('en-US')}</div>
      <div class="bar"><div style="width:${(p * 100).toFixed(1)}%"></div></div><div class="tip">${tip}</div>`);
    if (p >= 1) break;
    await game.wait(50);
  }
  await game.wait(500);
  ui.hide('shaders');
  await game.wait(400);
}

// Every mission but the finale has a version for each of them. You keep playing whoever you played last
// (picked on a new game); the mission's title card has a "Switch to …" button that restarts it as the other.
const BOTH = 7;   // missions 1..7

// "Play as": the camera pushes in on the two of them in the car, and each name types itself out by their face.
// Lucita (passenger, left) a little lower, Jase (driving, right) a little higher, so neither one comes first.
async function choosePlayer() {
  const ui = game.ui;
  const CAR = { x: 46, y: 258 }, FOCUS = { x: 86, y: 238 }, ZOOM = 3;
  const cam = { k: 0 }, chosen = { who: null };
  let scroll = 0;
  ui.dim(true, 1);
  await game.wait(350);
  game.setScene((a, t, dt) => {
    scroll += dt * 60;   // the road keeps going under them
    const s = 1 + (ZOOM - 1) * cam.k, fx = 90 + (FOCUS.x - 90) * cam.k, fy = 160 + (FOCUS.y - 160) * cam.k;
    a.g.save();
    a.g.translate(90, 160); a.g.scale(s, s); a.g.translate(-fx, -fy);
    a.causeway(scroll, 150);
    a.convertible(CAR.x, CAR.y + (Math.floor(t * 8) % 2), true);
    a.g.restore();
  });
  ui.dim(false);
  await game.wait(300);
  await game.tween(cam, 'k', 1, 1600, 'inOut');
  // type the names out
  const type = async (id, cls, name) => {
    for (let i = 0; i <= name.length; i++) {
      ui.el(id, `pickname ${cls}`, `<div data-choice="${name.toLowerCase()}"><small>Play as</small>${name.slice(0, i)}${i < name.length ? '<i class="caret"></i>' : ''}</div>`);
      await game.wait(i ? 90 : 250);
    }
  };
  await type('pickL', 'l', 'Lucita');
  await type('pickJ', 'j', 'Jase');
  ui.el('pickHint', 'pickhint', 'You can switch at the start of any mission.');
  const who = await game.input.pick();
  sfx.play('click');
  ui.el(who === 'lucita' ? 'pickJ' : 'pickL', `pickname ${who === 'lucita' ? 'j' : 'l'} off`, '');
  ui.hide('pickHint');
  await game.wait(700);
  ui.hide('pickL'); ui.hide('pickJ');
  await game.tween(cam, 'k', 0.6, 700, 'inOut');
  return who;
}

async function title(pad) {
  const ui = game.ui;
  pad?.stop(0.3);
  const theme = await playLoop('theme', { vol: 1 });
  let x = -100;
  game.setScene((a, t, dt) => {
    a.causeway();
    x += dt * 18;
    if (x > 190) x = -100;
    a.convertible(Math.round(x), 258, true);
  });
  ui.el('title', 'title', `<div class="logo">Petit<br>Theft<br>Auto</div><div class="press">Tap to start</div><a class="host" href="https://www.netlify.com" target="_blank" rel="noopener">Powered by Netlify</a>`);
  await game.input.tap();
  sfx.play('click');
  // A save past Mission 1: pick it up, or start over. A save from the ending has nothing left to continue.
  const st = game.state;
  if (st.mission > BOTH && !params.has('mission')) game.reset();
  else if (st.mission > 1 && MISSION_NAMES[st.mission - 1] && !params.has('mission')) {
    const [k, name] = MISSION_NAMES[st.mission - 1];
    ui.hide('title');
    ui.choices('Welcome back', [
      ['continue', 'Continue', `${k}: ${name}  ·  Relationship level ${st.hearts}  ·  $${st.money.toLocaleString('en-US')}`],
      ['new', 'New game', 'Start over from Mission 1. Your save is replaced.'],
    ]);
    const c = await game.input.pick();
    sfx.play('click');
    ui.choices(null);
    if (c === 'new') game.reset();
  }
  // A new game: who first? (Each mission's title card can switch later.)
  if (game.state.mission === 1 && !params.has('mission') && !params.has('lead')) {
    ui.hide('title');
    game.state.lead = await choosePlayer();
    game.save();
  }
  theme.stop(2);
  ui.hide('title');
  await game.wait(1200);
}

async function run() {
  await gate();
  if (params.has('skip')) await audioCore().start().catch(() => {});
  else {
    const pad = await warning();
    await shaders();
    await title(pad);
  }
  while (true) {
    const m = MISSIONS[game.state.mission - 1];
    const n = game.state.mission, lead = () => game.state.lead === 'lucita' ? 'lucita' : 'jase';
    radio.setContext(game.state.flags);
    game.ui.switchTo = m && n <= BOTH ? (lead() === 'lucita' ? 'Jase' : 'Lucita') : null;
    try {
      if (m) await m(game, radio);
      else game.reset();   // a save from a mission that no longer exists: start over
    } catch (e) {
      if (!e.switchLead) throw e;
      // restart this mission as the other one
      game.state.lead = lead() === 'lucita' ? 'jase' : 'lucita';
      game.input.waiter = null;
      game.ui.clear();
      if (radio.on) radio.turnOff();
      game.setScene(a => a.R(0, 0, 180, 320, '#000'));
      game.save();
      await game.wait(500);
      continue;
    }
    if (m && n <= BOTH && lead() === 'lucita') { game.state.flags.lucitaLed = true; game.save(); }   // the ending is told differently
  }
}

run();

if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  navigator.serviceWorker.register('sw.js').catch(() => { /* offline play just won't be available */ });
}
