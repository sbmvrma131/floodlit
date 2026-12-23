// Every sound is synthesised here, so the page carries no audio files.
export function createSound() {
  let ac, out, crowd, muted = false;
  const start = () => {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
    ac = new A(); out = ac.createGain(); out.gain.value = muted ? 0 : .8; const lim = ac.createDynamicsCompressor(); out.connect(lim); lim.connect(ac.destination);
    const n = noise(4), lp = ac.createBiquadFilter(), g = ac.createGain(); n.loop = true; lp.type = 'bandpass'; lp.frequency.value = 520; lp.Q.value = .45; g.gain.value = .05; n.connect(lp); lp.connect(g); g.connect(out); n.start(); crowd = { g, lp };
  };
  const noise = s => { const b = ac.createBuffer(1, ac.sampleRate * s, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; const n = ac.createBufferSource(); n.buffer = b; return n; };
  const env = (peak, a, d) => { const g = ac.createGain(), t = ac.currentTime; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + d); g.connect(out); return g; };
  const tone = (f, f2, dur, peak, type = 'sine', a = .004) => { const o = ac.createOscillator(), t = ac.currentTime; o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f2, t + dur); o.connect(env(peak, a, dur)); o.start(); o.stop(t + dur + .1); };
  const hiss = (f, f2, dur, peak, q = 1, a = .005, type = 'bandpass') => { const n = noise(dur + .2), b = ac.createBiquadFilter(), t = ac.currentTime; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(f2, t + dur); n.connect(b); b.connect(env(peak, a, dur)); n.start(); n.stop(t + dur + .2); };
  const roar = v => { const t = ac.currentTime; crowd.g.gain.cancelScheduledValues(t); crowd.g.gain.setTargetAtTime(.08 + v * .42, t, .07); crowd.g.gain.setTargetAtTime(.05, t + .7 + v * 1.6, 1.0); crowd.lp.frequency.cancelScheduledValues(t); crowd.lp.frequency.setTargetAtTime(700 + v * 700, t, .08); crowd.lp.frequency.setTargetAtTime(520, t + 1 + v, 1); };
  const S = {
    kick: k => { tone(170 + k * 12, 42, .16, .8); hiss(1800, 400, .06, .5); }, goal: k => { hiss(5200, 1400, .32, .34, .6); roar(.3 + k * .14); }, bar: () => { tone(880, 860, .9, .3, 'triangle'); tone(1337, 1310, .6, .14, 'sine'); },
    save: () => { tone(120, 60, .12, .5); hiss(420, 190, 1.1, .24, .9, .12); }, wipe: () => hiss(500, 3200, .38, .1, .8, .16), leap: () => hiss(300, 1500, .4, .14, .9, .2), fire: () => hiss(900, 180, 1.0, .5, .5, .01, 'lowpass'), fireworks: () => {}, pop: () => { tone(90, 40, .3, .28); hiss(3000, 700, .5, .1); },
    tick: () => tone(1500, 1400, .035, .06, 'square'), bad: () => tone(190, 130, .16, .16, 'sawtooth'), tap: () => tone(520, 640, .05, .08, 'triangle'), good: () => { tone(660, 670, .1, .12, 'triangle'); setTimeout(() => tone(990, 1000, .16, .12, 'triangle'), 80); },
    whistle: () => { for (const [d, l] of [[0, .16], [.22, .42]]) setTimeout(() => { const o = ac.createOscillator(), m = ac.createOscillator(), mg = ac.createGain(), t = ac.currentTime; o.type = 'square'; o.frequency.value = 2350; m.frequency.value = 34; mg.gain.value = 130; m.connect(mg); mg.connect(o.frequency); o.connect(env(.05, .01, l)); o.start(); m.start(); o.stop(t + l + .1); m.stop(t + l + .1); }, d * 1000); },
  };
  return { start, play: (n, k) => { if (ac && !muted && S[n]) S[n](k); }, get muted() { return muted; }, mute(v) { muted = v; if (out) out.gain.setTargetAtTime(v ? 0 : .8, ac.currentTime, .03); } };
}
