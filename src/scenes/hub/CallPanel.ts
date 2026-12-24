import { Sfx } from '../../audio';
import * as PlayerData from '../../data/PlayerData';
import { botPurse } from '../../hub/HubBots';
import { CALLS, CallId, Calls, Visit } from '../../hub/HubCalls';
import { goodsName } from '../../hub/HubGoods';
import { Hub } from '../../hub/HubNet';
import { priceNote, worthOf } from '../../hub/HubWorth';
import { addButton, addWell, C, DEPTH, drawIcon, hex, mix, T } from '../../ui';
import type { HubUiScene } from '../HubUiScene';

const commas = (n: number): string => n.toLocaleString('en-US');

/** What to shout. 1 to 7 on the keyboard, or a click. */
export function buildCalls(ui: HubUiScene, pick: (id: CallId) => void): void {
  const p = ui.plate({ w: 640, h: 440, accent: C.gold, title: 'CALL OUT', subtitle: 'Whoever is free comes over' });
  ui.closeButton(p.r, p.t);
  const g = ui.add.graphics().setDepth(DEPTH.modalContent), choose = (i: number): void => { const c = CALLS[i]; if (!c) return; if (Calls.blocker(c.id)) { Sfx.play('ui-denied'); return; } pick(c.id); };
  CALLS.forEach((c, i) => {
    const x = p.l + 166 + (i % 2) * 308, y = p.t + 52 + Math.floor(i / 2) * 92, why = Calls.blocker(c.id), col = why ? 0x5a5670 : c.color;
    addWell(ui, x, y, 296, 82, col, DEPTH.modalContent - 2);
    g.fillStyle(col, 0.2); g.fillCircle(x - 112, y, 25); drawIcon(g, c.icon, x - 112, y, 14, mix(col, 0xffffff, 0.25));
    ui.label(x - 74, y - 15, c.say, 16, why ? T.dim : hex(mix(c.color, 0xffffff, 0.6)));
    ui.label(x - 74, y + 12, why ? `${why}.` : c.what, 12, why ? T.dim : T.normal, { wrap: 190, ui: true });
    ui.label(x + 136, y - 26, String(i + 1), 11, T.dim, { ox: 1 });
    ui.hit(x, y, 296, 82, () => choose(i));
  });
  ui.digits = (n) => choose(n - 1);
  // The buttons wake as the others are ready to come again.
  if (Calls.rest) ui.time.delayedCall(1000, () => { if (ui.digits) ui.redo(); });
}

/** One of them, with something to say about your things or theirs. False once they have gone. */
export function buildVisit(ui: HubUiScene, v: Visit): void {
  const a = v.ask, name = v.bot.name, here = Calls.waiting(v.bot.id) === v;
  if (!a || !here) {
    const coming = here && v.call === 'mine', p = ui.plate({ w: 460, h: 188, accent: v.call === 'mine' ? 0xc77dff : C.gold, title: name.toUpperCase(), subtitle: coming ? `Wants to come down the mine   ·   ${Calls.party.length} coming so far` : undefined });
    ui.closeButton(p.r, p.t);
    ui.label(480, p.t + 26, coming ? 'They dig beside you, and what they break counts as yours.' : `${name} has gone.`, 13, T.normal, { ox: 0.5, ui: true });
    if (!coming) return;
    addButton(ui, { x: 380, y: p.b - 42, w: 180, h: 44, label: 'COME ALONG', iconArt: 'check', fontSize: 14, accent: C.verdant, variant: 'solid', depth: DEPTH.modalContent, onClick: () => { Calls.bring(v); ui.closePanel(); } });
    addButton(ui, { x: 580, y: p.b - 42, w: 180, h: 44, label: 'NOT THIS TIME', fontSize: 14, accent: C.steel, depth: DEPTH.modalContent, onClick: () => { ui.closePanel(); Calls.leave(v, 'Another time.'); } });
    return;
  }
  const sell = a.kind === 'sell', worth = worthOf(a.it.id, a.it), note = priceNote(a.price, worth), good = sell ? note.side > 0 : note.side < 0;
  const p = ui.plate({ w: 640, h: 424, accent: sell ? C.gold : C.verdant, title: `${name.toUpperCase()} ${sell ? 'WANTS TO BUY' : 'IS SELLING'}`, subtitle: goodsName(a.it.id) });
  ui.closeButton(p.r, p.t);
  ui.goodsDetail(a.it.id, a.it, p.l + 28, p.t + 12, 290);
  const x = p.l + 484, g = ui.add.graphics().setDepth(DEPTH.modalContent), why = Calls.dealBlocker(a);
  addWell(ui, x, p.t + 70, 256, 122, sell ? C.gold : C.verdant, DEPTH.modalContent - 2);
  ui.label(x, p.t + 28, sell ? 'THEIR OFFER' : 'THEIR PRICE', 11, T.dim, { ox: 0.5 });
  const t = ui.label(x + 11, p.t + 62, commas(a.price), 30, T.gold, { ox: 0.5 });
  drawIcon(g, 'shard', x - t.width / 2 - 8, p.t + 62, 11, C.gold);
  ui.label(x, p.t + 94, `Recommended ${commas(worth)}   ·   ${note.text}`, 12, note.side === 0 ? T.normal : good ? '#9dffb0' : '#ff9a8a', { ox: 0.5, ui: true });
  ui.label(x, p.t + 116, sell ? `${name} has ${commas(botPurse(v.bot, Hub.now))}` : `You have ${commas(PlayerData.getShards())}`, 11, T.dim, { ox: 0.5, ui: true });
  addButton(ui, { x, y: p.t + 164, w: 256, h: 48, label: why ?? (sell ? 'SELL IT' : 'BUY IT'), iconArt: why ? undefined : 'check', fontSize: why ? 13 : 16, accent: C.verdant, variant: 'solid', disabled: !!why, depth: DEPTH.modalContent, onClick: () => { ui.closePanel(); Calls.take(v); } });
  addButton(ui, {
    x, y: p.t + 214, w: 256, h: 38, label: sell ? 'ASK FOR MORE' : 'ASK FOR LESS', iconArt: 'refresh', fontSize: 13, accent: C.ember, depth: DEPTH.modalContent, onClick: () => {
      const r = Calls.haggle(v);
      Sfx.play(r === 'moved' ? 'ui-purchase' : 'ui-denied');
      if (r === 'gone') { ui.closePanel(); ui.toast(`${name} has walked off.`, C.blood); return; }
      ui.toast(r === 'moved' ? `${name}: ${commas(a.price)}, then.` : `${name}: that is as far as I go.`, r === 'moved' ? C.gold : C.frost);
      ui.redo();
    },
  });
  addButton(ui, { x, y: p.t + 258, w: 256, h: 38, label: 'OFFER A TRADE INSTEAD', iconArt: 'scales', fontSize: 12, accent: 0x2ee6c0, depth: DEPTH.modalContent, onClick: () => { ui.closePanel(); Calls.swap(v); } });
  addButton(ui, { x, y: p.t + 300, w: 256, h: 34, label: 'NO THANKS', fontSize: 12, accent: C.steel, variant: 'quiet', depth: DEPTH.modalContent, onClick: () => { ui.closePanel(); Calls.leave(v, 'Another time.'); } });
}
