import { Sfx } from '../../audio';
import { hubName } from '../../hub/HubSave';
import { Nexus } from '../../hub/Nexus';
import { build, type Champion, MAX_PRICE } from '../../highlab/Champion';
import { paintLabChampion } from '../../highlab/LabLook';
import { LabSave, LAB_COST } from '../../highlab/LabSave';
import { DIM, GOLD, GREEN, LIT, Plate, RED, writeAbilities, writeChampion } from '../../highlab/LabUi';
import { DEPTH } from '../../ui';
import type { HubUiScene } from '../HubUiScene';

/** The Nexus's screen: everybody's champions, yours, and the ones you have saved but not put up. One picked opens in full. */
type Tab = 'all' | 'mine' | 'post';
const COLS = 6, ROWS = 2, PAGE = COLS * ROWS;
let tab: Tab = 'all', page = 0, open: { id: string | null; c: Champion } | null = null, sure = false, news = '';
export function freshNexus(): void { tab = 'all'; page = 0; open = null; sure = false; news = ''; }

const since = (at: number): string => { const h = (Date.now() - at) / 3_600_000; return h < 1 ? 'just now' : h < 24 ? `${Math.floor(h)}h ago` : `${Math.floor(h / 24)}d ago`; };

export function buildNexus(ui: HubUiScene): void {
  ui.plate({ w: 900, h: 560, accent: 0xffd34a, title: '' });
  const p = new Plate(ui, 30, 40, 900, 560, 'THE NEXUS', DEPTH.modalContent, () => ui.closePanel()), art = ui.add.graphics(), go = (f: () => void): (() => void) => () => { f(); sure = false; ui.redo(); };
  Nexus.onChange = () => { if (!open && ui.children.list.includes(p.box)) ui.redo(); };
  if (open) { detail(ui, p, open.id, open.c, go); p.add(art); paintLabChampion(art, 130, 180, 2.7, open.c, build(open.c).size, 1.2); return; }

  const up = new Set(Nexus.mine().map((q) => q.id));
  const list: { id: string | null; c: Champion; at: number }[] = tab === 'post' ? LabSave.slots().filter((c): c is Champion => !!c).map((c) => ({ id: null, c, at: 0 })) : tab === 'mine' ? Nexus.mine() : Nexus.all();
  const tabs: [Tab, string][] = [['all', `EVERYBODY'S`], ['mine', `YOURS  (${up.size})`], ['post', 'POST ONE']];
  tabs.forEach(([t, s], i) => p.button(250 + i * 160, 23, 150, 27, s, go(() => { tab = t; page = 0; news = ''; }), { on: tab === t, size: 13 }));
  const last = Math.max(0, Math.ceil(list.length / PAGE) - 1);
  page = Math.min(page, last);
  if (!list.length) p.text(450, 270, tab === 'post' ? 'You have no saved champions. Make one in the High Lab:\npick Immortality, then CUSTOMIZE.' : 'You have nothing posted.', { size: 15, color: DIM, ox: 0.5, oy: 0.5 }).setAlign('center');
  list.slice(page * PAGE, page * PAGE + PAGE).forEach((q, i) => {
    const x = 84 + (i % COLS) * 146, y = 158 + Math.floor(i / COLS) * 226, b = build(q.c);
    p.button(x, y, 138, 216, '', go(() => { open = q; news = ''; }), { color: q.id && up.has(q.id) ? 0x3a7a30 : 0x5a4420 });
    p.text(x, y + 44, q.c.n || 'Nameless', { size: 14, color: LIT, bold: true, ox: 0.5, oy: 0.5, max: 126 });
    p.text(x, y + 65, `${b.price} power`, { size: 12, color: b.price > MAX_PRICE ? RED : GOLD, ox: 0.5, oy: 0.5 });
    if (q.c.by) p.text(x, y + 84, `by ${q.c.by}`, { size: 11, color: DIM, ox: 0.5, oy: 0.5, max: 126 });
    if (q.at) p.text(x, y + 99, since(q.at), { size: 10, color: DIM, ox: 0.5, oy: 0.5 });
  });
  p.add(art);
  list.slice(page * PAGE, page * PAGE + PAGE).forEach((q, i) => paintLabChampion(art, 80 + (i % COLS) * 146, 112 + Math.floor(i / COLS) * 226, 1.55, q.c, build(q.c).size, 1.2));
  p.text(18, 534, 'Everybody you meet in the Hub carries these on to the next.', { size: 12, color: DIM, oy: 0.5 });
  if (last) {
    const turn = (n: number): void => { const to = Math.min(last, Math.max(0, page + n)); if (to !== page) { page = to; Sfx.play('ui-scroll'); ui.redo(); } };
    p.button(720, 534, 60, 28, '◄', () => turn(-1), { off: page === 0 }); p.text(790, 534, `${page + 1} / ${last + 1}`, { size: 13, color: LIT, ox: 0.5, oy: 0.5 }); p.button(860, 534, 60, 28, '►', () => turn(1), { off: page === last });
    ui.onWheel((d) => turn(Math.sign(d)));
  }
}

function detail(ui: HubUiScene, p: Plate, id: string | null, c: Champion, go: (f: () => void) => () => void): void {
  const mine = id !== null && Nexus.isMine(id), full = LabSave.waiting().length >= 6, lab = LabSave.isOpen();
  p.button(812, 22, 80, 24, 'BACK', go(() => { open = null; news = ''; }), { size: 12 });
  p.text(260, 58, c.n || 'Nameless', { size: 24, color: LIT, bold: true, max: 280 });
  if (c.by) p.text(260, 90, `Made by ${c.by}`, { size: 12, color: DIM });
  writeChampion(p, c, 260, 116, 280);
  p.text(580, 60, 'ABILITIES', { size: 15, color: LIT, bold: true }); p.fit(580, 88, 540, () => writeAbilities(p, c, 580, 88, 296));
  if (news) p.text(130, 440, news, { size: 13, color: GREEN, ox: 0.5, oy: 0.5, wrap: 220 }).setAlign('center');
  if (id === null) {
    p.button(130, 500, 224, 44, 'POST IT', () => { const why = Nexus.post(c); if (why) { Sfx.play('ui-denied'); ui.toast(why, 0xff6a5a); return; } Sfx.play('unlock'); tab = 'mine'; page = 0; open = null; ui.redo(); ui.toast(`${c.n} is on the Nexus.`); }, { color: 0x3a7a30, size: 16 });
    p.text(260, 500, `Goes up as made by ${c.by || hubName() || 'you'}. Everybody who sees it may take a copy, and once somebody has it, it cannot be called back.`, { size: 11, color: DIM, oy: 0.5, wrap: 300 });
    return;
  }
  p.button(130, 480, 224, 44, 'TAKE A COPY', () => {
    if (!lab) { Sfx.play('ui-denied'); ui.toast(`The High Lab has to be open first. It costs ${LAB_COST} divine nuclei, once.`, 0xff6a5a); return; }
    if (full) { Sfx.play('ui-denied'); ui.toast('Six are waiting in your High Lab already.', 0xff6a5a); return; }
    LabSave.bring(c); Sfx.play('ui-equip'); news = 'A copy is waiting in your High Lab.'; ui.redo();
  }, { color: 0x3a7a30, size: 15 });
  p.button(130, 526, 224, 28, sure ? 'SURE?' : mine ? 'TAKE IT DOWN' : 'HIDE IT FROM ME', () => { if (!sure) { sure = true; ui.redo(); return; } sure = false; Nexus.drop(id); open = null; Sfx.play('ui-close'); ui.redo(); }, { color: 0x7a2a18, size: 12 });
  if (sure && mine) p.text(260, 526, 'People who have it already keep it.', { size: 11, color: DIM, oy: 0.5 });
}
