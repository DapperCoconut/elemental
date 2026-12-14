import { audioContext, isReady, sfxBusNode } from '../../audio/Synth';

/**
 * Harvest's own noises, built by hand on the WebAudio graph (the sound library's recipes are all
 * too clean for this): the jumpscare stinger, whispers in the fog, the drone that sits under a
 * torment, a wet crack of bone, a broken music box for the Egg, and the thing in the dark's groan.
 * Every function is a no-op until the audio context exists.
 */

interface Rig { ctx: AudioContext; t0: number; out: GainNode; done: (dur: number, nodes: AudioScheduledSourceNode[]) => void }

function rig(pan: number): Rig | null {
  const ctx = audioContext();
  const bus = sfxBusNode();
  if (!ctx || !bus || !isReady()) return null;
  const out = ctx.createGain();
  const panner = ctx.createStereoPanner();
  panner.pan.value = Math.max(-1, Math.min(1, pan));
  out.connect(panner);
  panner.connect(bus);
  const t0 = ctx.currentTime + 0.01;
  return {
    ctx, t0, out,
    done: (dur, nodes) => {
      for (const n of nodes) { n.start(t0); n.stop(t0 + dur + 0.05); }
      window.setTimeout(() => { try { out.disconnect(); panner.disconnect(); } catch { /* gone */ } }, (dur + 0.5) * 1000);
    },
  };
}

function noiseBuffer(ctx: AudioContext, dur: number): AudioBufferSourceNode {
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource();
  src.buffer = buf;
  return src;
}

function clipper(ctx: AudioContext, drive: number): WaveShaperNode {
  const shaper = ctx.createWaveShaper();
  const curve = new Float32Array(1024);
  for (let i = 0; i < curve.length; i++) curve[i] = Math.tanh(((i / (curve.length - 1)) * 2 - 1) * drive) * 0.8;
  shaper.curve = curve;
  return shaper;
}

/**
 * The jumpscare: a slammed cluster of low brass a semitone apart, a shriek of metal sliding up over
 * it, a noise crash, and a sub hit. `loud` 1 for the victim, less for a bystander.
 */
export function playHarvestStinger(loud = 1, pan = 0): void {
  const r = rig(pan);
  if (!r) return;
  const { ctx, t0, out } = r;
  const dur = 1.5;
  out.gain.setValueAtTime(0, t0);
  out.gain.linearRampToValueAtTime(0.95 * loud, t0 + 0.012);
  out.gain.setValueAtTime(0.95 * loud, t0 + dur * 0.4);
  out.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  const shaper = clipper(ctx, 5);
  shaper.connect(out);
  const pre = ctx.createGain();
  pre.gain.value = 0.3;
  pre.connect(shaper);
  const nodes: AudioScheduledSourceNode[] = [];
  // Brass cluster: minor seconds stacked, falling a little as it dies.
  for (const f of [58, 61.5, 87, 92, 116, 123, 185]) {
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(f * 1.06, t0);
    o.frequency.exponentialRampToValueAtTime(f, t0 + 0.08);
    o.frequency.exponentialRampToValueAtTime(f * 0.92, t0 + dur);
    const g = ctx.createGain();
    g.gain.value = 0.2;
    o.connect(g);
    g.connect(pre);
    nodes.push(o);
  }
  // Metal shriek.
  for (const f of [1480, 1571, 2217]) {
    const o = ctx.createOscillator();
    o.type = 'square';
    o.frequency.setValueAtTime(f * 0.6, t0);
    o.frequency.exponentialRampToValueAtTime(f * 1.35, t0 + 0.25);
    o.frequency.linearRampToValueAtTime(f * 1.2, t0 + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.11, t0);
    g.gain.exponentialRampToValueAtTime(0.01, t0 + dur * 0.8);
    o.connect(g);
    g.connect(pre);
    nodes.push(o);
  }
  // Crash.
  const n = noiseBuffer(ctx, dur);
  const hp = ctx.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.value = 1800;
  const ng = ctx.createGain();
  ng.gain.setValueAtTime(0.9, t0);
  ng.gain.exponentialRampToValueAtTime(0.01, t0 + 0.7);
  n.connect(hp);
  hp.connect(ng);
  ng.connect(pre);
  nodes.push(n);
  // Sub.
  const sub = ctx.createOscillator();
  sub.frequency.setValueAtTime(80, t0);
  sub.frequency.exponentialRampToValueAtTime(26, t0 + 0.4);
  const sg = ctx.createGain();
  sg.gain.setValueAtTime(1.1 * loud, t0);
  sg.gain.exponentialRampToValueAtTime(0.001, t0 + 0.5);
  sub.connect(sg);
  sg.connect(out);
  nodes.push(sub);
  r.done(dur, nodes);
}

/** Whispering in the fog: a few breaths of band-passed noise shaped like syllables, moving across the head. */
export function playHarvestWhisper(vol = 0.5, pan = 0): void {
  const r = rig(pan);
  if (!r) return;
  const { ctx, t0, out } = r;
  const dur = 1.6 + Math.random() * 0.8;
  out.gain.value = vol;
  const n = noiseBuffer(ctx, dur);
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.Q.value = 5;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t0);
  let tt = t0 + 0.05;
  while (tt < t0 + dur - 0.2) {
    const syl = 0.07 + Math.random() * 0.16;
    bp.frequency.setValueAtTime(900 + Math.random() * 2600, tt);
    bp.frequency.linearRampToValueAtTime(1400 + Math.random() * 2000, tt + syl);
    g.gain.setValueAtTime(0.001, tt);
    g.gain.linearRampToValueAtTime(0.5 + Math.random() * 0.5, tt + syl * 0.3);
    g.gain.linearRampToValueAtTime(0.001, tt + syl);
    tt += syl + 0.02 + Math.random() * 0.12;
  }
  n.connect(bp);
  bp.connect(g);
  g.connect(out);
  r.done(dur, [n]);
}

/** A low, slowly beating drone that sits under a torment or the Being for `seconds`. */
export function playHarvestDrone(seconds: number, vol = 0.35): void {
  const r = rig(0);
  if (!r) return;
  const { ctx, t0, out } = r;
  const dur = Math.max(1, seconds);
  out.gain.setValueAtTime(0, t0);
  out.gain.linearRampToValueAtTime(vol, t0 + Math.min(2, dur * 0.3));
  out.gain.setValueAtTime(vol, t0 + dur - Math.min(1.5, dur * 0.3));
  out.gain.linearRampToValueAtTime(0.0001, t0 + dur);
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(220, t0);
  lp.frequency.linearRampToValueAtTime(520, t0 + dur * 0.5);
  lp.frequency.linearRampToValueAtTime(180, t0 + dur);
  lp.connect(out);
  const nodes: AudioScheduledSourceNode[] = [];
  // Two tones a hair apart beat against each other; a tritone above them makes it wrong.
  for (const [f, type, amt] of [[41.2, 'sawtooth', 0.5], [41.9, 'sawtooth', 0.5], [58.3, 'triangle', 0.35], [82.9, 'sine', 0.2]] as [number, OscillatorType, number][]) {
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.value = f;
    const g = ctx.createGain();
    g.gain.value = amt;
    o.connect(g);
    g.connect(lp);
    nodes.push(o);
  }
  // A thin high whine drifting in and out.
  const whine = ctx.createOscillator();
  whine.type = 'sine';
  whine.frequency.setValueAtTime(2960, t0);
  whine.frequency.linearRampToValueAtTime(3110, t0 + dur);
  const wg = ctx.createGain();
  wg.gain.value = 0;
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 0.19;
  const la = ctx.createGain();
  la.gain.value = 0.035;
  lfo.connect(la);
  la.connect(wg.gain);
  whine.connect(wg);
  wg.connect(out);
  nodes.push(whine, lfo);
  r.done(dur, nodes);
}

/** A wet crack: a snapped bone and something tearing after it. */
export function playHarvestCrack(vol = 0.8, pan = 0): void {
  const r = rig(pan);
  if (!r) return;
  const { ctx, t0, out } = r;
  const dur = 0.7;
  out.gain.value = vol;
  const nodes: AudioScheduledSourceNode[] = [];
  // The snap: three very short clicks of filtered noise.
  for (let i = 0; i < 3; i++) {
    const at = t0 + i * (0.035 + Math.random() * 0.03);
    const n = noiseBuffer(ctx, 0.05);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1400 + Math.random() * 2400;
    bp.Q.value = 2;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t0);
    g.gain.setValueAtTime(1, at);
    g.gain.exponentialRampToValueAtTime(0.001, at + 0.045);
    n.connect(bp);
    bp.connect(g);
    g.connect(out);
    nodes.push(n);
  }
  // The tear: low noise dragged down, with a knock under it.
  const tear = noiseBuffer(ctx, dur);
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(1600, t0 + 0.08);
  lp.frequency.exponentialRampToValueAtTime(140, t0 + dur);
  const tg = ctx.createGain();
  tg.gain.setValueAtTime(0, t0);
  tg.gain.setValueAtTime(0.6, t0 + 0.08);
  tg.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  tear.connect(lp);
  lp.connect(tg);
  tg.connect(out);
  nodes.push(tear);
  const knock = ctx.createOscillator();
  knock.frequency.setValueAtTime(150, t0);
  knock.frequency.exponentialRampToValueAtTime(45, t0 + 0.16);
  const kg = ctx.createGain();
  kg.gain.setValueAtTime(0.9, t0);
  kg.gain.exponentialRampToValueAtTime(0.001, t0 + 0.2);
  knock.connect(kg);
  kg.connect(out);
  nodes.push(knock);
  r.done(dur, nodes);
}

/** A music box with a bent comb: a few notes of a lullaby, each one sagging flat. */
export function playHarvestMusicBox(vol = 0.45): void {
  const r = rig(0);
  if (!r) return;
  const { ctx, t0, out } = r;
  out.gain.value = vol;
  const notes = [659.3, 587.3, 523.3, 587.3, 659.3, 622.3, 466.2];
  const step = 0.32;
  const dur = notes.length * step + 1.2;
  const nodes: AudioScheduledSourceNode[] = [];
  notes.forEach((f, i) => {
    const at = t0 + i * step * (1 + i * 0.05);
    for (const [mult, amt] of [[1, 0.5], [3.01, 0.12], [5.4, 0.05]]) {
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.setValueAtTime(f * mult, at);
      o.frequency.linearRampToValueAtTime(f * mult * (0.985 - i * 0.004), at + 0.9);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, t0);
      g.gain.setValueAtTime(amt, at);
      g.gain.exponentialRampToValueAtTime(0.001, at + 0.9);
      o.connect(g);
      g.connect(out);
      nodes.push(o);
    }
  });
  r.done(dur, nodes);
}

/** The thing in the dark: a throat-deep groan that rises as it comes. */
export function playHarvestGroan(vol = 0.6, pan = 0, dur = 1.1): void {
  const r = rig(pan);
  if (!r) return;
  const { ctx, t0, out } = r;
  out.gain.setValueAtTime(0, t0);
  out.gain.linearRampToValueAtTime(vol, t0 + dur * 0.5);
  out.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  const shaper = clipper(ctx, 3);
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(300, t0);
  lp.frequency.exponentialRampToValueAtTime(1100, t0 + dur);
  shaper.connect(lp);
  lp.connect(out);
  const nodes: AudioScheduledSourceNode[] = [];
  // Vocal fry: a saw amplitude-chopped by a slow, uneven pulse.
  const chop = ctx.createGain();
  chop.gain.value = 0.4;
  const pulse = ctx.createOscillator();
  pulse.type = 'square';
  pulse.frequency.setValueAtTime(17, t0);
  pulse.frequency.linearRampToValueAtTime(31, t0 + dur);
  const pa = ctx.createGain();
  pa.gain.value = 0.4;
  pulse.connect(pa);
  pa.connect(chop.gain);
  nodes.push(pulse);
  for (const f of [52, 78.5, 104.6]) {
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(f, t0);
    o.frequency.exponentialRampToValueAtTime(f * 1.5, t0 + dur);
    o.connect(chop);
    nodes.push(o);
  }
  chop.connect(shaper);
  r.done(dur, nodes);
}
