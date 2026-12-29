import { findElementDef } from '../data/ElementRoster';
import { drawCritterBall, drawCritterEyes, drawCritterGlint, drawCritterOrb } from '../elements/kits/ElementVisuals';
import { Hub } from '../hub/HubNet';
import type { HubUiScene } from '../scenes/HubUiScene';
import { addButton, C, DEPTH, hex, mix, T } from '../ui';
import { Football } from './BallLobby';
import { SEATS, TEAM_COLOR, TEAM_NAME, teamOf } from './BallTypes';

/** Both sides as they are picked: who is in, what the regulars play as, and when it starts. */
export function buildFootball(ui: HubUiScene): void {
  const s = Football.state, seat = Football.seat;
  const p = ui.plate({ w: 780, h: 468, accent: 0x62b556, title: 'FOOTBALL', subtitle: 'First to 3 goals, or the most after 5 minutes' });
  ui.closeButton(p.r, p.t);
  if (!s) { ui.label(480, p.t + 120, Football.asking ? 'Asking to join…' : 'The match has started without you.', 17, T.normal, { ox: 0.5 }); return; }
  const g = ui.add.graphics().setDepth(DEPTH.modalContent - 1);
  for (let i = 0; i < SEATS; i++) {
    const t = teamOf(i), x = p.l + 24 + t * 374, y = p.t + 46 + (i % 3) * 88, q = s.seats[i], el = findElementDef(q.el), c = el?.color ?? 0xffffff, me = i === seat, side = TEAM_COLOR[t];
    if (i % 3 === 0) ui.label(x + 4, p.t + 24, TEAM_NAME[t], 15, hex(mix(side, 0xffffff, 0.35)));
    g.fillStyle(mix(side, 0x0c1118, me ? 0.6 : 0.8), 1); g.fillRoundedRect(x, y - 4, 358, 80, 9); g.fillStyle(side, 1); g.fillRoundedRect(x, y - 4, 7, 80, 3); if (me) { g.lineStyle(2.5, mix(side, 0xffffff, 0.5), 1); g.strokeRoundedRect(x, y - 4, 358, 80, 9); }
    const ox = x + 48, oy = y + 34;
    g.fillStyle(0, 0.35); g.fillEllipse(ox, oy + 25, 42, 11); for (const d of [-1, 1]) drawCritterBall(g, ox + d * 9, oy + 21, 6, mix(c, 0, 0.3), 1);
    drawCritterOrb(g, ox, oy, 23, c, 1); drawCritterEyes(g, ox, oy - 1, 23, t ? Math.PI : 0, 1); drawCritterGlint(g, ox, oy, 23, 1);
    ui.label(x + 86, y + 20, q.name, 17, T.bright);
    ui.label(x + 86, y + 43, el?.name ?? '', 13, hex(mix(c, 0xffffff, 0.45)), { ui: true });
    ui.label(x + 86, y + 61, me ? 'You' : q.bot ? (q.asked ? 'Bot  ·  element asked for' : 'Bot') : '', 11, T.dim, { ui: true });
    if (q.bot) addButton(ui, { x: x + 282, y: y + 34, w: 128, h: 34, label: 'PICK ELEMENT', fontSize: 11, accent: c, depth: DEPTH.modalContent, onClick: () => ui.pickFor(i, q.name) });
    else if (me) addButton(ui, { x: x + 282, y: y + 34, w: 128, h: 34, label: 'MY ELEMENT', fontSize: 11, accent: C.ember, depth: DEPTH.modalContent, onClick: () => ui.pickMine() });
    else ui.label(x + 340, y + 34, q.ready ? 'READY' : 'NOT READY', 13, q.ready ? '#9dffb0' : T.dim, { ox: 1 });
  }
  const by = p.b - 42, ready = seat >= 0 && s.seats[seat].ready;
  const clock = ui.label(p.l + 30, by, '', 15, T.gold), say = (): void => { const n = Math.ceil(s === Football.state ? s.left / 1000 : (Football.state?.left ?? 0) / 1000); clock.setText(`Starts in ${n}s`); };
  say(); ui.ticker = say;
  const others = s.seats.some((q) => !q.bot && q.who !== Hub.uid);
  addButton(ui, { x: p.r - 420, y: by, w: 140, h: 44, label: 'LEAVE', fontSize: 13, accent: C.steel, depth: DEPTH.modalContent, onClick: () => { Football.leave(); ui.closePanel(); } });
  addButton(ui, { x: p.r - 268, y: by, w: 140, h: 44, label: 'SWAP SIDES', fontSize: 13, accent: TEAM_COLOR[seat >= 3 ? 0 : 1], depth: DEPTH.modalContent, onClick: () => Football.side() });
  addButton(ui, { x: p.r - 108, y: by, w: 156, h: 44, label: ready ? 'READY' : others ? 'READY' : 'START', sublabel: ready ? 'click to wait' : undefined, iconArt: ready ? 'check' : undefined, fontSize: 15, accent: C.verdant, variant: ready ? undefined : 'solid', depth: DEPTH.modalContent, onClick: () => Football.ready() });
}
