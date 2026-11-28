// Mission 2: Coming Home. Jase picks Lucita up on release day.
// See docs/storyboard.md, Beat 2.
//
// Pays off Mission 1:
//   roofFixed = false  -> it's raining; put a pot out (and she sees it later)
//   ma = 'ignored'     -> another voicemail
//   porchPainted       -> "You remembered." and the first heart. Without it: "It's still standing." No heart.
// New: the drive. HOLD to drive, SWIPE to change station. If you never touch the radio, Lucita puts on
// The Gator. Change away from her pick twice and she turns the radio off (f.drive.radioOff).
// As Lucita (state.lead): she walks out (HOLD), he's waiting with the car and opens her door. On the drive he
// drives and you work the radio; he comments, and if you leave it alone he puts on Smooth Seniors ("Merle kept
// me company"). Unlike her, he never overrides your pick (f.drive.jasePicked). The porch is the same.

import { sfx } from '../audio/sfx.js';
import { makeChatter } from '../game/say.js';

export const LEVEL_NAMES = ["It's Been a While", 'Complicated', 'Seeing Where It Goes', 'Pretty Serious', 'All In'];

const REACTIONS = {
  neon:    [['LUCITA', 'Fine. The sunset one.', 'lucita']],
  gator:   [['LUCITA', '...Fine.', 'lucita']],
  seniors: [['LUCITA', 'Are we old now? Is that what happened?', 'lucita']],
  viral:   [['LUCITA', 'Absolutely not.', 'lucita']],
  talk:    [['LUCITA', 'No news. Not today.', 'lucita']],
};

export default async function comingHome(game, radio) {
  const { ui, say, input, state, art } = game;
  const f = state.flags;
  const houseState = () => ({ roof: f.roofFixed ? 1 : 0, porch: f.porchPainted ? 1 : 0, lit: false, boarded: !f.grouted, patched: !!f.grouted });

  const L = state.lead === 'lucita';
  const walk = async (obj, key, to, k = 18) => { obj.bob = true; await game.tween(obj, key, to, Math.abs(to - obj[key]) * k, 'linear'); obj.bob = false; };
  let fill;
  if (L) await releaseAsLucita();
  else {
    // ---------------- Morning ----------------
    const m = { raining: !f.roofFixed, potOut: false, jx: 120, bob: false, gull: -20 };
    const morning = (a, t) => {
      a.sky(132);
      if (!m.raining && m.gull > -20 && m.gull < 200) a.R(Math.round(m.gull), 64 + Math.round(Math.sin(t * 3) * 3), 5, 1, '#2a1b2d');
      a.ground();
      a.house(houseState());
      a.palm(10, 214); a.palm(166, 206);
      if (m.potOut) a.pot(102, 190, t);
      a.convertible(84, 286);
      a.sprite(a.JASE, Math.round(m.jx), 214 - (m.bob && Math.floor(t * 8) % 2 ? 1 : 0));
      if (m.raining) a.rain(t);
      if (m.spot) { a.g.globalAlpha = 0.55 + 0.45 * Math.sin(t * 6); a.hotspot(...m.spot); a.g.globalAlpha = 1; }
    };

    game.setScene(a => a.R(0, 0, 180, 320, '#000'));
    await ui.coldOpen('Release day.', 2600);
    game.setScene(morning);

    if (m.raining) {
      sfx.play('rain');
      const rainTimer = setInterval(() => sfx.play('rain'), 6000);
      await game.wait(1200);
      await say('', 'It rained in the night. It rained inside, too.', 'jaseInner', { italic: true });
      m.spot = [104, 186];
      ui.prompt('TAP', 'Put out a pot');
      await input.pick([{ key: 'pot', x: 104, y: 186, r: 26 }]);
      ui.prompt(null);
      m.spot = null;
      await walk(m, 'jx', 96);
      m.potOut = true;
      sfx.play('drip');
      const drips = setInterval(() => sfx.play('drip'), 900);
      ui.toast('Pot deployed', 'Leak contained. Mostly.', '#5ad1ff');
      await game.wait(2200);
      clearInterval(drips);
      clearInterval(rainTimer);
      m.raining = false;
    } else {
      sfx.play('seagull');
      game.tween(m, 'gull', 200, 6000, 'linear');
      await game.wait(1600);
  }

  if (f.ma === 'ignored') {
    sfx.play('textPing');
    ui.dim(true, 0.3);
    ui.phone('Ma', 'voicemail');
    await game.wait(400);
    await say('MA', "You didn't call me back. I'm not mad. I'm calling your aunt.", 'ma');
    ui.phone(null);
    ui.dim(false);
    await game.wait(400);
  } else if (f.ma === 'lucita') {   // Lucita called her from inside (Mission 1 as Lucita)
    sfx.play('textPing');
    ui.toast('Ma', 'LUCITA CALLED ME!! sent u $10. buy a vegetable', '#9be37a', 2800);
    await game.wait(2800);
  } else if (f.ma === 'honest') {
    sfx.play('textPing');
    ui.toast('Ma', 'did u buy a vegetable', '#9be37a');
    await game.wait(2000);
  }

  await walk(m, 'jx', 118);
  fill = ui.prompt('HOLD', 'Start the car');
  await input.hold(800, p => fill(p));
  ui.prompt(null);
  sfx.play('engine');
  ui.dim(true, 1);
  await game.wait(1400);

  // ---------------- Release ----------------
  const r = { ly: 180, lvis: false, gate: false, bob: false };
  game.setScene(a => {
    a.daySky(); a.prison();
    if (r.gate) { a.R(72, 160, 48, 46, '#26272c'); a.R(72, 160, 48, 2, '#1a1b1f'); }
    a.convertible(70, 290);
    a.sprite(a.JASE, 40, 252);
    if (r.lvis) {
      const y = Math.round(r.ly) - (r.bob && Math.floor(game.t * 7) % 2 ? 1 : 0);
      a.sprite(a.LUCITA_JUMP, 88, y);
      a.sprite(a.BAG, 106, y + 16);
    }
  });
  ui.letterbox(true);
  ui.dim(false);
  await game.wait(800);
  sfx.play('gateBuzz');
  await game.wait(900);
  r.gate = true;
  r.lvis = true;
  walk(r, 'ly', 214, 90);
  sfx.play('card');
  await ui.card('Mission 2  ·  Release Day', 'Coming\nHome', 3400);
  ui.letterbox(false);
  await game.wait(600);
  await say('LUCITA', "You kept your father's car.", 'lucita');
  await say('JASE', 'It kept me.', 'jase');
  fill = ui.prompt('HOLD', 'Open her door');
  await input.hold(700, p => fill(p));
  ui.prompt(null);
  sfx.play('carDoor');
  f.openedDoor = true;
  await game.wait(600);
  ui.dim(true, 1);
  await game.wait(700);

  }

  // ---------------- The drive ----------------
  if (L) await driveAsLucita();
  else {
    const d = { dist: 0, speed: 0, scroll: 0, holding: false };
    game.setScene((a, t, dt) => {
      a.causeway(d.scroll, 112 + Math.round(d.dist * 30));
      a.convertible(46, 258 + (d.speed > 0.2 && Math.floor(t * 10) % 2 ? 1 : 0), true);
    });
    ui.dim(false);
    ui.hud({ hearts: state.hearts, money: state.money, time: '4:18 PM' });
    await radio.turnOn('neon', { segment: 0, quiet: true });
    radio.volume(0.8, 0.5);
    ui.prompt('HOLD', 'Drive   ·   Swipe: radio');

    // The radio is a small negotiation. Leave it alone and Lucita puts on The Gator ("I missed this one").
    // Change away from her pick once and she puts it back; do it again and the radio goes off for good.
    // Viral and Talk get vetoed on sight.
    const chat = makeChatter(say), lines = chat.lines;
    let touchedRadio = false, lucitaPicked = false, lucitaWaiting = false, overrides = 0, radioOff = false, swipes = 0;
    const reacted = new Set(['neon']);
    // She's patient with ads, up to a point: she lets one play most of the way through, then changes it.
    let driving = true;
    const patience = () => new Promise(resolve => {
      const t0 = performance.now();
      const check = () => {
        const st = radio.status();
        if (!driving || st.kind !== 'ad' || st.elapsed / st.dur > 0.8 || performance.now() - t0 > 14000) return resolve();
        requestAnimationFrame(check);
      };
      check();
    });
    const lucitaTunes = async id => {
      await patience();
      if (radioOff || !radio.on) return;
      reacted.add(id); radio.tune(id); ui.toast('Lucita changed the station.', '', '#ff8fb1', 2000);
    };
    const onStation = () => {
      const id = radio.stations[radio.index].id;
      if (lucitaPicked && id !== 'gator') {
        overrides++;
        if (overrides === 1) {
          lines([['LUCITA', 'I was listening to that.', 'lucita']]).then(() => { if (!radioOff) lucitaTunes('gator'); });
        } else {
          radioOff = true;
          lines([['LUCITA', 'Okay. No radio.', 'lucita']]).then(() => {
            radio.volume(0, 0.3);
            setTimeout(() => radio.turnOff(), 350);
            ui.toast('Lucita turned off the radio.', '', '#ff8fb1', 2400);
          });
        }
        return;
      }
      if (swipes === 6) lines([['LUCITA', 'Pick one, Jase. Por favor.', 'lucita']]);
      if (!reacted.has(id)) {
        reacted.add(id);
        lines(REACTIONS[id]).then(() => {
          if ((id === 'viral' || id === 'talk') && !radioOff && radio.stations[radio.index].id === id) return lucitaTunes(lucitaPicked ? 'gator' : 'neon');
        });
      }
    };

    input.waiter = {
      down() { d.holding = true; },
      up(g) {
        d.holding = false;
        if (radioOff) return;
        if (Math.abs(g.dx) > 50 && Math.abs(g.dx) > Math.abs(g.dy)) {
          touchedRadio = true;
          swipes++;
          g.dx < 0 ? radio.next() : radio.prev();
          onStation();
        }
      },
      move() {},
      done() {},
    };

    const DRIVE_SECS = 24;
    let saidClassic = false;
    await new Promise(resolve => {
      let last = performance.now();
      const step = now => {
        const dt = Math.min(0.05, (now - last) / 1000); last = now;
        const target = d.holding ? 1 : 0;
        d.speed += (target - d.speed) * Math.min(1, dt * 1.8);
        d.dist = Math.min(1, d.dist + (d.speed * dt) / DRIVE_SECS);
        d.scroll += d.speed * dt * 70;
        ui.progress('Home', d.dist * 100, 'left');
        const rs = radio.status();
        ui.radioLive(rs);
        // only when a song is actually playing (not an ad, not the DJ)
        if (!saidClassic && d.dist > 0.3 && d.dist < 0.6 && rs.on && rs.kind === 'song') {
          saidClassic = true;
          lines([['LUCITA', "Three years and they're still playing this song.", 'lucita'], ['JASE', "It's a classic.", 'jase']]);
        }
        if (!touchedRadio && !lucitaWaiting && d.dist > 0.62) {
          lucitaWaiting = true;
          chat.after(speak => {
            if (touchedRadio) return;   // you got there first
            lucitaPicked = true;
            return lucitaTunes('gator').then(() => speak('LUCITA', 'This one. I missed this one.', 'lucita'));
          });
        }
        if (d.dist >= 1) return resolve();
        requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });
    input.waiter = null;
    driving = false;
    ui.prompt(null);
    await chat.idle();
    ui.progress(false);
    ui.radio(null);
    f.drive = { touchedRadio, station: radioOff ? 'off' : radio.stations[radio.index].id, lucitaPicked, radioOff };

  }

  // ---------------- The porch ----------------
  ui.hud(null);
  ui.dim(true, 1);
  radio.volume(0, 1.5);
  setTimeout(() => radio.turnOff(), 1600);
  await game.wait(800);
  const h = { lx: 60, jx: 132, bob: false, heartY: null };
  game.setScene((a, t) => {
    a.sky(168); a.ground(); a.house({ ...houseState(), lit: true });
    a.palm(10, 214); a.palm(166, 206);
    if (!f.roofFixed) a.pot(102, 190, t);
    a.convertible(84, 286);
    a.sprite(a.LUCITA_JUMP, Math.round(h.lx), 216 - (h.bob && Math.floor(t * 7) % 2 ? 1 : 0));
    a.sprite(a.JASE, Math.round(h.jx), 214);
    if (h.heartY !== null) a.pixelHeart(98, Math.round(h.heartY));
  });
  ui.dim(false);
  ui.letterbox(true);
  await walk(h, 'lx', 84, 40);
  await game.wait(900);
  if (f.porchPainted) {
    await say('LUCITA', '...You painted the porch.', 'lucita');
    await game.wait(1800);
    await say('LUCITA', 'Jase. You remembered.', 'lucita');
  } else {
    await say('LUCITA', "...It's still standing.", 'lucita');
    if (f.call === 'jase') {   // she called to check on the roof and the grout; he did exactly that
      await say('JASE', 'Roof and grout. Like you said.', 'jase');
      await say('LUCITA', '...Yeah. Like I said.', 'lucita');
    }
  }
  if (!f.roofFixed) {
    await say('LUCITA', 'Is that a pot?', 'lucita');
    await say('JASE', "It's temporary.", 'jase');
    await say('LUCITA', 'Since when?', 'lucita');
    await say('JASE', 'March.', 'jase');
  }
  ui.letterbox(false);
  ui.hud({ hearts: state.hearts, money: state.money, time: '7:03 PM' });
  await walk(h, 'jx', 104);
  if (f.ma === 'lucita') {   // she called Ma from inside; Ma did not keep it to herself
    await say('JASE', 'My mother says you called her.', 'jase');
    await say('LUCITA', 'She said she would never.', 'lucita');
  }
  fill = ui.prompt('HOLD', L ? 'Take his hand' : 'Take her hand');
  await input.hold(900, p => fill(p));
  ui.prompt(null);

  if (f.porchPainted) {
    state.hearts = Math.min(4, state.hearts + 1);
    h.heartY = 206;
    game.tween(h, 'heartY', 190, 1400, 'out');
    sfx.play('heartUp');
    ui.hud({ hearts: state.hearts, money: state.money, time: '7:03 PM' });
    ui.toast('Relationship ↑', 'Lucita noticed the effort.', '#ff5d8f');
  } else {
    sfx.play('toast');
    ui.toast('Relationship unchanged', "She let you. She's thinking about it.", '#aaaaaa');
  }
  await game.wait(2800);

  // ---------------- Mission passed ----------------
  ui.hud(null);
  ui.dim(true, 0.45);
  sfx.play('passed');
  await ui.passed('MISSION PASSED', 'Coming Home', `Relationship: Level ${state.hearts}`, `"${LEVEL_NAMES[state.hearts]}"`, () => input.tap());
  ui.dim(false);
  state.mission = 3;
  game.save();

  // ---------------- As Lucita: walking out ----------------
  async function releaseAsLucita() {
    game.setScene(a => a.R(0, 0, 180, 320, '#000'));
    await ui.coldOpen('Release day.', 2600);
    const r = { ly: 180, lvis: false, gate: false, bob: false };
    game.setScene(a => {
      a.daySky(); a.prison();
      if (r.gate) { a.R(72, 160, 48, 46, '#26272c'); a.R(72, 160, 48, 2, '#1a1b1f'); }
      a.convertible(70, 290);
      a.sprite(a.JASE, 40, 252);
      if (r.lvis) {
        const y = Math.round(r.ly) - (r.bob && Math.floor(game.t * 7) % 2 ? 1 : 0);
        a.sprite(a.LUCITA_JUMP, 88, y);
        a.sprite(a.BAG, 106, y + 16);
      }
    });
    ui.letterbox(true);
    await game.wait(800);
    await say('GUARD', 'Caminito. Try not to come back.', 'guard');
    sfx.play('gateBuzz');
    await game.wait(900);
    r.gate = true;
    r.lvis = true;
    sfx.play('card');
    await ui.card('Mission 2  ·  Release Day', 'Coming\nHome', 3400);
    ui.letterbox(false);
    // every step of the way out is yours
    const out = ui.prompt('HOLD', 'Walk out');
    await input.hold(2400, p => { out(p); r.bob = p < 1; r.ly = 180 + p * 34; });
    r.bob = false;
    ui.prompt(null);
    await game.wait(500);
    await say('LUCITA', "You kept your father's car.", 'lucita');
    await say('JASE', 'It kept me.', 'jase');
    sfx.play('carDoor');
    f.openedDoor = true;
    ui.toast('He opened your door', '', '#ff8fb1', 1600);
    await game.wait(900);
    fill = ui.prompt('HOLD', 'Get in');
    await input.hold(700, p => fill(p));
    ui.prompt(null);
    ui.dim(true, 1);
    await game.wait(700);
  }

  // ---------------- As Lucita: the drive (he drives, you have the radio) ----------------
  async function driveAsLucita() {
    const JASE_SAYS = {
      neon:    [['JASE', "The sunset one. Good.", 'jase']],
      gator:   [['JASE', 'You loved this one.', 'jase']],
      seniors: [['JASE', 'Merle kept me company. Three years of Merle.', 'jase']],
      viral:   [['JASE', '...Okay, maybe not this.', 'jase']],
      talk:    [['JASE', 'No news. Not today.', 'jase']],
    };
    const d = { dist: 0, scroll: 0 };
    game.setScene((a, t) => {
      a.causeway(d.scroll, 112 + Math.round(d.dist * 30));
      a.convertible(46, 258 + (Math.floor(t * 10) % 2 ? 1 : 0), true);
    });
    ui.dim(false);
    ui.hud({ hearts: state.hearts, money: state.money, time: '4:18 PM' });
    await radio.turnOn('neon', { segment: 0, quiet: true });
    radio.volume(0.8, 0.5);
    ui.prompt('SWIPE', 'Change the station');
    setTimeout(() => ui.prompt(null), 3500);
    const chat = makeChatter(say), lines = chat.lines;
    const reacted = new Set(['neon']);
    let touchedRadio = false, jasePicked = false, swipes = 0, saidClassic = false, jaseWaiting = false;
    input.waiter = {
      down() {}, move() {}, done() {},
      up(g) {
        if (Math.abs(g.dx) < 50 || Math.abs(g.dx) < Math.abs(g.dy)) return;
        touchedRadio = true;
        swipes++;
        g.dx < 0 ? radio.next() : radio.prev();
        const id = radio.stations[radio.index].id;
        if (jasePicked && id !== 'seniors' && !reacted.has('override')) { reacted.add('override'); lines([['JASE', 'Yeah. Okay. Your pick.', 'jase']]); }
        else if (swipes === 6) lines([['JASE', "Take your time. We've got all the way home.", 'jase']]);
        else if (!reacted.has(id)) { reacted.add(id); lines(JASE_SAYS[id]); }
      },
    };
    const DRIVE_SECS = 24;
    await new Promise(resolve => {
      let last = performance.now();
      const step = now => {
        const dt = Math.min(0.05, (now - last) / 1000); last = now;
        d.dist = Math.min(1, d.dist + dt / DRIVE_SECS);
        d.scroll += dt * 70;
        ui.progress('Home', d.dist * 100, 'left');
        const rs = radio.status();
        ui.radioLive(rs);
        if (!saidClassic && d.dist > 0.3 && d.dist < 0.6 && rs.on && rs.kind === 'song') {
          saidClassic = true;
          lines([['LUCITA', "Three years and they're still playing this song.", 'lucita'], ['JASE', "It's a classic.", 'jase']]);
        }
        // leave it alone and he puts on his station (once he's not talking over an ad)
        if (!touchedRadio && !jaseWaiting && d.dist > 0.62 && (rs.kind !== 'ad' || rs.elapsed / rs.dur > 0.8)) {
          jaseWaiting = true;
          chat.after(speak => {
            if (touchedRadio) return;
            jasePicked = true;
            reacted.add('seniors');
            radio.tune('seniors');
            ui.toast('Jase changed the station.', '', '#5ad1ff', 2000);
            return speak('JASE', 'Merle kept me company. Three years of Merle.', 'jase');
          });
        }
        if (d.dist >= 1) return resolve();
        requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });
    input.waiter = null;
    ui.prompt(null);
    await chat.idle();
    ui.progress(false);
    ui.radio(null);
    f.drive = { touchedRadio, station: radio.stations[radio.index].id, lucitaPicked: false, radioOff: false, jasePicked };
  }
}
