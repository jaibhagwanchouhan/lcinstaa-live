// 100% Web Audio API Warm Felt-Piano Synthesizer
// Supports both live real-time AudioContext and sample-accurate OfflineAudioContext.

export class FeltPianoSynth {
  constructor(ctx, destination = null) {
    this.ctx = ctx;
    this.destination = destination || ctx.destination;

    // Dynamics compressor to keep layered piano chords smooth & never clipped
    this.compressor = ctx.createDynamicsCompressor();
    this.compressor.threshold.setValueAtTime(-16, 0);
    this.compressor.knee.setValueAtTime(14, 0);
    this.compressor.ratio.setValueAtTime(3.2, 0);
    this.compressor.attack.setValueAtTime(0.008, 0);
    this.compressor.release.setValueAtTime(0.24, 0);

    // Master acoustic warmth EQ (softens high end like wool/felt dampers)
    this.warmFilter = ctx.createBiquadFilter();
    this.warmFilter.type = 'lowpass';
    this.warmFilter.frequency.setValueAtTime(4200, 0);
    this.warmFilter.Q.setValueAtTime(0.45, 0);

    this.masterGain = ctx.createGain();
    this.masterGain.gain.setValueAtTime(0.86, 0);

    // Procedural wooden room impulse reverb (no external audio assets needed)
    this.convolver = ctx.createConvolver();
    this.convolver.buffer = this._createWarmRoomImpulse(ctx, 1.55);

    this.dryGain = ctx.createGain();
    this.dryGain.gain.setValueAtTime(0.76, 0);

    this.wetGain = ctx.createGain();
    this.wetGain.gain.setValueAtTime(0.28, 0);

    this.compressor.connect(this.warmFilter);
    this.warmFilter.connect(this.dryGain);
    this.warmFilter.connect(this.convolver);
    this.convolver.connect(this.wetGain);
    this.dryGain.connect(this.masterGain);
    this.wetGain.connect(this.masterGain);
    this.masterGain.connect(this.destination);

    // Pre-generate tiny noise buffer for felt hammer attack transient
    this.hammerBuffer = this._createHammerNoise(ctx);
  }

  _createWarmRoomImpulse(ctx, seconds) {
    const rate = ctx.sampleRate;
    const length = Math.floor(rate * seconds);
    const buffer = ctx.createBuffer(2, length, rate);
    // Deterministic LCG so impulse response is silky & stable
    let seed = 13379;
    const nextNoise = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return (seed / 4294967296) * 2 - 1;
    };

    for (let ch = 0; ch < 2; ch++) {
      const data = buffer.getChannelData(ch);
      let lp = 0;
      const preDelay = Math.floor(0.011 * rate);
      for (let i = 0; i < length; i++) {
        if (i < preDelay) {
          data[i] = 0;
          continue;
        }
        const decay = Math.pow(1 - (i - preDelay) / (length - preDelay), 2.8);
        // One-pole lowpass so reverb tail is woody/warm, not hissy
        lp = lp * 0.72 + nextNoise() * 0.28;
        data[i] = lp * decay * 0.48;
      }
    }
    return buffer;
  }

  _createHammerNoise(ctx) {
    const length = Math.floor(ctx.sampleRate * 0.028);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let seed = 91823;
    for (let i = 0; i < length; i++) {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      const env = Math.pow(1 - i / length, 2.2);
      data[i] = ((seed / 4294967296) * 2 - 1) * env;
    }
    return buffer;
  }

  scheduleEvent(ev, whenTime) {
    if (whenTime < 0) return;
    if (ev.type === 'chord') {
      ev.freqs.forEach((freq, idx) => {
        // Slight organic roll like a pianist gently brushing a warm chord
        this.scheduleNote(
          freq,
          whenTime + idx * 0.028,
          ev.duration,
          ev.velocity,
          ev.pan || 0
        );
      });
    } else {
      this.scheduleNote(
        ev.freq,
        whenTime,
        ev.duration,
        ev.velocity,
        ev.pan || 0
      );
    }
  }

  scheduleNote(freq, startTime, duration, velocity = 0.6, pan = 0) {
    const ctx = this.ctx;
    const t0 = Math.max(0.001, startTime);
    const decayTime = Math.max(0.85, duration * 1.15);
    const endTime = t0 + decayTime + 0.15;

    const voiceGain = ctx.createGain();
    const peakGain = Math.min(0.46, 0.18 + velocity * 0.28);

    // Acoustic felt-piano amplitude envelope: crisp soft hammer rise followed by smooth natural string decay
    voiceGain.gain.setValueAtTime(0.0001, t0);
    voiceGain.gain.linearRampToValueAtTime(peakGain, t0 + 0.009);
    voiceGain.gain.exponentialRampToValueAtTime(
      Math.max(0.0005, peakGain * 0.36),
      t0 + 0.28
    );
    voiceGain.gain.exponentialRampToValueAtTime(
      Math.max(0.0003, peakGain * 0.08),
      t0 + decayTime * 0.78
    );
    voiceGain.gain.exponentialRampToValueAtTime(0.0001, endTime);

    // Dynamic low-pass wool-damper envelope: warm transient bloom tapering smoothly into wood body
    const toneFilter = ctx.createBiquadFilter();
    toneFilter.type = 'lowpass';
    const openCutoff = Math.min(3100, 620 + velocity * 1450 + freq * 0.9);
    const tailCutoff = Math.max(260, freq * 1.15);
    toneFilter.frequency.setValueAtTime(openCutoff, t0);
    toneFilter.frequency.exponentialRampToValueAtTime(
      tailCutoff,
      t0 + Math.min(0.7, decayTime * 0.55)
    );

    // Stereo positioning subtle L/R per eye lane
    let outNode = voiceGain;
    if (typeof ctx.createStereoPanner === 'function') {
      const panner = ctx.createStereoPanner();
      panner.pan.setValueAtTime(Math.max(-0.45, Math.min(0.45, pan)), t0);
      voiceGain.connect(panner);
      outNode = panner;
    }

    toneFilter.connect(voiceGain);
    outNode.connect(this.compressor);

    // Warm piano string partials (mostly pure fundamental + gentle 2nd/3rd shimmer, zero organ buzz)
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const osc3 = ctx.createOscillator();

    const g1 = ctx.createGain();
    const g2 = ctx.createGain();
    const g3 = ctx.createGain();

    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(freq, t0);
    g1.gain.setValueAtTime(0.78, t0);

    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(freq * 2, t0);
    osc2.detune.setValueAtTime(1.1, t0);
    g2.gain.setValueAtTime(0.15, t0);

    osc3.type = 'sine';
    osc3.frequency.setValueAtTime(freq * 3, t0);
    osc3.detune.setValueAtTime(-1.5, t0);
    g3.gain.setValueAtTime(0.035, t0);

    osc1.connect(g1).connect(toneFilter);
    osc2.connect(g2).connect(toneFilter);
    osc3.connect(g3).connect(toneFilter);

    // Subtle soft felt hammer thump at string strike
    const hammerSrc = ctx.createBufferSource();
    hammerSrc.buffer = this.hammerBuffer;
    const hammerFilter = ctx.createBiquadFilter();
    hammerFilter.type = 'bandpass';
    hammerFilter.frequency.setValueAtTime(480, t0);
    hammerFilter.Q.setValueAtTime(1.1, t0);
    const hammerGain = ctx.createGain();
    hammerGain.gain.setValueAtTime(velocity * 0.16, t0);
    hammerSrc.connect(hammerFilter).connect(hammerGain).connect(voiceGain);

    osc1.start(t0);
    osc2.start(t0);
    osc3.start(t0);
    hammerSrc.start(t0);

    osc1.stop(endTime + 0.02);
    osc2.stop(endTime + 0.02);
    osc3.stop(endTime + 0.02);
  }
}
