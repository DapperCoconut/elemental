import Phaser from 'phaser';
import { Sfx } from '../../audio';
import { opensAt } from '../../skills/Ladders';
import { paidNews, settleLevels } from '../../skills/Rewards';
import { type Gain, level, onGain, skillDef, type SkillId, towards } from '../../skills/Skills';
import { tokenName } from '../../skills/Pay';
import { FONT_DISPLAY, FONT_UI } from '../Theme';

/**
 * What a skill tells you as it grows: a small bar that fills when xp comes in, and a banner for a new level with everything that level opens.
 * HTML over the canvas, since xp is earned in the isles, at sea, in the mines and in the Hub, and belongs to none of them.
 */

const css = (c: number): string => `#${c.toString(16).padStart(6, '0')}`;
const HOLD = 2600;
let host: HTMLDivElement | null = null, pill: HTMLDivElement | null = null, sum = 0, who: SkillId | null = null, hide = 0;
const line: { skill: SkillId; to: number; from: number }[] = [];
let showing = false;

function frame(game: Phaser.Game): { x: number; y: number; w: number; h: number; k: number } { const b = game.canvas.getBoundingClientRect(); return { x: b.left, y: b.top, w: b.width, h: b.height, k: b.width / 960 }; }

function showPill(game: Phaser.Game, g: Gain): void {
  const d = skillDef(g.skill), f = frame(game);
  sum = who === g.skill ? sum + g.xp : g.xp; who = g.skill;
  if (!pill) { pill = document.createElement('div'); host!.append(pill); }
  pill.style.cssText = `position:fixed;white-space:nowrap;right:${window.innerWidth - f.x - f.w + 14 * f.k}px;top:${f.y + 198 * f.k}px;width:${196 * f.k}px;padding:${7 * f.k}px ${10 * f.k}px;background:rgba(14,10,20,.88);border-radius:${9 * f.k}px;border-left:${4 * f.k}px solid ${css(d.color)};font:700 ${13 * f.k}px ${FONT_UI};color:#fff;transition:opacity .25s,transform .25s;opacity:1;transform:none;pointer-events:none`;
  const lv = level(g.skill), pct = Math.round(towards(g.skill) * 100);
  pill.replaceChildren();
  const top = document.createElement('div'), bar = document.createElement('div'), fill = document.createElement('div'), b = document.createElement('span'), x = document.createElement('span');
  top.style.cssText = 'display:flex;justify-content:space-between'; b.textContent = `${d.name} ${lv}`; x.textContent = `+${sum} xp`; x.style.color = css(Phaser.Display.Color.IntegerToColor(d.color).brighten(30).color); top.append(b, x);
  bar.style.cssText = `height:${5 * f.k}px;margin-top:${5 * f.k}px;border-radius:${3 * f.k}px;background:rgba(255,255,255,.16);overflow:hidden`; fill.style.cssText = `height:100%;width:${pct}%;background:${css(d.color)}`; bar.append(fill); pill.append(top, bar);
  window.clearTimeout(hide);
  hide = window.setTimeout(() => { if (pill) { pill.style.opacity = '0'; pill.style.transform = `translateX(${20 * f.k}px)`; } sum = 0; }, HOLD);
}

function nextBanner(game: Phaser.Game): void {
  const n = line.shift();
  if (!n) { showing = false; return; }
  showing = true;
  const d = skillDef(n.skill), f = frame(game), el = document.createElement('div'), opens: { name: string; text: string }[] = [];
  for (let l = n.from + 1; l <= n.to; l++) opens.push(...opensAt(n.skill, l));
  const prizes = paidNews.splice(0);
  el.style.cssText = `position:fixed;left:${f.x + f.w / 2}px;top:${f.y + 104 * f.k}px;transform:translate(-50%,0) skewX(-6deg);min-width:${330 * f.k}px;max-width:${520 * f.k}px;padding:${10 * f.k}px ${26 * f.k}px ${13 * f.k}px;background:linear-gradient(90deg,${css(d.color)},rgba(18,12,26,.95) 34%);border-right:${7 * f.k}px solid #ffd24a;box-shadow:0 ${6 * f.k}px ${20 * f.k}px rgba(0,0,0,.5);color:#fff;text-align:center;pointer-events:none`;
  const add = (s: string, size: number, font: string, color: string): void => { const q = document.createElement('div'); q.textContent = s; q.style.cssText = `font:${size * f.k}px ${font};color:${color};line-height:1.25;transform:skewX(6deg);text-shadow:0 ${2 * f.k}px 0 rgba(0,0,0,.6)`; el.append(q); };
  add(`${d.name.toUpperCase()} ${n.to}`, 31, FONT_DISPLAY, '#fff');
  for (const o of opens.slice(0, 4)) { add(o.name, 17, FONT_DISPLAY, '#ffe08a'); add(o.text, 13, FONT_UI, '#efe6ff'); }
  if (!opens.length) add('Half a percent more of everything it gathers', 13, FONT_UI, '#efe6ff');
  for (const p of prizes) add(tokenName(p).startsWith('the ') ? `You have ${tokenName(p)}` : p, 14, FONT_UI, '#9dffb0');
  host!.append(el);
  Sfx.play(opens.length ? 'reward-big' : 'achievement', { volume: 0.7 });
  const a = el.animate([{ opacity: 0, translate: `-${120 * f.k}px 0` }, { opacity: 1, translate: '0 0' }], { duration: 260, easing: 'cubic-bezier(.2,1.4,.4,1)' }); void a;
  const stay = 1700 + opens.length * 1500 + prizes.length * 900;
  window.setTimeout(() => { el.animate([{ opacity: 1 }, { opacity: 0, translate: `${90 * f.k}px 0` }], { duration: 240, fill: 'forwards' }); window.setTimeout(() => { el.remove(); nextBanner(game); }, 250); }, stay);
}

export function installSkillNews(game: Phaser.Game): void {
  host = document.createElement('div'); host.style.cssText = 'position:fixed;left:0;top:0;width:0;height:0;z-index:24;pointer-events:none'; document.body.append(host);
  settleLevels(); paidNews.length = 0;
  onGain((g) => {
    showPill(game, g);
    if (g.to <= g.from) return;
    const same = line.find((l) => l.skill === g.skill);
    if (same) same.to = g.to; else line.push({ skill: g.skill, from: g.from, to: g.to });
    if (!showing) { showing = true; window.setTimeout(() => nextBanner(game), 350); }
  });
}
