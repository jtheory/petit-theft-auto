// Collects every piece of player-facing text (dialogue, captions, choices, toasts, radio) into one
// Markdown file for review and translation: docs/text-review.md.
// Each line shows its source line number, the branch it's on (if any), and who says it.
// Usage (needs acorn + acorn-walk; the repo has no package.json, so install them somewhere temporary):
//   npm i --prefix /tmp/pta acorn acorn-walk && NODE_PATH=/tmp/pta/node_modules node tools/extract-text.js
const fs = require('fs');
const path = require('path');
const acorn = require('acorn');
const walk = require('acorn-walk');

const root = path.resolve(__dirname, '..');
const out = path.join(root, 'docs/text-review.md');

const FILES = [
  ['Front end (warning, loading tips, title, save screen)', 'app/game/main.js'],
  ['Shared UI', 'app/game/ui.js'],
  ['Mission 1: Where the Heart Is (as Jase)', 'app/missions/beat1.js'],
  ['Mission 1: Where the Heart Is (as Lucita)', 'app/missions/beat1-lucita.js'],
  ['Mission 2: Coming Home', 'app/missions/beat2.js'],
  ['Mission 3: Late Night Special', 'app/missions/beat3.js'],
  ['Date: Low Tide', 'app/missions/beat4.js'],
  ['Mission 4: Cash for Gold', 'app/missions/beat5.js'],
  ['Mission 5: In Deep Water', 'app/missions/beat6.js'],
  ['Mission 6: The Job', 'app/missions/beat7.js'],
  ['Finale: The Ending', 'app/missions/beat8.js'],
  ['Radio (stations, DJs, ads)', 'app/audio/stations.js'],
];

// Voice names tell a speaker line apart from other three-string tuples.
const VOICES = new Set();
for (const f of ['app/game/say.js', 'app/audio/stations.js']) {
  const src = fs.readFileSync(path.join(root, f), 'utf8');
  for (const m of src.matchAll(/^\s+(\w+):\s*\{\s*wave:/gm)) VOICES.add(m[1]);
}

// Calls whose string arguments are never shown to the player.
const SKIP_CALLEE = /^(sfx\.|playLoop$|radio\.|game\.(setScene|tween|wait)$|ui\.(hide|dim|letterbox)$|input\.|a\.|document\.|matchMedia$|addEventListener$|.*\.addEventListener$|.*classList\.|Error$|URLSearchParams$|params\.|.*\.(get|has|querySelector|closest|play|turnOn|tune|split|join|padStart|toLocaleString|test|includes|startsWith|replace|concat)$)/;
// Object properties that hold data, not text.
const SKIP_PROP = new Set(['notes', 'wave', 'bed', 'id', 'freq', 'band', 'song', 'ad', 'key', 'before', 'after', 'voice', 'href', 'src', 'type']);

const squash = s => s.replace(/\s+/g, ' ').trim();
const clip = (s, n = 90) => (s.length > n ? s.slice(0, n - 1) + '…' : s);

function html(s, blocks = false) {
  if (!blocks) s = s.replace(/\u0001/g, ' ');
  if (!/<[a-z\/]/i.test(s)) return s;
  if (blocks) s = s.replace(/<div[^>]*>/gi, '\u0001');
  return squash(s.replace(/<br\s*\/?>/gi, ' / ').replace(/<[^>]+>/g, ' ')
    .replace(/&rsquo;/g, '’').replace(/&lsquo;/g, '‘').replace(/&amp;/g, '&').replace(/&middot;/g, '·').replace(/&nbsp;/g, ' ').replace(/&[a-z]+;/g, ''))
    .replace(/ ([.,!?])/g, '$1');
}

// Real words left once the {placeholders} are gone (not just class names or punctuation).
let LOWER_IS_CLASSES = false;   // true while reading ui.js, where lowercase strings are CSS classes
const hasWords = s => {
  let rest = '', depth = 0;   // drop {placeholders}, nested ones too
  for (const ch of s) { if (ch === '{') depth++; else if (ch === '}') depth = Math.max(0, depth - 1); else if (!depth) rest += ch; }
  rest = rest.replace(/--[\w-]+/g, ' ').trim();
  // all-lowercase without punctuation is usually a class list, except in game text messages ("honestly goals")
  return /[A-Za-z]{2,}/.test(rest) && (!/^[a-z][a-z0-9_ -]*$/.test(rest) || (!LOWER_IS_CLASSES && /\s/.test(rest)));
};

function isTexty(s) {
  if (!/[A-Za-z]/.test(s)) return false;
  if (/^#[0-9a-f]{3,8}$/i.test(s) || /^rgba?\(/.test(s)) return false;          // colours
  if (/^[a-z][\w-]*$/.test(s) || /^[a-z]+[A-Z]\w*$/.test(s)) return false;       // keys, ids, classes
  if (/^[\w.\/-]+\.(js|png|html|css|json|webmanifest)$/.test(s)) return false;  // paths
  if (/[;{]/.test(s) && /:/.test(s) && !/[.!?]\s/.test(s)) return false;         // css
  if (/^\(.*\)$/.test(s) && /display-mode|pointer/.test(s)) return false;        // media queries
  return true;
}

function processFile(rel) {
  LOWER_IS_CLASSES = rel.endsWith('ui.js');
  const src = fs.readFileSync(path.join(root, rel), 'utf8');
  const comments = [];
  const ast = acorn.parse(src, { ecmaVersion: 'latest', sourceType: 'module', locations: true, onComment: comments });
  const code = n => src.slice(n.start, n.end);
  const lineOf = n => n.loc.start.line;

  const calleeName = c => (c.type === 'Identifier' ? c.name : c.type === 'MemberExpression' ? code(c) : '');

  // Turns a text expression into its variants: [{ cond, text }]
  function variants(n, cond = []) {
    if (!n) return [];
    switch (n.type) {
      case 'Literal': return typeof n.value === 'string' ? [{ cond, text: n.value }] : [{ cond, text: String(n.value) }];
      case 'TemplateLiteral': return [{ cond, text: template(n) }];
      case 'ConditionalExpression': {
        const t = clip(squash(code(n.test)), 60);
        return [...variants(n.consequent, [...cond, t]), ...variants(n.alternate, [...cond, `not ${t}`])];
      }
      case 'LogicalExpression':
        if (n.operator === '||' || n.operator === '??') return [...variants(n.left, cond), ...variants(n.right, [...cond, 'fallback'])];
        return variants(n.right, [...cond, clip(squash(code(n.left)), 60)]);
      case 'BinaryExpression':
        if (n.operator === '+') {
          const one = x => { const v = variants(x); return v.length === 1 ? v[0].text : `{${v.map(y => y.text).join(' / ')}}`; };
          return [{ cond, text: one(n.left) + one(n.right) }];
        }
        return [{ cond, text: `{${squash(code(n))}}` }];
      case 'MemberExpression': {
        // { a: 'x', b: 'y' }[key]
        if (n.object.type === 'ObjectExpression') {
          const k = clip(squash(code(n.property)), 40);
          return n.object.properties.flatMap(p => variants(p.value, [...cond, `${k} = ${p.key.name ?? p.key.value}`]));
        }
        return [{ cond, text: `{${squash(code(n))}}` }];
      }
      default: return [{ cond, text: `{${squash(code(n))}}` }];
    }
  }
  // A value inside markup: one string as is, several as {a / b / c}.
  function inline(x) {
    if (x.type === 'Identifier') return `{${x.name}}`;
    const v = variants(x).map(y => html(y.text));
    return v.length === 1 ? v[0] : `{${v.join(' / ')}}`;
  }
  function template(n) {
    let s = '';
    n.quasis.forEach((q, i) => {
      s += q.value.cooked;
      if (i < n.expressions.length) {
        const e = n.expressions[i];
        // a ternary of two strings inside a template: show both
        if (e.type === 'ConditionalExpression' && [e.consequent, e.alternate].every(x => x.type === 'Literal' || x.type === 'TemplateLiteral')) {
          s += `{${clip(squash(code(e.test)), 30)} ? "${html(variants(e.consequent)[0].text)}" : "${html(variants(e.alternate)[0].text)}"}`;
        } else if (e.type === 'TemplateLiteral' || e.type === 'CallExpression' && /map|join/.test(code(e))) {
          s += html(e.type === 'TemplateLiteral' ? template(e) : '{…}');
        } else if (e.type === 'CallExpression' && e.callee.type === 'Identifier' && e.arguments.length && e.arguments.every(x => x.type !== 'Identifier' || true)) {
          // helper(label, value) inside markup, e.g. a credits row: show "label: value"
          s += '\u0001' + e.arguments.map(x => inline(x)).join(': ') + ' ';
        } else if (/Conditional|Logical/.test(e.type) || e.type === 'MemberExpression' && e.object.type === 'ObjectExpression') {
          s += inline(e);
        } else s += `{${clip(squash(code(e)), 40)}}`;
      }
    });
    return s;
  }
  // Where a node sits: the branches around it, and the named helper it's in.
  function context(ancestors) {
    const parts = [];
    for (let i = 0; i < ancestors.length - 1; i++) {
      const a = ancestors[i], child = ancestors[i + 1];
      if (a.type === 'IfStatement') {
        const t = clip(squash(code(a.test)));
        if (child === a.consequent) parts.push(`if ${t}`);
        else if (child === a.alternate) parts.push(`not (${t})`);
      } else if (a.type === 'ConditionalExpression') {
        const t = clip(squash(code(a.test)), 60);
        if (child === a.consequent) parts.push(t);
        else if (child === a.alternate) parts.push(`not ${t}`);
      } else if (a.type === 'LogicalExpression' && child === a.right) {
        parts.push((a.operator === '&&' ? '' : 'not ') + clip(squash(code(a.left)), 60));
      } else if (a.type === 'SwitchCase' && a.test) {
        parts.push(`case ${clip(squash(code(a.test)), 40)}`);
      } else if (a.type === 'VariableDeclarator' && a.id.type === 'Identifier' && /Function|Arrow/.test(child.type) && child === a.init) {
        parts.push(`in ${a.id.name}()`);
      } else if (a.type === 'Property' && /Function|Arrow/.test(child.type) && child === a.value && a.key.name) {
        parts.push(`in ${a.key.name}()`);
      } else if (a.type === 'FunctionDeclaration' && a.id && ancestors[i - 1]?.type !== 'ExportDefaultDeclaration') {
        parts.push(`in ${a.id.name}()`);
      }
    }
    return parts.join(' › ');
  }

  const entries = [];
  const consumed = [];
  const inConsumed = n => consumed.some(([s, e]) => n.start >= s && n.end <= e);

  // Pass 1: speaker lines and UI calls.
  walk.fullAncestor(ast, (node, _st, ancestors) => {
    // speaker lines: say('WHO', 'text', 'voice'), line(...), ['WHO', 'text', 'voice'], ['WHO', 'voice', 'text']
    const tuple = node.type === 'CallExpression' ? node.arguments : node.type === 'ArrayExpression' ? node.elements : null;
    if (tuple && tuple.length >= 3 && !inConsumed(node)) {
      const isVoice = x => x && x.type === 'Literal' && VOICES.has(x.value);
      const isVoiceExpr = x => isVoice(x) || (x?.type === 'ConditionalExpression' && isVoice(x.consequent) && isVoice(x.alternate));
      let who, text, voice;
      if (isVoiceExpr(tuple[2])) [who, text, voice] = tuple;
      else if (isVoice(tuple[1]) && tuple.length === 3) [who, voice, text] = tuple;
      if (who && text && (who.type === 'Literal' || who.type === 'ConditionalExpression' || who.type === 'Identifier' || who.type === 'TemplateLiteral')) {
        const opts = tuple[3] && tuple[3].type === 'ObjectExpression' && tuple[3].properties.some(p => p.key?.name === 'italic');
        const whoText = who.type === 'Literal' ? who.value : who.type === 'ConditionalExpression'
          ? variants(who).map(v => v.text).join(' / ') : `{${code(who)}}`;
        entries.push({ pos: node.start, line: lineOf(node), ctx: context(ancestors), who: whoText || (opts || /Inner/.test(code(voice)) ? '(thinks)' : '(thinks)'),
          inner: /Inner/.test(code(voice)), v: variants(text) });
        consumed.push([node.start, node.end]);
        return;
      }
    }
    if (node.type === 'CallExpression' && !inConsumed(node)) {
      const name = calleeName(node.callee);
      const m = /(?:^|\.)(?:ui|this)\.(\w+)$/.exec(name);
      if (m && !/^(hide|dim|letterbox|hud|radioLive|clear)$/.test(m[1])) {
        let args = node.arguments;
        if (m[1] === 'el') args = args.slice(2);
        const parts = [];
        for (const a of args) {
          if (a.type === 'ArrowFunctionExpression' || a.type === 'FunctionExpression') continue;
          if (a.type === 'ArrayExpression') {
            // choices / thread / checklist: lists of [key, label, sub] or [who, text]
            for (const el of a.elements) {
              if (el?.type === 'ArrayExpression') {
                const strs = el.elements.filter(x => x && x.type !== 'Literal' || (x && typeof x.value === 'string' && isTexty(x.value)) || (x && m[1] === 'thread'));
                const shown = m[1] === 'thread' ? el.elements : strs;
                parts.push({ item: shown.map(x => variants(x).map(v => (v.cond.length ? `(${v.cond.join(', ')}) ` : '') + html(v.text)).join(' / ')) });
              } else if (el) parts.push({ item: [variants(el).map(v => html(v.text)).join(' / ')] });
            }
            continue;
          }
          if (a.type === 'ObjectExpression') continue;
          if (a.type === 'Literal' && (typeof a.value !== 'string' || !isTexty(a.value) && !/^(phone|toast|prompt)$/.test(m[1]))) continue;
          if (a.type === 'Literal' && /^#[0-9a-f]{3,8}$/i.test(a.value)) continue;
          if (a.type === 'Literal' && /^(left|right|top|bottom|center|high|low|mid)$/.test(a.value)) continue;
          if (a.type === 'Identifier' && /^(L|true|false|null)$/.test(a.name)) continue;
          if (a.type === 'MemberExpression' && /^(state\.|f\.)/.test(code(a))) continue;
          parts.push({ v: variants(a) });
        }
        const words = parts.some(p => p.item || p.v.some(v => hasWords(html(v.text))));
        if (parts.length && words) {
          entries.push({ pos: node.start, line: lineOf(node), ctx: context(ancestors), kind: m[1], parts });
          consumed.push([node.start, node.end]);
        }
      }
    }
  });

  // Pass 2: any other text.
  walk.fullAncestor(ast, (node, _st, ancestors) => {
    if (node.type !== 'Literal' && node.type !== 'TemplateLiteral') return;
    if (node.type === 'Literal' && typeof node.value !== 'string') return;
    if (inConsumed(node)) return;
    if (ancestors.slice(0, -1).some(a => a.type === 'TemplateLiteral' || /Import|Export(Named|All)/.test(a.type) && a.source)) return;
    const parent = ancestors[ancestors.length - 2];
    if (parent?.type === 'Property' && parent.key === node) return;
    if (parent?.type === 'Property' && SKIP_PROP.has(parent.key.name ?? parent.key.value)) return;
    if (parent?.type === 'MemberExpression' && parent.property === node) return;
    if (parent?.type === 'BinaryExpression' && /[=!]==?|in/.test(parent.operator)) return;
    if (parent?.type === 'SwitchCase') return;
    for (const a of ancestors) {
      if (a.type === 'CallExpression' && a !== node && SKIP_CALLEE.test(calleeName(a.callee)) && a.arguments.some(x => node.start >= x.start && node.end <= x.end)) return;
      if (a.type === 'CallExpression' && /(^|\.)el$/.test(calleeName(a.callee)) && a.arguments.slice(0, 2).some(x => node.start >= x.start && node.end <= x.end)) return;
      if (a.type === 'NewExpression' && a.arguments.some(x => node.start >= x.start && node.end <= x.end)) return;
    }
    const text = html(node.type === 'Literal' ? node.value : template(node));
    if (!isTexty(text) || !hasWords(text)) return;
    const key = parent?.type === 'Property' ? (parent.key.name ?? parent.key.value) : null;
    entries.push({ pos: node.start, line: lineOf(node), ctx: context(ancestors), key, v: [{ cond: [], text }] });
  });

  // Section markers: "// --- Cold open ---"
  for (const c of comments) {
    const m = c.type === 'Line' && /^\s*---\s*(.+?)\s*-*\s*$/.exec(c.value);
    if (m) entries.push({ pos: c.start, heading: m[1].replace(/^-+\s*/, '').replace(/\s*-+$/, '') });
  }
  entries.sort((a, b) => a.pos - b.pos);
  const header = comments.filter(c => c.type === 'Line' && c.loc.start.line < (ast.body[0]?.loc.start.line ?? 1)).map(c => c.value.trim());
  return { entries, header };
}

const q = s => `“${String(s).replace(/\n/g, ' / ').replace(/\u0001/g, ' ')}”`;
const condTag = c => (c.length ? `*(${c.join(', ')})* ` : '');

function render(rel, title) {
  const { entries, header } = processFile(rel);
  let md = `\n## ${title}\n\n<sub>\`${rel}\`</sub>\n\n`;
  if (header.length) md += header.map(h => `> ${h || ' '}`).join('\n') + '\n\n';
  for (const e of entries) {
    if (e.heading) { md += `\n#### ${e.heading}\n\n`; continue; }
    const ln = `\`${String(e.line).padStart(3)}\``;
    const ctx = e.ctx ? ` <sub>⟨${e.ctx.replace(/[<>|]/g, c => ({ '<': '‹', '>': '›', '|': '¦' }[c]))}⟩</sub>` : '';
    if (e.who !== undefined) {
      const who = e.inner ? `*${e.who ? e.who + ', ' : ''}thinking:*` : `**${e.who}:**`;
      if (e.v.length === 1) md += `- ${ln} ${who} ${e.inner ? '*' + q(e.v[0].text) + '*' : q(e.v[0].text)}${ctx}\n`;
      else {
        md += `- ${ln} ${who}${ctx}\n`;
        for (const v of e.v) md += `    - ${condTag(v.cond)}${q(v.text)}\n`;
      }
    } else if (e.kind) {
      const flat = e.parts.filter(p => p.v);
      const items = e.parts.filter(p => p.item);
      if (e.kind === 'el' && flat.length === 1 && flat[0].v.length === 1) {
        // a block of markup: one sub-line per <div>
        const lines = html(flat[0].v[0].text, true).split('\u0001').map(x => x.trim().replace(/ ([.,!?:])/g, '$1')).filter(x => hasWords(x) || /"/.test(x));
        if (lines.length > 2) {
          md += `- ${ln} [screen]${ctx}\n` + lines.map(x => `    - ${x}\n`).join('');
          continue;
        }
      }
      const vs = flat.map(p => p.v.length === 1 && !p.v[0].cond.length ? q(html(p.v[0].text)) : p.v.map(v => condTag(v.cond) + q(html(v.text))).join(' / '));
      md += `- ${ln} [${e.kind}] ${vs.join(' — ')}${ctx}\n`;
      for (const it of items) md += `    - ${it.item.map(x => x).join(' — ')}\n`;
    } else {
      md += `- ${ln} ${e.key ? `${e.key}: ` : ''}${q(e.v[0].text)}${ctx}\n`;
    }
  }
  return md;
}

let md = `# Petit Theft Auto: all player-facing text

Generated by \`node tools/extract-text.js\` from the game source; regenerate after edits. For review and tuning before the French translation.

How to read it:
- \`123\` is the line number in the source file.
- **WHO:** is a spoken line (subtitle + babble voice). *Thinking* lines are inner monologue, shown in italics.
- [card], [toast], [choices], [prompt], [phone], [thread], [passed] etc. are on-screen UI: title cards, notifications, choice menus, button prompts, phone calls, text threads, mission results.
- <sub>⟨…⟩</sub> is when the line plays: the branch conditions around it, from the code. \`L\` means you're playing as Lucita; \`f.\` and \`state.flags\` are choices remembered from earlier.
- \`{…}\` is a value filled in at runtime (money, names, counts).
- Sections (####) follow the scene markers in each mission script.
`;
md += '\n**Contents:** ' + FILES.map(([t]) => `[${t}](#${t.toLowerCase().replace(/[^a-z0-9 -]/g, '').replace(/ /g, '-')})`).join(' · ') + '\n';
for (const [title, rel] of FILES) md += render(rel, title);
fs.writeFileSync(out, md);
console.log(`wrote ${path.relative(root, out)} (${md.split('\n').length} lines)`);
