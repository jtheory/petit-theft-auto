// Mission 7 (Mission 6 in-game): The Job. The bank, with a crew.
// See docs/storyboard.md, Beat 7.
//
// Stars are the point: how many you walk out with is how hard the getaway is. The choice card says so.
//   approach   The Smart Way (Tina's): TAP only while the camera light is green. Starts at 1 star; each red, +1.
//              The Loud Way (Rudy's):  RAPID TAP to yell. Can't go wrong, but starts at 3 stars.
//              Through the Ceiling Tiles (yours): HOLD to crawl; the creak meter fills while you move.
//              Quiet all the way: 0 stars. Full creak = you fall through (+2).
//   vault      Tina's 90-second timer, then RAPID TAP to bag it. A checklist in the corner tracks the job.
//   betrayal   Rudy (set up early: he owes Eternal Shores) breaks the deal: he needs half the haul, and he has the gun.
//              Lucita whispers: "I can talk him down. Leave it to me."
//              Let Lucita handle it (fingers crossed): she reminds him what she did for his brother, and what fair
//                means to a man buying eternity. He folds. Four-way split ($1,050,000), +1 heart.
//              Let Rudy change the deal (nobody gets hurt): he takes half, the rest splits three ways ($700,000),
//                no heart change ("I had it, Jase.").
//              Jump him: RAPID TAP fast enough and you get the gun (four-way split, no heart change, "Don't do that
//                again."). Too slow: it goes off into the ceiling (+1 siren), Rudy runs with half ($700,000), -1 heart.
//   getaway    the chase from Mission 3, in daylight. +2 stars for the alarm; difficulty capped at 3.
// As Lucita (state.lead): Jase whispers he can grab the gun. Talk him down is yours to play: three exchanges, pick
// her line each time; two good ones and he folds (f.trusted 'lucita', +1 heart), otherwise he takes half
// ('talkFailed', no change). Or let him change the deal, or give Jase the word (his rapid tap). She drives the getaway.

import { sfx } from '../audio/sfx.js';
import { playLoop } from '../audio/music.js';
import { chase } from './beat3.js';

export default async function theJob(game, radio) {
  const { ui, say, input, state } = game;
  const f = state.flags;
  const L = state.lead === 'lucita';
  let stars = 0;
  const crewSprites = (a, masked, xs) => {
    const s = masked ? [a.RUDY_MASK, a.TINA_MASK, a.LUCITA_MASK, a.JASE_MASK] : [a.RUDY, a.TINA, a.LUCITA_CASUAL, a.JASE];
    s.forEach((sp, i) => a.sprite(sp, Math.round(xs[i]), i === 0 || i === 3 ? 190 : 194));
  };

  const steps = { lobby: false, vault: false, bag: false, away: false };
  const list = () => ui.checklist('The job', [['Get to the vault', steps.lobby], ['Open the vault', steps.vault], ['Bag the money', steps.bag], ['Get away', steps.away]]);

  // ---------------- The crew ----------------
  game.setScene(a => { a.blueprintRoom(); crewSprites(a, false, [24, 56, 108, 134]); a.R(70, 212, 12, 8, '#9aa0aa'); });
  ui.letterbox(true);
  sfx.play('card');
  await ui.card('Mission 6  ·  The Big One', 'The Job', 3200, { top: true });
  await say('LUCITA', 'Everybody in this room is gonna be tempted. Be tempted somewhere else.', 'lucita');
  await say('RUDY', "I'm just here for the snacks.", 'rudy');
  sfx.play('ring');
  await say('RUDY', '(on the phone) ...Friday. I said Friday, Randy. Tell Eternal Shores I said Friday.', 'rudy');
  await say('TINA', 'Vault is on a 90-second timer. Cameras loop every 40. The guard is named Doug and he is going through a divorce.', 'tina');
  ui.letterbox(false);
  ui.dim(true, 0.4);
  ui.choices('Choose your approach', [
    ['smart', 'The Smart Way', "Tina's plan. Patient. Careful. Cameras."],
    ['loud', 'The Loud Way', "Rudy's plan. Fast, and nobody misses it."],
    ['ceiling', 'Through the Ceiling Tiles', L ? "Jase's plan. Quiet, if the ceiling holds." : 'Your plan. Quiet, if the ceiling holds.'],
  ], 'The more 🚨 heat you bring, the harder the getaway.');
  f.jobApproach = await input.pick();
  sfx.play('click');
  ui.choices(null);
  ui.dim(false);
  if (f.jobApproach === 'smart') await say('TINA', 'Finally.', 'tina');
  if (f.jobApproach === 'loud') await say('RUDY', 'Now we are talking.', 'rudy');
  if (f.jobApproach === 'ceiling') {
    if (L) await say('JASE', 'The ceiling. Thank you. Finally.', 'jase');
    else await say('LUCITA', 'Why is it always the ceiling with you.', 'lucita');
  }
  ui.dim(true, 1);
  await game.wait(500);

  // ---------------- Walk-in ----------------
  const wk = { x: -60 };
  game.setScene(a => {
    a.bankExterior();
    const sp = [a.RUDY_MASK, a.TINA_MASK, a.LUCITA_MASK, a.JASE_MASK];
    sp.forEach((s, i) => a.sprite(s, Math.round(wk.x + i * 30), 220 + (i % 2) * 4 - (Math.floor(game.t * 4 + i) % 2)));
  });
  ui.dim(false);
  ui.letterbox(true);
  ui.radio('11:58 AM', 'First Bank of Port Mangrove');
  sfx.play('drone');
  await game.tween(wk, 'x', 40, 4200, 'linear');
  ui.radio(null);
  ui.letterbox(false);
  ui.dim(true, 1);
  await game.wait(500);

  // ---------------- The approach ----------------
  // The lobby. The camera hangs under the ceiling tiles; the ceiling route crawls above them, out of its sight.
  const ceiling = f.jobApproach === 'ceiling';
  const v = { xs: ceiling ? [24, 48, 72, 96] : [10, 34, 58, 82], y: ceiling ? 30 : 198, green: true, creak: 0, fell: false,
    ceiling, dougUp: false };
  window.__job = v;   // for tests and the console
  game.setScene(a => {
    a.lobby({ cam: v.green ? 'green' : 'red', crawl: v.ceiling, dougUp: v.dougUp });
    const crew = [a.RUDY_MASK, a.TINA_MASK, a.LUCITA_MASK, a.JASE_MASK];
    if (v.ceiling) crew.forEach((s, i) => a.sprite(s.slice(0, 8), Math.round(v.xs[i]), 30));   // heads, crawling
    else crew.forEach((s, i) => a.sprite(s, Math.round(v.xs[i]), Math.round(v.y)));
  });
  ui.dim(false);
  const hud = (time = '12:00 PM') => ui.hud({ hearts: state.hearts, money: state.money, time, wanted: stars, minimap: false });
  list();

  if (f.jobApproach === 'smart') {
    stars = 1;
    hud();
    ui.prompt('TAP', 'Move while the light is green', 'high');
    let moves = 0, reds = 0, cycle = 0;
    const blink = setInterval(() => { cycle++; v.green = cycle % 5 < 3; }, 450);
    await new Promise(resolve => {
      input.waiter = {
        down() {
          if (v.green) {
            moves++;
            sfx.play('click');
            v.xs = v.xs.map(x => x + 14);
            if (moves >= 4) { input.waiter = null; resolve(); }
          } else {
            reds++;
            stars = Math.min(5, stars + 1);
            hud();
            sfx.play('heartDown');
            ui.toast('The camera saw you', 'Doug did not. Doug is on his phone.', '#ff5a4a', 2000);
          }
        }, up() {}, move() {}, done() {},
      };
    });
    clearInterval(blink);
    v.green = true;
    f.redLights = reds;
  } else if (f.jobApproach === 'loud') {
    stars = 3;
    hud();
    const fillY = ui.prompt('RAPID TAP', 'Yell', 'high');
    await input.taps(14, p => { fillY(p); sfx.play('hammer'); });
    await say('JASE', 'EVERYBODY DOWN!', 'jase');
    v.dougUp = true;
    await say('DOUG', '...Okay.', 'doug');
  } else {
    stars = 0;
    hud();
    ui.prompt('HOLD', 'Crawl  ·  let go if it creaks', 'high');
    let progress = 0, holding = false;
    input.waiter = { down() { holding = true; }, up() { holding = false; }, move() {}, done() {} };
    await new Promise(resolve => {
      let last = performance.now(), lastCreak = 0;
      const step = now => {
        const dt = Math.min(0.05, (now - last) / 1000); last = now;
        if (holding && !v.fell) {
          progress += dt / 4.5;
          v.creak += dt / 1.5;
          v.xs = v.xs.map(x => x + dt * 12);
          if (now - lastCreak > 500 && v.creak > 0.5) { lastCreak = now; sfx.play('drip'); }
          if (v.creak >= 1) {
            v.fell = true;
            stars = Math.min(5, stars + 2);
            hud();
            sfx.play('crash');
            ui.toast('You fell through the ceiling', 'Doug looks up.', '#ff5a4a', 2400);
          }
        } else v.creak = Math.max(0, v.creak - dt / 2.2);
        ui.el('heat', 'heat', `<span>Creak</span><div><i style="width:${Math.min(100, v.creak * 100)}%"></i></div>`);
        ui.progress('Crawl', progress * 100, 'left');
        if (progress >= 1 || v.fell) return resolve();
        requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });
    input.waiter = null;
    ui.hide('heat');
    ui.progress(false);
    ui.prompt(null);
    // down out of the ceiling: through it, right by Doug's desk; or quietly, at the vault corridor
    v.xs = v.fell ? [52, 74, 148, 164] : [96, 114, 132, 150];
    v.ceiling = false;
    v.y = 40;
    sfx.play(v.fell ? 'crash' : 'whoosh');
    await game.tween(v, 'y', 198, 380, 'linear');
    if (v.fell) {
      await game.wait(700);
      v.dougUp = true;
      await say('DOUG', 'Oh, not again!', 'doug');
      await say('RUDY', 'Hey, Doug.', 'rudy');
    }
    f.fellThrough = v.fell;
  }
  ui.prompt(null);

  steps.lobby = true;
  list();
  ui.toast('In position', `Police heat: ${stars ? '🚨'.repeat(stars) : 'none. Nobody knows you are here.'}`, '#f2c14e', 2200);
  await game.wait(1200);

  // ---------------- The vault ----------------
  // The vault room: a round door, Tina at the keypad. Lucita and Jase on the left with our bags; Rudy by Tina.
  // In the standoff Rudy steps into the vault doorway, gun on us; Lucita keeps hers low; Tina ducks.
  // vt.lower: Rudy's gun, 0 aimed .. 1 at the floor (Lucita's words bring it down).
  ui.dim(true, 1);
  await game.wait(400);
  const vt = { door: 0, wheel: 0, cash: 1, bags: 0, rudyX: 114, rudyGun: false, rudyBags: false, lower: 0, gone: false,
    jaseX: 14, jaseGun: false, standoff: false, tinaDown: false, flash: 0 };
  game.setScene((a, t, dt) => {
    a.vaultRoom({ door: vt.door, wheel: vt.wheel, cash: vt.cash, lit: vt.door > 0 });
    a.sprite(vt.tinaDown ? a.TINA_MASK.slice(0, 12) : a.TINA_MASK, 142, vt.tinaDown ? 206 : 198);
    a.duffel(2, 222); if (vt.bags > 0.5) a.duffel(2, 214);   // our bags, behind us
    a.sprite(a.LUCITA_MASK, 38, 198);
    if (vt.standoff) a.gunArm(52, 214, 0.75, 1);
    a.sprite(a.JASE_MASK, Math.round(vt.jaseX), 198);
    if (vt.jaseGun) a.gunArm(Math.round(vt.jaseX) + 15, 213, 0.6, 1, a.PAL.s);
    if (!vt.gone) {
      a.sprite(a.RUDY_MASK, Math.round(vt.rudyX), 198);
      if (vt.rudyGun) a.gunArm(Math.round(vt.rudyX) + 1, 213, vt.lower, -1);
      if (vt.rudyBags) a.duffel(Math.round(vt.rudyX) + 16, 222);
    }
    if (vt.flash > 0) { a.g.fillStyle = `rgba(255,250,220,${vt.flash})`; a.g.fillRect(0, 0, 180, 320); vt.flash = Math.max(0, vt.flash - dt * 3); }
  });
  ui.dim(false);
  hud('12:01 PM');
  await say('TINA', "I'm on the panel. Timer's running.", 'tina', { passive: true, hold: 300 });
  for (let p = 0; p <= 100; p += 4) { ui.progress('Vault timer', p); if (p % 20 === 0) sfx.play('click'); await game.wait(90); }
  ui.progress(false);
  sfx.play('gateBuzz');
  await game.tween(vt, 'wheel', Math.PI * 2, 700, 'inOut');   // the wheel spins, the bolts draw back
  await game.tween(vt, 'door', 1, 1300, 'inOut');
  steps.vault = true;
  list();
  await say('JASE', "...It's bigger than I thought.", 'jase');
  await say('LUCITA', "Everything's bigger than you thought.", 'lucita');
  const fillB = ui.prompt('RAPID TAP', 'Bag the money', 'high');
  await input.taps(12, p => { fillB(p); vt.bags = p; vt.cash = 1 - p; sfx.play('register'); });
  ui.prompt(null);
  steps.bag = true;
  list();
  ui.toast('Bagged', '$4,200,000. Four ways, like we said: $1,050,000 each.', '#f2c14e');
  await game.wait(1400);

  // ---------------- Betrayal ----------------
  // Rudy steps into the doorway with half the bags, and the gun comes out
  vt.rudyBags = true;
  await game.tween(vt, 'rudyX', 90, 600, 'out');   // in the vault doorway
  vt.rudyGun = true;
  vt.standoff = true;
  vt.tinaDown = true;
  sfx.play('hammer');
  ui.dim(true, 0.3);
  await say('RUDY', "Change of plans. Eternal Shores wants two million by Friday. I'm taking half.", 'rudy');
  await say('RUDY', "Nothing personal. The maintenance fees are spiritual AND financial.", 'rudy');
  if (L) {
    await say('JASE', "(whispering) I can get the gun. Say the word.", 'jase', { italic: true, keep: true, hold: 300 });
    ui.choices('Rudy has a gun', [
      ['lucita', 'Talk him down', 'Your words. Choose them well.'],
      ['pay', 'Let Rudy change the deal', 'Nobody gets hurt.'],
      ['jump', 'Give Jase the word', 'He thinks he can get the gun.'],
    ]);
  } else {
    await say('LUCITA', '(whispering) Jase. I can talk him down. Leave it to me.', 'lucita', { italic: true, keep: true, hold: 300 });
    ui.choices('Rudy has a gun', [
      ['lucita', 'Let Lucita handle it', 'Fingers crossed.'],
      ['pay', 'Let Rudy change the deal', 'Nobody gets hurt.'],
      ['jump', 'Jump him', "You can get the gun away if you're fast."],
    ]);
  }
  f.trusted = await input.pick();
  sfx.play('click');
  ui.choices(null);
  ui.hide('sub');
  let take;
  const putAway = async () => { await game.tween(vt, 'lower', 1, 400, 'out'); vt.rudyGun = false; vt.rudyBags = false; vt.tinaDown = false; };
  const rudyLeaves = async (running = false) => {   // out of the vault and off to the right, with half
    vt.lower = Math.max(vt.lower, 0.8);
    await game.tween(vt, 'rudyX', 200, running ? 700 : 1600, running ? 'linear' : 'inOut');
    vt.gone = true; vt.tinaDown = false;
  };
  const heart = (d, title, body) => {
    state.hearts = Math.max(0, Math.min(4, state.hearts + d));
    sfx.play(d > 0 ? 'heartUp' : d < 0 ? 'heartDown' : 'toast');
    hud('12:02 PM');
    ui.toast(title, body, d ? '#ff5d8f' : '#aaaaaa');
  };
  if (L && f.trusted === 'lucita') {
    ui.dim(false);
    const good = await talkDown(game, vt);
    if (good >= 2) {
      await say('RUDY', "...Yeah, okay. That's fair. That's fair.", 'rudy');
      take = 1050000;
      await putAway();
      await say('JASE', '...Remind me never to owe you anything.', 'jase');
      heart(1, 'Relationship ↑', 'Jase let you handle it. You handled it.');
    } else {
      f.trusted = 'talkFailed';
      await say('RUDY', "Nice try. I'm still taking half.", 'rudy');
      await say('JASE', 'You tried.', 'jase');
      take = 700000;
      await rudyLeaves();
      sfx.play('register');
      heart(0, 'Relationship unchanged', "He didn't buy it. Jase didn't blame you.");
    }
    await game.wait(1800);
  } else if (L && f.trusted === 'pay') {
    await say('LUCITA', "Fine. Take it. Nobody's getting shot over a condo.", 'lucita');
    await say('RUDY', "It's a timeshare. Thank you.", 'rudy');
    await say('JASE', "I could've had him.", 'jase');
    ui.dim(false);
    take = 700000;
    await rudyLeaves();
    sfx.play('register');
    heart(0, 'Relationship unchanged', 'Nobody got hurt.');
    await game.wait(2000);
  } else if (f.trusted === 'lucita') {
    await say('JASE', '...Okay.', 'jase');
    await say('LUCITA', 'Rudy. Who drove your brother to the hospital at four in the morning? Three times?', 'lucita');
    game.tween(vt, 'lower', 0.45, 900, 'out');
    await say('RUDY', '...You did.', 'rudy');
    await say('LUCITA', "And you're buying a week a year of forever. You want to show up to forever owing me?", 'lucita');
    game.tween(vt, 'lower', 0.9, 900, 'out');
    await say('RUDY', "...Yeah, okay. That's fair. That's fair.", 'rudy');
    ui.dim(false);
    take = 1050000;
    await putAway();
    heart(1, 'Relationship ↑', 'You let her handle it. She handled it.');
    await game.wait(1800);
  } else if (f.trusted === 'pay') {
    await say('JASE', "Fine. Take it. Nobody's getting shot over a condo.", 'jase');
    await say('RUDY', "It's a timeshare. Thank you.", 'rudy');
    await say('LUCITA', 'I had it, Jase.', 'lucita');
    ui.dim(false);
    take = 700000;
    await rudyLeaves();
    sfx.play('register');
    heart(0, 'Relationship unchanged', "She had it handled. You didn't let her.");
    await game.wait(2000);
  } else {
    // Get to him before he gets his finger on the trigger
    ui.dim(false);
    const fillJ = ui.prompt('RAPID TAP', 'Grab the gun!', 'high');
    const got = await Promise.race([input.taps(9, p => { fillJ(p); sfx.play('hammer'); }).then(() => true), game.wait(2200).then(() => false)]);
    input.waiter = null;
    ui.prompt(null);
    await game.tween(vt, 'jaseX', got ? 60 : 50, 220, 'out');   // across the room
    if (got) {
      f.trusted = 'jumped';
      vt.rudyGun = false;
      vt.jaseGun = true;
      sfx.play('crash');
      await say('JASE', 'Mine now.', 'jase');
      await say('RUDY', "...Okay. Okay! It wasn't even loaded. Probably.", 'rudy');
      await say('LUCITA', "Don't ever do that again.", 'lucita');
      if (L) await say('JASE', 'You said the word!', 'jase');
      take = 1050000;
      heart(0, 'Relationship unchanged', L ? 'It worked. She hated it.' : 'She told you she had it.');
      await game.wait(2000);
    } else {
      f.trusted = 'jumpFailed';
      vt.lower = -0.9;   // into the ceiling
      vt.flash = 0.9;
      sfx.play('crash');
      sfx.play('hammer');
      stars = Math.min(5, stars + 1);
      hud('12:02 PM');
      ui.toast('Shot fired (ceiling)', '+🚨. Everyone in the building heard that.', '#ff5a4a', 2400);
      await say('DOUG', '...Guys?', 'doug');
      await say('RUDY', "Look what you did! I'm taking my half!", 'rudy');
      take = 700000;
      await rudyLeaves(true);
      game.tween(vt, 'jaseX', 14, 500, 'inOut');
      sfx.play('carDoor');
      heart(-1, 'Relationship ↓', L ? 'You gave him the word.' : 'She told you she had it.');
      await game.wait(2200);
    }
  }
  f.take = take;

  // ---------------- Getaway ----------------
  sfx.play('siren');
  stars = Math.min(5, stars + 2);
  hud('12:03 PM');
  ui.toast('Alarm', `+🚨🚨 for the alarm. Getaway: ${['easy', 'easy', 'medium', 'hard'][Math.min(3, stars)]}.`, '#ff5a4a', 2600);
  if (f.trusted === 'lucita' && L) { await say('JASE', 'Drive like you mean it.', 'jase'); await say('LUCITA', 'I always mean it.', 'lucita'); }
  else if (f.trusted === 'lucita') { await say('LUCITA', 'Drive like you mean it.', 'lucita'); await say('JASE', 'I always mean it.', 'jase'); }
  ui.dim(true, 1);
  await game.wait(500);
  ui.checklist(null);
  state.money += take;
  const music = await playLoop('chase', { vol: 0.9 });
  f.jobBusts = 0;
  for (;;) {
    const r = await chase(game, stars, 0.72 + f.jobBusts * 0.12, f.jobBusts, { day: true, time: '12:04 PM', intro: false, difficulty: Math.min(3, stars) });
    if (r === 'escaped') break;
    f.jobBusts++;
    music.stop(0.2);
    sfx.play('busted');
    ui.hud(null);
    ui.dim(true, 0.55);
    ui.el('busted', 'passed busted', `<div class="big">${r === 'wrecked' ? 'WRECKED' : 'BUSTED'}</div><div class="mn">The Job</div>
      <div class="fx">Tina (from the van): "I can loop cameras, not this."</div><div class="cont">Tap to retry the getaway</div>`);
    await game.wait(1200);
    await input.tap();
    ui.hide('busted');
    ui.dim(false);
    Object.assign(music, await playLoop('chase', { vol: 0.9 }));
  }
  music.stop(1.5);
  steps.away = true;
  list();
  await game.wait(1200);
  ui.checklist(null);
  ui.hud(null);
  await game.wait(600);

  ui.dim(true, 0.6);
  sfx.play('passed');
  await ui.passed('MISSION PASSED', 'The Job', `$${take.toLocaleString('en-US')}`,
    { lucita: 'Rudy is fine. Rudy has snacks.', talkFailed: 'Rudy is at Eternal Shores.', pay: 'Rudy is at Eternal Shores.', jumped: 'Rudy is fine. Rudy is unarmed.', jumpFailed: 'Rudy is somewhere with a duffel bag.' }[f.trusted], () => input.tap());
  ui.dim(false);
  state.mission = 8;
  game.save();
}

// As Lucita: talk Rudy down. Three exchanges; pick her line. Returns how many landed.
const TALK = [
  { opts: [
    ['brother', 'Rudy. Who drove your brother to the hospital at four in the morning? Three times?', '...You did.', true],
    ['threat', 'Put it down, or I put you down.', "See, that's not helping.", false],
    ['math', 'Two million? For a timeshare?', "It's a lifestyle, Lucita.", false],
  ] },
  { rudy: 'That was different. That was family.', opts: [
    ['shame', 'Your brother would be ashamed of you.', 'Leave him out of this.', false],
    ['forever', "And you're buying a week a year of forever. You want to show up to forever owing me?", "...I hadn't thought about forever like that.", true],
    ['scam', 'Eternal Shores is a scam, Rudy.', "Don't. Don't talk about Eternal Shores.", false],
  ] },
  { rudy: 'But they want it Friday.', opts: [
    ['skip', "Then don't pay them.", "You can't just not pay forever.", false],
    ['jase', "Take it out of Jase's cut.", null, false],
    ['fair', 'Then pay them with your quarter. Like we said. Fair is fair.', null, true],
  ] },
];
// Each line that lands brings Rudy's gun down a third of the way; a bad one brings it back up a little.
async function talkDown(game, vt) {
  const { ui, say, input } = game;
  let good = 0;
  for (const round of TALK) {
    if (round.rudy) await say('RUDY', round.rudy, 'rudy', { keep: true, hold: 300 });
    ui.choices('Talk him down', round.opts.map(([k, line]) => [k, `“${line}”`]));
    const k = await input.pick();
    sfx.play('click');
    ui.choices(null);
    ui.hide('sub');
    const [, line, reply, ok] = round.opts.find(o => o[0] === k);
    await say('LUCITA', line, 'lucita');
    if (k === 'jase') await say('JASE', 'Hey!', 'jase');
    if (ok) good++;
    game.tween(vt, 'lower', ok ? Math.min(1, vt.lower + 0.34) : Math.max(0, vt.lower - 0.15), 700, 'out');
    if (reply) await say('RUDY', reply, 'rudy');
  }
  return good;
}
