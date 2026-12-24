import type { CodeKit, Editor, Term } from './CodeKit';
import type { Owner } from './KitModule';
import type { CodeUi } from './CodeUi';
import {
  ACTIONS, APP_H, APP_W, CODEX_CHANGES, CODEX_STEP, DRAWBACKS, EDIT_MS, EFFECTS, IF_MAX, MOD_NAMES, MOD_SLOTS,
  STATS, TRIGGERS, actionDef, drawbackDef, effectDef, modCooldown, triggerDef,
} from './CodeDefs';
import { CD, drawCodeLines } from './CodeVisuals';

/**
 * Code's app screens, laid out fresh every frame into a `CodeUi`: the idle terminal (a scrolling
 * log and the running If statements), If[] (Scratch-like blocks), the Codex (the enemy's abilities
 * and their stat arrows) and the screen-wide Mod Editor. Buttons call straight back into the kit.
 */

type Col = (c: number) => number;

/** The terminal's chrome: translucent glass, a title bar, and a modifier tag. */
function frame(ui: CodeUi, kit: CodeKit, owner: Owner, term: Term, title: string, col: Col, red = false): void {
  const x = term.x - term.w / 2, y = term.y - term.h / 2;
  const edge = col(red ? CD.red : CD.green);
  ui.box(x, y, term.w, term.h, CD.screen, 0.55, edge, 0.9, 1.5);
  ui.box(x, y, term.w, 12, red ? 0x3a0008 : col(0x0b3a1a), 0.8);
  for (let i = 0; i < 3; i++) {
    ui.g.fillStyle([0xff5f56, 0xffbd2e, 0x27c93f][i], 0.9);
    ui.g.fillCircle(x + 6 + i * 7, y + 6, 2.2);
  }
  const s = kit.side(owner);
  const tag = ui.text(x + term.w - 4, y + 6, `[${MOD_NAMES[s.mod]}]`, { size: 7, color: CD.amber, ox: 1, oy: 0.5 });
  ui.text(x + 28, y + 6, title, { size: 8, color: col(CD.greenLit), oy: 0.5, maxW: Math.max(20, term.w - 28 - tag.width - 10) });
  // Scanlines.
  ui.g.fillStyle(0x000000, 0.12);
  for (let yy = y + 13; yy < y + term.h; yy += 3) ui.g.fillRect(x + 1, yy, term.w - 2, 1);
  const boom = (kit.now - term.boomAt) / 300;
  if (boom >= 0 && boom < 1) ui.box(x, y, term.w, term.h, CD.white, 0.35 * (1 - boom));
}

function crash(ui: CodeUi, kit: CodeKit, term: Term): boolean {
  const k = (kit.now - term.crashAt) / 900;
  if (k < 0 || k >= 1) return false;
  const x = term.x - term.w / 2, y = term.y - term.h / 2;
  ui.box(x, y, term.w, term.h, 0x2a0006, 0.8 * (1 - k * 0.5), CD.red, 1, 2);
  for (let i = 0; i < 6; i++) {
    const yy = y + ((i * 37 + kit.now * 0.2) % term.h);
    ui.box(x, yy, term.w, 2 + (i % 3), CD.red, 0.35);
  }
  ui.text(term.x, term.y - 6, 'FATAL ERROR', { size: 11, color: CD.redLit, ox: 0.5, oy: 0.5, bold: true });
  ui.text(term.x, term.y + 8, 'codex.exe has stopped', { size: 8, color: CD.redLit, ox: 0.5, oy: 0.5 });
  return true;
}

export function drawTerminalIdle(ui: CodeUi, kit: CodeKit, owner: Owner, term: Term, col: Col): void {
  frame(ui, kit, owner, term, 'term://code', col);
  if (crash(ui, kit, term)) return;
  const s = kit.side(owner);
  const x = term.x - term.w / 2, y = term.y - term.h / 2;
  const ifH = s.ifs.length * 9;
  const rows = Math.max(1, Math.floor((term.h - 18 - ifH) / 9));
  const lines = term.log.slice(-rows);
  lines.forEach((l, i) => ui.text(x + 4, y + 15 + i * 9, l.length > 30 ? `${l.slice(0, 29)}…` : l, { size: 7, color: col(CD.green), alpha: 0.55 + 0.45 * ((i + 1) / lines.length) }));
  if (Math.floor(kit.now / 400) % 2) ui.box(x + 4, y + 15 + lines.length * 9, 5, 7, col(CD.green), 0.8);
  s.ifs.forEach((st, i) => {
    const flash = Math.max(0, 1 - (kit.now - st.flashAt) / 400);
    const yy = y + term.h - 4 - (s.ifs.length - i) * 9;
    if (flash > 0) ui.box(x + 2, yy - 1, term.w - 4, 9, col(CD.green), 0.3 * flash);
    const code = kit.stmtCode(st, owner);
    ui.text(x + 4, yy, code.length > 32 ? `${code.slice(0, 31)}…` : code, { size: 7, color: flash > 0 ? CD.white : CD.amber });
  });
}

/** Another fighter's app (a replica's, a bot's): only "running", no buttons. */
function busy(ui: CodeUi, kit: CodeKit, owner: Owner, term: Term, title: string, col: Col): void {
  frame(ui, kit, owner, term, title, col);
  const x = term.x - term.w / 2, y = term.y - term.h / 2;
  drawCodeLines(ui.g, x + 4, y + 16, term.w - 8, term.h - 20, title.length * 7, kit.now / 300, 0.8, col, 6);
}

function appBox(term: Term): { x: number; y: number; ready: boolean } {
  return { x: term.x - APP_W / 2, y: term.y - APP_H / 2, ready: term.w > APP_W * 0.92 && term.h > APP_H * 0.92 };
}

export function drawIfApp(ui: CodeUi, kit: CodeKit, owner: Owner, term: Term, interactive: boolean, col: Col): void {
  if (!interactive) { busy(ui, kit, owner, term, 'if[].exe', col); return; }
  frame(ui, kit, owner, term, 'if[].exe — block editor', col);
  const { x: x0, y: y0, ready } = appBox(term);
  if (!ready) return;
  const s = kit.side(owner);
  const d = s.draft;
  if (!d) return;
  // Slot tabs.
  const max = kit.ifMax(owner);
  for (let i = 0; i < max; i++) {
    const usable = i <= s.ifs.length;
    const sel = d.slot === i;
    const filled = i < s.ifs.length;
    const label = `#${i + 1}${filled ? '' : ' +'}`;
    if (usable) ui.button(x0 + 6 + i * 44, y0 + 15, 40, 12, label, () => kit.loadDraft(owner, i), {
      fill: sel ? 0x1f7a3d : 0x0b2a14, stroke: sel ? CD.greenLit : CD.greenDim, size: 8, bold: sel,
    });
    else ui.box(x0 + 6 + i * 44, y0 + 15, 40, 12, 0x111111, 0.6, 0x333333);
  }
  if (max <= 3) ui.text(x0 + APP_W - 6, y0 + 21, 'click a block to add it', { size: 7, color: CD.greenDim, ox: 1, oy: 0.5, maxW: APP_W - 6 - 142 - 6 });
  // The script.
  ui.box(x0 + 4, y0 + 30, APP_W - 8, 46, 0x0d1a12, 0.9, CD.greenDim, 0.6);
  const trig = d.trig ? triggerDef(d.trig) : null;
  ui.block(x0 + 8, y0 + 33, 150, 13, `if ( ${trig ? trig.name : '______'} )`, 0xffab19, null, !trig);
  for (let i = 0; i < 2; i++) {
    const e = d.fx[i];
    if (e) {
      const ed = kit.fxDef(owner, e);
      ui.block(x0 + 20, y0 + 48 + i * 13, 138, 12, `${ed.name}  ✕`, ed.color, () => kit.draftRemoveEffect(owner, i));
    } else {
      ui.block(x0 + 20, y0 + 48 + i * 13, 138, 12, i === 0 ? 'then … (an effect)' : 'and … (optional)', 0x4c97ff, null, true);
    }
  }
  const preview = trig && d.fx.length ? `if(${trig.code}){\n  ${d.fx.map((e) => kit.fxDef(owner, e).code).join(';\n  ')};\n}` : '// pick a trigger\n// and an effect';
  ui.text(x0 + 166, y0 + 33, preview, { size: 7, color: CD.green, maxW: APP_W - 166 - 8 });
  // Palettes.
  ui.text(x0 + 6, y0 + 80, 'when', { size: 8, color: 0xffab19, bold: true });
  TRIGGERS.forEach((t, i) => {
    const c = i % 2, r = Math.floor(i / 2);
    ui.block(x0 + 6 + c * 66, y0 + 91 + r * 15, 63, 13, t.name, t.color, () => kit.draftTrigger(owner, t.id), d.trig === t.id);
  });
  ui.text(x0 + 142, y0 + 80, 'do', { size: 8, color: 0x4c97ff, bold: true });
  EFFECTS.forEach((e, i) => {
    const c = i % 2, r = Math.floor(i / 2);
    ui.block(x0 + 142 + c * 67, y0 + 91 + r * 15, 64, 13, kit.fxDef(owner, e.id).name, e.color, () => kit.draftEffect(owner, e.id), d.fx.includes(e.id));
  });
  // Footer.
  const fy = y0 + APP_H - 17;
  ui.button(x0 + 6, fy, 44, 13, 'DELETE', () => kit.deleteDraft(owner), { fill: 0x3a0008, stroke: CD.red, size: 8 });
  ui.text(x0 + APP_W / 2, fy + 6, `${s.ifs.length}/${max} running · E: close`, { size: 7, color: CD.greenDim, ox: 0.5, oy: 0.5, maxW: APP_W - 2 * 58 - 8 });
  const ok = !!d.trig && d.fx.length > 0;
  ui.button(x0 + APP_W - 58, fy, 52, 13, 'SAVE', () => kit.saveDraft(owner), {
    fill: ok ? 0x1f7a3d : 0x1a1a1a, stroke: ok ? CD.greenLit : 0x444444, size: 9, bold: true, color: ok ? 0xffffff : 0x777777,
  });
}

export function drawCodexApp(ui: CodeUi, kit: CodeKit, owner: Owner, term: Term, interactive: boolean, col: Col): void {
  if (!interactive) { busy(ui, kit, owner, term, 'codex.exe', col); return; }
  const s = kit.side(owner);
  const target = s.codexTarget;
  frame(ui, kit, owner, term, `codex://${target ? target.element.name.toLowerCase() : 'null'}`, col);
  const { x: x0, y: y0, ready } = appBox(term);
  if (!ready) return;
  ui.text(x0 + APP_W - 6, y0 + 21, `edits ${s.codexChanges}/${CODEX_CHANGES}`, {
    size: 8, color: s.codexChanges >= CODEX_CHANGES - 1 ? CD.red : CD.amber, ox: 1, oy: 0.5, bold: true,
  });
  if (!target || !target.active || target.hp <= 0) {
    ui.text(term.x, term.y, '404: target not found', { size: 10, color: CD.red, ox: 0.5, oy: 0.5 });
    return;
  }
  const abilities = target.element.abilities;
  if (s.codexPick < 0 || !abilities[s.codexPick]) {
    ui.text(x0 + 6, y0 + 21, `${target.element.name} — pick an ability`, { size: 8, color: CD.greenLit, oy: 0.5 });
    abilities.forEach((a, i) => {
      const edited = STATS.some((st) => kit.statSum(target, a.id, st.id) !== 0);
      ui.button(x0 + 6, y0 + 32 + i * 26, APP_W - 12, 22, '', () => kit.codexPick(owner, i), { fill: 0x0b2a14, stroke: edited ? CD.amber : CD.greenDim });
      ui.text(x0 + 12, y0 + 43 + i * 26, `${a.displayKey.padEnd(5)} ${a.name}`, { size: 9, color: CD.white, oy: 0.5, bold: true });
      if (edited) ui.text(x0 + APP_W - 12, y0 + 43 + i * 26, 'modified', { size: 7, color: CD.amber, ox: 1, oy: 0.5 });
      else ui.text(x0 + APP_W - 12, y0 + 43 + i * 26, '>', { size: 9, color: CD.green, ox: 1, oy: 0.5 });
    });
    return;
  }
  const a = abilities[s.codexPick];
  ui.button(x0 + 6, y0 + 15, 40, 12, '< back', () => kit.codexPick(owner, -1), { size: 8 });
  ui.text(x0 + 52, y0 + 21, `${a.displayKey} · ${a.name}`, { size: 9, color: CD.white, oy: 0.5, bold: true });
  STATS.forEach((st, i) => {
    const yy = y0 + 34 + i * 34;
    const sum = kit.statSum(target, a.id, st.id);
    ui.box(x0 + 6, yy, APP_W - 12, 30, 0x0d1a12, 0.9, CD.greenDim, 0.5);
    ui.text(x0 + 14, yy + 15, st.name, { size: 10, color: CD.greenLit, oy: 0.5, bold: true });
    const pct = Math.round(sum * 100);
    ui.text(x0 + 130, yy + 15, `${pct > 0 ? '+' : pct < 0 ? '−' : '±'}${Math.abs(pct)}%`, {
      size: 10, color: pct > 0 ? CD.green : pct < 0 ? CD.red : CD.greenDim, ox: 0.5, oy: 0.5, bold: true,
    });
    const left = s.codexChanges < CODEX_CHANGES;
    ui.button(x0 + APP_W - 72, yy + 4, 28, 22, '▲', () => kit.codexChange(owner, a.id, st.id, 1), {
      fill: left ? 0x115a26 : 0x1a1a1a, stroke: CD.green, size: 11, color: CD.greenLit,
    });
    ui.button(x0 + APP_W - 40, yy + 4, 28, 22, '▼', () => kit.codexChange(owner, a.id, st.id, -1), {
      fill: left ? 0x5a1118 : 0x1a1a1a, stroke: CD.red, size: 11, color: CD.redLit,
    });
  });
  ui.text(x0 + APP_W / 2, y0 + APP_H - 8, `each arrow: ${Math.round(CODEX_STEP * 100)}% for 15s · crashes after ${CODEX_CHANGES} · R: close`, {
    size: 7, color: CD.greenDim, ox: 0.5, oy: 0.5,
  });
}

/** The Mod Editor: screen-wide, three columns (the enemy's E, R and F). */
export function drawEditor(ui: CodeUi, kit: CodeKit, ed: Editor, W: number, H: number): void {
  const now = kit.now;
  const target = kit.opponent('player');
  ui.box(0, 0, W, H, 0x04070a, 0.95);
  // Gutter + line numbers.
  ui.box(0, 28, 24, H - 28, 0x0a1210, 1);
  for (let i = 0, yy = 34; yy < H - 8; i++, yy += 16) ui.text(20, yy, `${i + 1}`, { size: 8, color: 0x3a5a46, ox: 1 });
  // Title bar.
  ui.box(0, 0, W, 26, 0x0b3a1a, 1);
  for (let i = 0; i < 3; i++) { ui.g.fillStyle([0xff5f56, 0xffbd2e, 0x27c93f][i], 1); ui.g.fillCircle(12 + i * 14, 13, 4.5); }
  ui.text(60, 13, `mod_editor.exe — rewriting ${target ? `${target.element.name}'s` : 'the enemy\'s'} E / R / F (50s)`, {
    size: 12, color: CD.greenLit, oy: 0.5, bold: true,
  });
  const left = Math.max(0, ed.until - now);
  const secs = ed.doneAt ? 0 : Math.ceil(left / 1000);
  ui.text(W - 12, 13, `00:${String(secs).padStart(2, '0')}`, { size: 16, color: secs <= 10 ? CD.red : CD.amber, ox: 1, oy: 0.5, bold: true });
  ui.box(0, 26, W * (left / EDIT_MS), 2, secs <= 10 ? CD.red : CD.green, 0.9);

  const abilities = target?.element.abilities ?? [];
  MOD_SLOTS.forEach((slot, ci) => {
    const cx = 32 + ci * 310;
    const cw = 296;
    const m = ed.slots[slot];
    const real = abilities.find((a) => a.displayKey === slot.toUpperCase());
    ui.box(cx, 36, cw, H - 110, 0x0a140f, 0.95, m ? CD.green : CD.greenDim, 0.8);
    ui.text(cx + 8, 48, `${slot.toUpperCase()} · ${real?.name ?? '—'}`, { size: 12, color: CD.white, oy: 0.5, bold: true });
    ui.text(cx + cw - 8, 48, m ? 'MODDED' : 'unchanged', { size: 9, color: m ? CD.green : 0x557766, ox: 1, oy: 0.5, bold: !!m });
    ui.text(cx + 8, 66, '// action — what it becomes', { size: 9, color: 0x6a9955 });
    ACTIONS.forEach((a, i) => {
      const c = i % 2, r = Math.floor(i / 2);
      const sel = m?.action === a.id;
      ui.button(cx + 6 + c * 145, 76 + r * 24, 141, 21, a.name, () => kit.editorPickAction('player', slot, i), {
        fill: sel ? a.color : 0x0f2418, fillAlpha: sel ? 0.85 : 0.95, stroke: sel ? CD.white : a.color, size: 10, bold: sel,
        color: sel ? 0x000000 : CD.white,
      });
    });
    ui.text(cx + 8, 226, `// drawbacks — max 2${m ? '' : ' (pick an action first)'}`, { size: 9, color: 0x6a9955 });
    DRAWBACKS.forEach((d, i) => {
      const c = i % 2, r = Math.floor(i / 2);
      const on = !!m && m.drawbacks.includes(d.id);
      ui.button(cx + 6 + c * 145, 236 + r * 22, 141, 19, d.name, () => kit.editorToggleDrawback('player', slot, i), {
        fill: on ? 0x7a1420 : 0x1a0f12, fillAlpha: m ? 0.95 : 0.4, stroke: on ? CD.redLit : 0x6a2a32, size: 9, bold: on,
        color: m ? CD.white : 0x665555,
      });
    });
    // The mod as code.
    const yy = 376;
    if (m) {
      const act = actionDef(m.action);
      ui.text(cx + 8, yy, `mod.${slot} = {`, { size: 10, color: CD.violet });
      ui.text(cx + 20, yy + 14, `action: ${act.code},`, { size: 10, color: CD.cyan });
      ui.text(cx + 20, yy + 28, `costs: [${m.drawbacks.map((d) => drawbackDef(d).code).join(', ')}],`, { size: 9, color: CD.amber });
      ui.text(cx + 20, yy + 42, `cooldown: ${(modCooldown(m) / 1000).toFixed(1)}s`, { size: 10, color: CD.green });
      ui.text(cx + 8, yy + 56, '}', { size: 10, color: CD.violet });
      ui.text(cx + 8, yy + 76, `// ${act.desc}`, { size: 9, color: 0x6a9955 });
      m.drawbacks.forEach((d, i) => ui.text(cx + 8, yy + 90 + i * 13, `// ${drawbackDef(d).desc}`, { size: 9, color: 0x9a6a55 }));
    } else {
      ui.text(cx + 8, yy, `// ${slot.toUpperCase()} keeps its real ability`, { size: 10, color: 0x557766 });
    }
  });

  const can = !ed.doneAt;
  ui.button(W / 2 - 90, H - 62, 180, 32, can ? 'DONE ▶ compile' : 'compiling…', () => kit.editorDone('player'), {
    fill: can ? 0x1f7a3d : 0x333333, stroke: CD.greenLit, size: 14, bold: true,
  });
  ui.text(W / 2, H - 20, 'Give each slot a strong action and the drawbacks that make it hard to play. You cannot be hurt or attack while writing.', {
    size: 10, color: 0x7fa88f, ox: 0.5, oy: 0.5,
  });
  if (ed.doneAt) {
    const k = Math.min(1, (now - ed.doneAt) / 700);
    ui.box(W / 2 - 150, H / 2 - 20, 300, 40, 0x000000, 0.9, CD.green, 1, 2);
    ui.box(W / 2 - 140, H / 2 + 4, 280 * k, 8, CD.green, 1);
    ui.text(W / 2, H / 2 - 8, 'compiling mods…', { size: 12, color: CD.greenLit, ox: 0.5, oy: 0.5, bold: true });
  }
}
