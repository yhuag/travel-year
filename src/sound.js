// The soundtrack of a recorded video, made here from oscillators and noise: no audio files, nothing licensed.
// A soft pad under everything, a rush of air on each flight, a bell on each arrival that climbs a scale,
// and a thump as each stamp lands. It plays into the recording only, never out of the speakers.

const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24]; // major pentatonic, in semitones above the root
const ROOT = 392; // G4
const note = (i) => ROOT * 2 ** (SCALE[i % SCALE.length] / 12);

// tl: the timeline being recorded; lead: seconds of still cover before it starts.
// Returns { track, stop } or null where the browser has no Web Audio.
export function makeScore(tl, lead = 0) {
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  const ctx = new Ctx();
  const out = ctx.createMediaStreamDestination();
  const master = ctx.createGain();
  master.gain.value = 0.9;
  master.connect(out);
  const t0 = ctx.currentTime + 0.05 + lead;
  const end = t0 + tl.total;

  const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

  // pad: a held fifth with a slow shimmer, in under the cover and out with the last frame
  const pad = ctx.createGain();
  pad.gain.setValueAtTime(0, t0 - lead);
  pad.gain.linearRampToValueAtTime(0.05, t0 + 1.2);
  pad.gain.setValueAtTime(0.05, Math.max(t0 + 1.2, end - 1.2));
  pad.gain.linearRampToValueAtTime(0, end);
  pad.connect(master);
  for (const [f, detune] of [[ROOT / 4, 0], [ROOT / 4 * 1.5, 4], [ROOT / 2, -5]]) {
    const o = ctx.createOscillator();
    o.type = 'sine'; o.frequency.value = f; o.detune.value = detune;
    o.connect(pad); o.start(t0 - lead); o.stop(end + 0.1);
  }

  const bell = (at, f, level = 0.16) => {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(level, at + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0008, at + 1.1);
    g.connect(master);
    for (const [mult, share] of [[1, 1], [2, 0.35], [3.01, 0.12]]) {
      const o = ctx.createOscillator(), og = ctx.createGain();
      o.type = 'sine'; o.frequency.value = f * mult; og.gain.value = share;
      o.connect(og); og.connect(g); o.start(at); o.stop(at + 1.2);
    }
  };

  const rush = (at, dur, level) => { // air going past: filtered noise that opens up and closes again
    const src = ctx.createBufferSource();
    src.buffer = noise; src.loop = true;
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass'; band.Q.value = 0.8;
    band.frequency.setValueAtTime(350, at);
    band.frequency.linearRampToValueAtTime(1500, at + dur * 0.55);
    band.frequency.linearRampToValueAtTime(500, at + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(level, at + dur * 0.5);
    g.gain.linearRampToValueAtTime(0, at + dur);
    src.connect(band); band.connect(g); g.connect(master);
    src.start(at); src.stop(at + dur + 0.05);
  };

  const thump = (at) => { // a rubber stamp coming down
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(170, at);
    o.frequency.exponentialRampToValueAtTime(55, at + 0.12);
    g.gain.setValueAtTime(0.5, at);
    g.gain.exponentialRampToValueAtTime(0.001, at + 0.2);
    o.connect(g); g.connect(master); o.start(at); o.stop(at + 0.25);
    const src = ctx.createBufferSource(), ng = ctx.createGain();
    src.buffer = noise;
    ng.gain.setValueAtTime(0.12, at);
    ng.gain.exponentialRampToValueAtTime(0.001, at + 0.05);
    src.connect(ng); ng.connect(master); src.start(at); src.stop(at + 0.06);
  };

  tl.legs.forEach((leg, i) => {
    rush(t0 + leg.t0, leg.dur, leg.ground ? 0.03 : 0.09);
    bell(t0 + leg.t0 + leg.dur, note(i));
  });
  for (let i = 0; i < 4; i++) thump(t0 + tl.tOut + 1.0 + i * 0.25 + 0.2);
  bell(t0 + tl.tOut + 2.1, note(0) * 2, 0.1); // the last stamp is down: one bright note to close
  bell(t0 + tl.tOut + 2.1, note(3) * 2, 0.08);

  return { track: out.stream.getAudioTracks()[0], stop: () => ctx.close().catch(() => {}) };
}
