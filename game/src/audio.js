// Topple Lab's sounds: a few synthesized blips from the Web Audio API, no
// audio files. The context is created on the first user gesture, so a page
// that only screenshots never needs one.

let context = null;

/** The shared audio context, made on first use. */
function audioContext() {
  if (context === null) {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return null;
    context = new AudioContextClass();
  }
  if (context.state === 'suspended') context.resume();
  return context;
}

/** A short tone: frequency, duration, shape and volume. */
function tone(freq, duration, type, volume, when) {
  const ctx = audioContext();
  if (ctx === null) return;
  const oscillator = ctx.createOscillator();
  const gain = ctx.createGain();
  oscillator.type = type;
  oscillator.frequency.value = freq;
  gain.gain.setValueAtTime(volume, ctx.currentTime + when);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + when + duration);
  oscillator.connect(gain);
  gain.connect(ctx.destination);
  oscillator.start(ctx.currentTime + when);
  oscillator.stop(ctx.currentTime + when + duration);
}

/** A short burst of noise, for a snap or a thud. */
function noise(duration, volume, when, lowpass) {
  const ctx = audioContext();
  if (ctx === null) return;
  const length = Math.floor(ctx.sampleRate * duration);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = lowpass;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(volume, ctx.currentTime + when);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + when + duration);
  source.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  source.start(ctx.currentTime + when);
}

/** A part placed: a wooden thock. */
export function playPlace() {
  tone(220, 0.08, 'triangle', 0.15, 0);
  noise(0.05, 0.08, 0, 1200);
}

/** A beam snapped: a sharp crack. */
export function playBreak() {
  noise(0.12, 0.25, 0, 2500);
  tone(140, 0.1, 'square', 0.08, 0);
}

/** A soft bounce. */
export function playBounce(strength) {
  if (strength < 0.25) return;
  tone(120 + strength * 80, 0.07, 'sine', 0.1 * strength, 0);
}

/** A ball landed in the cup: a happy two-note chime. */
export function playCup() {
  tone(660, 0.12, 'sine', 0.18, 0);
  tone(880, 0.18, 'sine', 0.18, 0.1);
}

/** A rocket launched: a rising whoosh. */
export function playLaunch() {
  noise(0.35, 0.2, 0, 900);
  tone(180, 0.3, 'sawtooth', 0.06, 0);
  tone(360, 0.3, 'sawtooth', 0.05, 0.08);
}

/** The star touched: a bright three-note sparkle. */
export function playStar() {
  tone(1046, 0.12, 'sine', 0.18, 0);
  tone(1318, 0.12, 'sine', 0.18, 0.08);
  tone(1568, 0.22, 'sine', 0.2, 0.16);
}

/** The result: a little fanfare for a good wreck. */
export function playWin(good) {
  if (good) {
    tone(523, 0.12, 'triangle', 0.18, 0);
    tone(659, 0.12, 'triangle', 0.18, 0.1);
    tone(784, 0.22, 'triangle', 0.2, 0.2);
  } else {
    tone(330, 0.15, 'triangle', 0.14, 0);
    tone(262, 0.2, 'triangle', 0.14, 0.12);
  }
}
