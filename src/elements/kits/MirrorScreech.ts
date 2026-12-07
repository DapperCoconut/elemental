import { audioContext, isReady, sfxBusNode } from '../../audio/Synth';

/**
 * Mirror's ghoul screech — built by hand on the WebAudio graph rather than from a library recipe,
 * because no recipe is allowed to be this loud or this wrong. Layers:
 *
 * - a cluster of detuned sawtooths that glide *up* a tritone and wobble against each other,
 * - a ring-modulated shriek an octave above, gated so it stutters like a throat catching,
 * - a burst of band-passed noise sweeping down (the breath behind it),
 * - a sub thump at the very start, felt more than heard,
 *
 * all through a hard waveshaper so it clips like a voice too big for the speaker.
 * `loud` 1 is the victim's own jumpscare; lower for someone watching it happen.
 */
export function playMirrorScreech(loud = 1, pan = 0): void {
  const ctx = audioContext();
  const bus = sfxBusNode();
  if (!ctx || !bus || !isReady()) return;
  const t0 = ctx.currentTime + 0.01;
  const dur = 1.25;

  const out = ctx.createGain();
  out.gain.setValueAtTime(0, t0);
  out.gain.linearRampToValueAtTime(0.9 * loud, t0 + 0.02);
  out.gain.setValueAtTime(0.9 * loud, t0 + dur * 0.55);
  out.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  const panner = ctx.createStereoPanner();
  panner.pan.value = Math.max(-1, Math.min(1, pan));
  out.connect(panner);
  panner.connect(bus);

  // Hard clip.
  const shaper = ctx.createWaveShaper();
  const curve = new Float32Array(1024);
  for (let i = 0; i < curve.length; i++) {
    const x = (i / (curve.length - 1)) * 2 - 1;
    curve[i] = Math.tanh(x * 6) * 0.8;
  }
  shaper.curve = curve;
  shaper.connect(out);

  const pre = ctx.createGain();
  pre.gain.value = 0.35;
  pre.connect(shaper);

  const stop = t0 + dur + 0.05;
  const nodes: AudioScheduledSourceNode[] = [];

  // Detuned saw cluster, gliding up a tritone with a sick vibrato.
  const vib = ctx.createOscillator();
  vib.frequency.value = 11;
  const vibAmt = ctx.createGain();
  vibAmt.gain.value = 38;
  vib.connect(vibAmt);
  nodes.push(vib);
  for (const det of [-31, -7, 0, 13, 29]) {
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(640, t0);
    o.frequency.exponentialRampToValueAtTime(905, t0 + 0.35);
    o.frequency.exponentialRampToValueAtTime(1180, t0 + dur * 0.8);
    o.frequency.exponentialRampToValueAtTime(520, t0 + dur);
    o.detune.value = det * 3;
    vibAmt.connect(o.frequency);
    const g = ctx.createGain();
    g.gain.value = 0.22;
    o.connect(g);
    g.connect(pre);
    nodes.push(o);
  }

  // Ring-modulated shriek, stuttering.
  const car = ctx.createOscillator();
  car.type = 'square';
  car.frequency.setValueAtTime(1900, t0);
  car.frequency.exponentialRampToValueAtTime(2600, t0 + dur * 0.7);
  const mod = ctx.createOscillator();
  mod.frequency.setValueAtTime(173, t0);
  mod.frequency.linearRampToValueAtTime(311, t0 + dur);
  const ring = ctx.createGain();
  ring.gain.value = 0;
  mod.connect(ring.gain);
  car.connect(ring);
  const gate = ctx.createGain();
  gate.gain.setValueAtTime(0, t0);
  // A throat catching: irregular on/off.
  let tt = t0 + 0.04;
  let on = true;
  while (tt < t0 + dur) {
    gate.gain.setValueAtTime(on ? 0.5 : 0.05, tt);
    tt += on ? 0.05 + Math.random() * 0.12 : 0.015 + Math.random() * 0.04;
    on = !on;
  }
  ring.connect(gate);
  gate.connect(pre);
  nodes.push(car, mod);

  // Breath: band-passed noise sweeping down.
  const len = Math.floor(ctx.sampleRate * dur);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  const noise = ctx.createBufferSource();
  noise.buffer = buf;
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.Q.value = 3;
  bp.frequency.setValueAtTime(5200, t0);
  bp.frequency.exponentialRampToValueAtTime(900, t0 + dur);
  const ng = ctx.createGain();
  ng.gain.value = 0.9;
  noise.connect(bp);
  bp.connect(ng);
  ng.connect(pre);
  nodes.push(noise);

  // Sub thump.
  const sub = ctx.createOscillator();
  sub.type = 'sine';
  sub.frequency.setValueAtTime(90, t0);
  sub.frequency.exponentialRampToValueAtTime(30, t0 + 0.3);
  const sg = ctx.createGain();
  sg.gain.setValueAtTime(1.2 * loud, t0);
  sg.gain.exponentialRampToValueAtTime(0.001, t0 + 0.35);
  sub.connect(sg);
  sg.connect(panner);
  nodes.push(sub);

  for (const n of nodes) { n.start(t0); n.stop(stop); }
  window.setTimeout(() => { try { out.disconnect(); panner.disconnect(); } catch { /* gone */ } }, (dur + 0.4) * 1000);
}
