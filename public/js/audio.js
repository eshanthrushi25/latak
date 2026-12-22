// All sound is made here, no files. The game is fully playable with it off.
let ac, out, muted = localStorage.muted === '1', noise, beat = 0, next = 0, drums = false, heat = 0;
export const isMuted = () => muted;
export function wake() {
  if (ac) return ac.state === 'suspended' && ac.resume();
  try {
    ac = new (window.AudioContext || window.webkitAudioContext)(); out = ac.createGain(); out.gain.value = muted ? 0 : 0.8; out.connect(ac.destination);
    noise = ac.createBuffer(1, ac.sampleRate * 0.3, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    setInterval(tick, 60);
  } catch { ac = null; }
}
export function toggleMute() { muted = !muted; localStorage.muted = muted ? '1' : '0'; if (out) out.gain.value = muted ? 0 : 0.8; return muted; }
export function tone(f, dur, vol, type = 'triangle', to = 0.4, at = 0) {
  if (!ac || muted) return; const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain(); o.type = type;
  o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(Math.max(30, f * to), t + dur); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur); o.connect(g).connect(out); o.start(t); o.stop(t + dur);
}
export function hiss(dur, vol, freq = 1800, at = 0) {
  if (!ac || muted) return; const t = ac.currentTime + at, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noise; f.type = 'bandpass'; f.frequency.value = freq;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur); s.connect(f).connect(g).connect(out); s.start(t); s.stop(t + dur);
}
// What each smashed thing sounds like.
export function crash(kind) {
  if (kind === 'pigeon') for (let i = 0; i < 4; i++) hiss(0.05, 0.16, 1500 + i * 300, i * 0.045); else if (kind === 'laundry' || kind === 'flex') { hiss(0.22, 0.24, 900); tone(240, 0.15, 0.08, 'triangle', 0.5); } else if (kind === 'kite') { hiss(0.08, 0.2, 3200); tone(900, 0.2, 0.08, 'triangle', 0.4); } else if (kind === 'fruit') for (let i = 0; i < 4; i++) tone(210 - i * 25, 0.1, 0.2, 'sine', 0.6, i * 0.05); else { hiss(0.18, 0.34, 2600); for (const [f, at] of [[1900, 0], [1400, 0.05], [2300, 0.09]]) tone(f, 0.09, 0.07, 'square', 0.7, at); tone(130, 0.22, 0.28, 'triangle'); }
}
// A small dhol loop that gets busier with the multiplier. Jugaad Mode adds a wedding band.
const LOW = [1, 0, 0, 1, 0, 0, 1, 0], HIGH = [0, 0, 1, 0, 1, 1, 0, 1], BAND = [587, 587, 698, 587, 880, 784, 698, 784, 587, 587, 698, 587, 523, 587, 698, 587]; let party = false;
function tick() {
  if (!drums || !ac || muted) { next = 0; return; } if (!next) next = ac.currentTime + 0.05;
  while (next < ac.currentTime + 0.15) { const i = beat % 8, at = next - ac.currentTime; if (LOW[i]) tone(120, 0.2, 0.22, 'sine', 0.45, at); if (HIGH[i] && (heat > 0 || party || i % 4 === 0)) hiss(0.06, 0.1 + heat * 0.02, 2400, at); if (party) tone(BAND[beat % 16], 0.13, 0.09, 'sawtooth', 0.99, at); else if (heat > 3) tone(i % 2 ? 392 : 294, 0.09, 0.05, 'square', 1, at); beat++; next += party ? 0.115 : 0.15 - Math.min(0.02, heat * 0.004); }
}
export function setDrums(on, h = 0, jug = false) { drums = on; heat = h; party = jug; }
export const buzz = (p) => { try { if (navigator.userActivation?.hasBeenActive !== false) navigator.vibrate?.(p); } catch { /* not supported */ } };
