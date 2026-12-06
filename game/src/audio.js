// Lumen Drift v4 — synthesised sound.
// One job: every beep and sweep from WebAudio, no audio files, no network.

export function createAudio() {
  let ctx = null;
  let muted = false;

  function ensure() {
    if (ctx) return ctx;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    } catch {
      ctx = null;
    }
    return ctx;
  }

  function tone(freq, dur, type, gain, slideTo) {
    if (muted) return;
    const c = ensure();
    if (!c || c.state === 'suspended') return;
    try {
      const o = c.createOscillator();
      const g = c.createGain();
      o.type = type || 'sine';
      o.frequency.setValueAtTime(freq, c.currentTime);
      if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, c.currentTime + dur);
      g.gain.setValueAtTime(gain || 0.05, c.currentTime);
      g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + dur);
      o.connect(g).connect(c.destination);
      o.start();
      o.stop(c.currentTime + dur + 0.02);
    } catch {
      // Sound is garnish: never let it break the game.
    }
  }

  return {
    unlock() { ensure(); if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {}); },
    toggleMute() { muted = !muted; return muted; },
    get muted() { return muted; },
    pickup() { tone(660, 0.12, 'sine', 0.06, 990); },
    scanTick() { tone(880, 0.05, 'square', 0.02); },
    discover() {
      tone(523, 0.16, 'sine', 0.07);
      setTimeout(() => tone(659, 0.16, 'sine', 0.07), 120);
      setTimeout(() => tone(784, 0.3, 'sine', 0.08), 240);
    },
    salvage() { tone(392, 0.14, 'triangle', 0.06, 523); },
    thud() { tone(90, 0.25, 'sawtooth', 0.09, 55); },
    alarm() { tone(220, 0.3, 'square', 0.05, 330); },
    dock() { tone(440, 0.2, 'sine', 0.06, 660); },
    buy() { tone(587, 0.12, 'triangle', 0.06, 880); },
  };
}
