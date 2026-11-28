// Mission 1, played as Lucita: Time Served. Her last evening inside. See docs/storyboard.md, "Beat 1 (Lucita)".
//
// Pack up (three small jobs, the same verbs as Jase's repairs), then the phone. Her call decides what the
// house looks like tomorrow. Jase's half happens offscreen, on his $12 (shingles $8, grout $3, paint $9):
//   walk past it  -> he does what he can afford, porch and grout. The roof still leaks.
//   call Ma       -> Ma has her send him $10 "for food", and leans on him about the house: all three.
//   call Jase     -> he does exactly what she listed, roof and grout, and not the porch. He's hurt.
// Saves the same flags as Jase's Mission 1, plus f.call, so Mission 2 plays out the same way.

import { sfx } from '../audio/sfx.js';

const JOBS = {
  photo:   { label: 'Photo',    walk: 24 },
  cal:     { label: 'Calendar', walk: 52 },
  letters: { label: 'Letters',  walk: 108 },
};
const HOUSE = {   // what Jase gets done, by her call
  none: { roofFixed: false, grouted: true, porchPainted: true,  restoration: 66, spent: 12, ma: null },
  ma:   { roofFixed: true,  grouted: true, porchPainted: true,  restoration: 100, spent: 20, ma: 'lucita' },
  jase: { roofFixed: true,  grouted: true, porchPainted: false, restoration: 67, spent: 11, ma: null },
};

export default async function timeServed(game, radio) {
  const { ui, say, input, state, art } = game;
  const f = state.flags = { ...state.flags, start: 'lucita', call: null };
  let commissary = 11;

  const s = { lx: 80, bob: false, photo: true, letters: true, crossed: false, night: false, spots: [] };
  game.setScene((a, t) => {
    a.cell(s);
    a.sprite(a.LUCITA_JUMP, Math.round(s.lx), 192 - (s.bob && Math.floor(t * 8) % 2 ? 1 : 0));
    const pulse = 0.55 + 0.45 * Math.sin(t * 6);
    for (const [x, y] of s.spots) { a.g.globalAlpha = pulse; a.hotspot(x, y); a.g.globalAlpha = 1; }
  });
  const walkTo = async x => { s.bob = true; await game.tween(s, 'lx', x, Math.abs(x - s.lx) * 20, 'linear'); s.bob = false; };
  const hud = () => ui.hud({ hearts: state.hearts, money: commissary, time: '6:42 PM', minimap: false });
  const inner = (text, o) => say('', text, 'lucitaInner', { italic: true, ...o });

  // --- Cold open ---
  const scene = game.scene;
  game.setScene(a => a.R(0, 0, 180, 320, '#000'));
  sfx.play('drone');
  await ui.coldOpen('Port Mangrove Correctional. 1,094 days. One to go.');
  game.setScene(scene);
  ui.letterbox(true);
  await game.wait(700);
  sfx.play('card');
  await ui.card('Mission 1  ·  Port Mangrove Correctional', 'Time\nServed', 3400);
  ui.letterbox(false);
  await say('GUARD', 'Caminito. Lights out at ten. Pack your stuff.', 'guard');
  await say('LUCITA', "It's one bag, Earl.", 'lucita');
  hud();

  // --- Pack up ---
  ui.progress('Packed', 0);
  const left = new Set(Object.keys(JOBS));
  let pct = 0;
  while (left.size) {
    s.spots = [...left].map(k => art.CELL[k]);
    ui.tags([...left].map(k => ({ x: art.CELL[k][0], y: art.CELL[k][1], text: JOBS[k].label })));
    sfx.play('prompt');
    ui.prompt('TAP', 'Pack up');
    const key = await input.pick([...left].map(k => ({ key: k, x: art.CELL[k][0], y: art.CELL[k][1], r: 18 })));
    ui.prompt(null);
    ui.tags(null);
    left.delete(key);
    s.spots = [art.CELL[key]];
    sfx.play('click');
    await walkTo(JOBS[key].walk);

    if (key === 'photo') {
      const fill = ui.prompt('HOLD', 'Peel the photo off the wall');
      await input.hold(1500, p => fill(p));
      ui.prompt(null);
      s.photo = false;
      s.spots = [];
      await inner('The porch. Before it went gray.');
    } else if (key === 'letters') {
      const fill = ui.prompt('RAPID TAP', 'Stack his letters');
      await input.taps(8, p => { fill(p); sfx.play('click'); });
      ui.prompt(null);
      s.letters = false;
      s.spots = [];
      sfx.play('toast');
      ui.toast('Letters packed', '156 from Jase. 40 mention grout.', '#ff8fb1', 2600);
    } else {
      const fill = ui.prompt('SWIPE', 'Cross off the last day');
      await input.swipe(p => fill(p));
      ui.prompt(null);
      sfx.play('paint');
      s.crossed = true;
      s.spots = [];
      await inner('Done.');
    }
    pct = Math.min(100, pct + 34);
    ui.progress('Packed', pct);
    await game.wait(700);
  }
  ui.progress(false);

  // --- The phone ---
  await walkTo(80);
  await say('GUARD', "Phone's free, Caminito. Five minutes.", 'guard');
  ui.choices('The phone', [
    ['ma', 'Call his mother', 'Find out how things really are out there.'],
    ['jase', 'Call Jase', 'Make sure he’s fixing up the house.'],
    ['none', 'Walk past it', 'Tomorrow’s soon enough.'],
  ]);
  f.call = await input.pick();
  sfx.play('click');
  ui.choices(null);

  if (f.call === 'ma') {
    ui.dim(true, 0.35);
    ui.phone('Ma', 'calling…');
    sfx.play('ring'); await game.wait(1600);
    sfx.play('click');
    ui.phone('Ma', '00:01');
    await say('MA', 'Hello? Who is this?', 'ma');
    await say('LUCITA', "It's Lucita, Mrs. Duvalet.", 'lucita');
    await say('MA', 'Lucita! Baby! Are they feeding you in there?', 'ma');
    await say('LUCITA', "I'm out tomorrow. How is he? Really.", 'lucita');
    await say('MA', "Thin. He sounds thin on the phone. He says he's eating. He's not eating.", 'ma');
    await say('MA', "You send him ten dollars. For food. He won't take it from me. He'll take it from you.", 'ma');
    ui.phone(null);
    const fill = ui.prompt('HOLD', 'Send Jase $10 from commissary');
    await input.hold(900, p => fill(p));
    ui.prompt(null);
    commissary -= 10;
    hud();
    sfx.play('register');
    ui.toast('Sent $10 to Jase', 'Memo: "FOR FOOD. —L"', '#9be37a', 2400);
    await game.wait(1200);
    ui.phone('Ma', '03:12');
    await say('MA', "And that house. Don't you worry. I'll talk to him about that house.", 'ma');
    await say('LUCITA', "Don't tell him I called.", 'lucita');
    await say('MA', 'I would never.', 'ma');
    sfx.play('click');
    ui.phone(null);
    ui.dim(false);
  } else if (f.call === 'jase') {
    ui.dim(true, 0.35);
    ui.phone('Jase', 'calling…');
    sfx.play('ring'); await game.wait(1600);
    sfx.play('click');
    ui.phone('Jase', '00:01');
    await say('JASE', "Lucita? Is it— it's not tomorrow, is it?", 'jase');
    await say('LUCITA', 'Tomorrow. Is the house ready?', 'lucita');
    await say('JASE', "It's... getting there.", 'jase');
    await say('LUCITA', 'The roof, Jase. And the bathroom. You said you’d do the grout.', 'lucita');
    await say('JASE', "I'm doing the grout.", 'jase');
    await say('LUCITA', 'And the—', 'lucita', { hold: 300 });
    await say('JASE', 'I got it. Roof. Grout. I got it.', 'jase');
    await say('JASE', '...I gotta go.', 'jase');
    sfx.play('click');
    ui.phone(null);
    ui.dim(false);
    await inner('That went well.');
  } else {
    await walkTo(100);
    await say('GUARD', 'No calls?', 'guard');
    await say('LUCITA', 'He knows when.', 'lucita');
  }

  // --- Last night inside ---
  ui.hud(null);
  ui.letterbox(true);
  ui.dim(true, 1);
  await game.wait(900);
  s.night = true;
  s.lx = 86;
  ui.dim(false);
  sfx.play('drone');
  await game.wait(1200);
  if (f.call === 'ma') await inner("He's going to know I called.");
  else if (f.call === 'jase') await inner("He was trying. I know he was trying.");
  else await inner('One more night.');
  await inner('Three years. I wonder if the porch is still gray.');
  await game.wait(600);

  // --- Mission passed ---
  ui.letterbox(false);
  ui.dim(true, 0.45);
  sfx.play('passed');
  const fx2 = { none: 'Hidden effect logged.', ma: 'Sent $10 "for food"', jase: 'Jase: "I got it."' }[f.call];
  await ui.passed('MISSION PASSED', 'Time Served', 'Bag packed', fx2, () => input.tap());
  ui.dim(false);

  // Meanwhile, at the house
  const h = HOUSE[f.call];
  Object.assign(f, { roofFixed: h.roofFixed, grouted: h.grouted, porchPainted: h.porchPainted, restoration: h.restoration, ma: h.ma });
  state.money = 12 + (f.call === 'ma' ? 10 : 0) - h.spent;
  state.mission = 2;
  game.save();
}
