// Sound of Arcade Shooter, synthesized with the Web Audio API: no audio files.
// Every sound is a few oscillators and filtered noise, so it stays tiny and can be tuned in code.
// Browsers only allow sound after a click or a key press, so unlock() is called from those.

const STORAGE_KEY = 'arcade-shooter:sound';

export function createAudio() {
  let ctx = null;
  let master = null;
  let sfx = null;
  let musicBus = null;
  let noiseBuffer = null;
  let drone = null;
  let enabled = readSetting();

  function readSetting() {
    try {
      return window.localStorage.getItem(STORAGE_KEY) !== 'off';
    } catch (error) {
      return true;
    }
  }

  function saveSetting() {
    try {
      window.localStorage.setItem(STORAGE_KEY, enabled ? 'on' : 'off');
    } catch (error) {
      // private mode: the choice just is not remembered
    }
  }

  function unlock() {
    if (!ctx) {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) {
        return;
      }
      ctx = new AudioContext();
      master = ctx.createGain();
      master.gain.value = enabled ? 1 : 0;

      // a gentle limiter, so a pile of explosions never clips
      const limiter = ctx.createDynamicsCompressor();
      limiter.threshold.value = -10;
      limiter.knee.value = 8;
      limiter.ratio.value = 6;
      limiter.attack.value = 0.003;
      limiter.release.value = 0.2;
      master.connect(limiter).connect(ctx.destination);

      sfx = ctx.createGain();
      sfx.gain.value = 0.7;
      sfx.connect(master);
      musicBus = ctx.createGain();
      musicBus.gain.value = 0.32;
      musicBus.connect(master);

      noiseBuffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < data.length; i += 1) {
        data[i] = Math.random() * 2 - 1;
      }
    }
    if (ctx.state === 'suspended') {
      ctx.resume();
    }
  }

  const ready = () => ctx && ctx.state === 'running' && enabled;

  // ----- building blocks -----

  function envelope(gainNode, start, attack, peak, decay) {
    const g = gainNode.gain;
    g.setValueAtTime(0.0001, start);
    g.exponentialRampToValueAtTime(peak, start + attack);
    g.exponentialRampToValueAtTime(0.0001, start + attack + decay);
  }

  function tone({ type = 'sine', from, to = from, attack = 0.004, decay = 0.2, peak = 0.3, at = 0, bus = sfx, detune = 0 }) {
    const start = ctx.currentTime + at;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.detune.value = detune;
    osc.frequency.setValueAtTime(from, start);
    if (to !== from) {
      osc.frequency.exponentialRampToValueAtTime(to, start + attack + decay);
    }
    envelope(gain, start, attack, peak, decay);
    osc.connect(gain).connect(bus);
    osc.start(start);
    osc.stop(start + attack + decay + 0.05);
  }

  function noise({ filter = 'lowpass', from, to = from, q = 0.8, attack = 0.003, decay = 0.3, peak = 0.4, at = 0, bus = sfx }) {
    const start = ctx.currentTime + at;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;
    src.playbackRate.value = 0.8 + Math.random() * 0.4;
    const biquad = ctx.createBiquadFilter();
    biquad.type = filter;
    biquad.Q.value = q;
    biquad.frequency.setValueAtTime(from, start);
    if (to !== from) {
      biquad.frequency.exponentialRampToValueAtTime(to, start + attack + decay);
    }
    const gain = ctx.createGain();
    envelope(gain, start, attack, peak, decay);
    src.connect(biquad).connect(gain).connect(bus);
    src.start(start, Math.random());
    src.stop(start + attack + decay + 0.05);
  }

  const vary = (value, amount = 0.06) => value * (1 + (Math.random() * 2 - 1) * amount);

  // ----- game sounds -----

  const sounds = {
    shot() {
      tone({ type: 'square', from: vary(1250), to: 240, decay: 0.12, peak: 0.07 });
      tone({ type: 'sine', from: vary(180), to: 60, decay: 0.12, peak: 0.25 });
      noise({ filter: 'highpass', from: 3200, decay: 0.06, peak: 0.12 });
    },
    enemyShot() {
      tone({ type: 'sawtooth', from: vary(420), to: 140, decay: 0.2, peak: 0.06 });
      noise({ filter: 'bandpass', from: 900, to: 400, q: 2, decay: 0.16, peak: 0.12 });
    },
    burst() {
      noise({ filter: 'lowpass', from: 3600, to: 180, decay: 0.55, peak: 0.55 });
      tone({ type: 'sine', from: vary(120), to: 38, decay: 0.42, peak: 0.6 });
      noise({ filter: 'highpass', from: 4000, decay: 0.08, peak: 0.18, at: 0.01 });
    },
    bossHit() {
      // metal: a few inharmonic partials that ring briefly
      [1, 2.76, 5.4, 8.93].forEach((ratio, i) => {
        tone({ type: 'triangle', from: vary(190, 0.03) * ratio, decay: 0.5 - i * 0.09, peak: 0.13 / (i + 1) });
      });
      noise({ filter: 'bandpass', from: 1800, to: 500, q: 1.4, decay: 0.25, peak: 0.35 });
      tone({ type: 'sine', from: 95, to: 45, decay: 0.3, peak: 0.45 });
    },
    clash() {
      noise({ filter: 'bandpass', from: 2600, q: 3, decay: 0.12, peak: 0.3 });
      tone({ type: 'square', from: vary(1700), to: 900, decay: 0.07, peak: 0.05 });
    },
    deny() {
      tone({ type: 'square', from: 140, decay: 0.07, peak: 0.06 });
      tone({ type: 'square', from: 110, decay: 0.08, peak: 0.06, at: 0.09 });
    },
    tick() {
      tone({ type: 'sine', from: 1480, decay: 0.05, peak: 0.08 });
    },
    shipDown() {
      noise({ filter: 'lowpass', from: 5000, to: 90, decay: 1.4, peak: 0.7 });
      tone({ type: 'sine', from: 140, to: 28, decay: 1.2, peak: 0.7 });
      tone({ type: 'sawtooth', from: 620, to: 60, decay: 0.9, peak: 0.05 });
    },
    bossChain() {
      noise({ filter: 'lowpass', from: 2400, to: 200, decay: 0.32, peak: 0.42 });
      tone({ type: 'sine', from: vary(90, 0.2), to: 40, decay: 0.3, peak: 0.4 });
    },
    bossDown() {
      noise({ filter: 'lowpass', from: 6000, to: 60, decay: 2.4, peak: 0.8 });
      tone({ type: 'sine', from: 110, to: 22, decay: 2.2, peak: 0.85 });
      noise({ filter: 'highpass', from: 5000, decay: 0.2, peak: 0.3 });
    },
    start() {
      tone({ type: 'sine', from: 330, decay: 0.5, peak: 0.12 });
      tone({ type: 'sine', from: 495, decay: 0.7, peak: 0.1, at: 0.12 });
    },
    level() {
      tone({ type: 'triangle', from: 196, decay: 0.9, peak: 0.12 });
      tone({ type: 'triangle', from: 294, decay: 1.1, peak: 0.1, at: 0.16 });
    },
    win() {
      [262, 330, 392, 523].forEach((f, i) => tone({ type: 'triangle', from: f, decay: 1.4 - i * 0.15, peak: 0.12, at: i * 0.14 }));
    },
    lose() {
      [233, 208, 175].forEach((f, i) => tone({ type: 'triangle', from: f, decay: 1.1, peak: 0.12, at: i * 0.22 }));
    },
  };

  function play(name) {
    if (ready() && sounds[name]) {
      sounds[name]();
    }
  }

  // ----- music: a low, slowly breathing drone, a little tenser on level 2 -----

  function startDrone(level) {
    if (!ctx) {
      return;
    }
    stopDrone();
    const root = level === 2 ? 49 : 55; // G1 / A1
    const now = ctx.currentTime;
    const out = ctx.createGain();
    out.gain.setValueAtTime(0.0001, now);
    out.gain.exponentialRampToValueAtTime(0.5, now + 2.5);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = level === 2 ? 520 : 380;
    filter.Q.value = 2;

    const lfo = ctx.createOscillator();
    const lfoDepth = ctx.createGain();
    lfo.frequency.value = level === 2 ? 0.18 : 0.07;
    lfoDepth.gain.value = level === 2 ? 220 : 160;
    lfo.connect(lfoDepth).connect(filter.frequency);

    const voices = [
      { type: 'sawtooth', f: root, detune: -7, gain: 0.3 },
      { type: 'sawtooth', f: root, detune: 7, gain: 0.3 },
      { type: 'sine', f: root / 2, detune: 0, gain: 0.5 },
      { type: 'triangle', f: root * (level === 2 ? 1.414 : 1.5), detune: 3, gain: 0.08 },
    ].map((v) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = v.type;
      osc.frequency.value = v.f;
      osc.detune.value = v.detune;
      g.gain.value = v.gain;
      osc.connect(g).connect(filter);
      osc.start(now);
      return osc;
    });

    filter.connect(out).connect(musicBus);
    lfo.start(now);
    drone = { out, nodes: [...voices, lfo] };
  }

  function stopDrone(fade = 0.8) {
    if (!drone || !ctx) {
      return;
    }
    const { out, nodes } = drone;
    const now = ctx.currentTime;
    out.gain.cancelScheduledValues(now);
    out.gain.setValueAtTime(Math.max(0.0001, out.gain.value), now);
    out.gain.exponentialRampToValueAtTime(0.0001, now + fade);
    nodes.forEach((node) => node.stop(now + fade + 0.05));
    drone = null;
  }

  // pause: everything holds where it is
  function suspend() {
    if (ctx && ctx.state === 'running') {
      ctx.suspend();
    }
  }

  function resume() {
    if (ctx && ctx.state === 'suspended') {
      ctx.resume();
    }
  }

  function setEnabled(value) {
    enabled = value;
    saveSetting();
    if (master) {
      master.gain.setTargetAtTime(enabled ? 1 : 0, ctx.currentTime, 0.03);
    }
  }

  return {
    unlock,
    play,
    startDrone,
    stopDrone,
    suspend,
    resume,
    toggle: () => setEnabled(!enabled),
    isEnabled: () => enabled,
  };
}
