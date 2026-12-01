// Tiny synthesized sounds, no audio files: every effect is an oscillator or a burst of
// filtered noise through the Web Audio API. The context is created on the first user gesture,
// so the game stays silent until it is played.

export function createAudio() {
  let context = null;
  let master = null;
  let muted = false;

  function ensure() {
    if (context !== null) return true;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = 0.25;
      master.connect(context.destination);
    } catch {
      return false;
    }
    return true;
  }

  function unlock() {
    if (ensure() && context.state === 'suspended') context.resume().catch(() => {});
  }

  function tone(freq, endFreq, duration, type, volume, when) {
    if (!ensure() || muted) return;
    const t0 = context.currentTime + (when ?? 0);
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, endFreq), t0 + duration);
    gain.gain.setValueAtTime(volume, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + duration);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t0);
    osc.stop(t0 + duration + 0.02);
  }

  function noise(duration, volume, cutoff) {
    if (!ensure() || muted) return;
    const length = Math.max(1, Math.floor(context.sampleRate * duration));
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = context.createBufferSource();
    source.buffer = buffer;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = cutoff;
    const gain = context.createGain();
    gain.gain.value = volume;
    source.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    source.start();
  }

  return {
    unlock,
    shoot() {
      tone(720, 240, 0.09, 'square', 0.12);
    },
    explosion() {
      noise(0.22, 0.35, 900);
      tone(160, 40, 0.25, 'sawtooth', 0.2);
    },
    pickup(step) {
      // The chime climbs with the combo chain: a higher chain sings higher.
      const base = 520 * Math.pow(1.059, Math.min(step, 12));
      tone(base, base, 0.09, 'sine', 0.18);
      tone(base * 1.5, base * 1.5, 0.12, 'sine', 0.12, 0.05);
    },
    hit() {
      noise(0.3, 0.4, 500);
      tone(110, 30, 0.35, 'sawtooth', 0.3);
    },
    dash() {
      noise(0.14, 0.2, 2400);
    },
    wave() {
      tone(392, 392, 0.1, 'triangle', 0.2);
      tone(523, 523, 0.1, 'triangle', 0.2, 0.09);
      tone(659, 659, 0.16, 'triangle', 0.22, 0.18);
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
  };
}
