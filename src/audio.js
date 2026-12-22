// Web Audio synthesizer for Silent Pines:
// - Warm celesta/music-box Jingle Bells with spatial proximity to the tree
// - Procedural gusting winter wind bed
// - Soft snow-crunch footsteps

const NOTE_FREQ = {
  C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, G4: 392.00, A4: 440.00, B4: 493.88,
  C5: 523.25, D5: 587.33, E5: 659.25, F5: 698.46, G5: 783.99, A5: 880.00, B5: 987.77,
  C6: 1046.50,
  G3: 196.00, F3: 174.61, E3: 164.81, D3: 146.83, C3: 130.81, A3: 220.00, B3: 246.94,
};

// Classic Jingle Bells chorus + bridge in C major (gentle music-box tempo)
// Each entry: [melodyNote, bassNote, durationInBeats]
const JINGLE_BELLS = [
  // "Jingle bells, jingle bells, jingle all the way"
  ['E5', 'C4', 1], ['E5', null, 1], ['E5', 'G3', 2],
  ['E5', 'C4', 1], ['E5', null, 1], ['E5', 'G3', 2],
  ['E5', 'C4', 1], ['G5', null, 1], ['C5', 'G3', 1.5], ['D5', null, 0.5],
  ['E5', 'C4', 3.5], [null, 'G3', 0.5],

  // "Oh what fun it is to ride in a one-horse open sleigh"
  ['F5', 'F3', 1], ['F5', null, 1], ['F5', 'C4', 1.5], ['F5', null, 0.5],
  ['F5', 'C4', 1], ['E5', null, 1], ['E5', 'G3', 1], ['E5', null, 0.5], ['E5', null, 0.5],
  ['E5', 'D3', 1], ['D5', null, 1], ['D5', 'A3', 1], ['E5', null, 1],
  ['D5', 'G3', 2], ['G5', 'G3', 2],

  // "Jingle bells, jingle bells, jingle all the way"
  ['E5', 'C4', 1], ['E5', null, 1], ['E5', 'G3', 2],
  ['E5', 'C4', 1], ['E5', null, 1], ['E5', 'G3', 2],
  ['E5', 'C4', 1], ['G5', null, 1], ['C5', 'G3', 1.5], ['D5', null, 0.5],
  ['E5', 'C4', 3.5], [null, 'G3', 0.5],

  // "Oh what fun it is to ride in a one-horse open sleigh!"
  ['F5', 'F3', 1], ['F5', null, 1], ['F5', 'C4', 1.5], ['F5', null, 0.5],
  ['F5', 'C4', 1], ['E5', null, 1], ['E5', 'G3', 1], ['E5', null, 0.5], ['E5', null, 0.5],
  ['G5', 'G3', 1], ['G5', null, 1], ['F5', 'G3', 1], ['D5', null, 1],
  ['C5', 'C4', 4],
  [null, null, 2.5], // peaceful pause before gentle repeat
];

export class WinterAudio {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.musicGain = null;
    this.windGain = null;
    this.windFilter = null;
    this.noiseBuffer = null;
    this.enabled = true;
    this.started = false;
    this.noteIndex = 0;
    this.nextNoteTime = 0;
    this.schedulerTimer = null;
    this.stepTimer = 0;
  }

  start() {
    if (this.started) {
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume();
      }
      return;
    }

    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.started = true;

    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = this.enabled ? 0.85 : 0.0;
    this.masterGain.connect(this.ctx.destination);

    // Music bus with gentle stereo shimmer delay
    this.musicGain = this.ctx.createGain();
    this.musicGain.gain.value = 0.22;

    const delayL = this.ctx.createDelay(1.0);
    delayL.delayTime.value = 0.28;
    const delayR = this.ctx.createDelay(1.0);
    delayR.delayTime.value = 0.41;

    const fbL = this.ctx.createGain();
    fbL.gain.value = 0.28;
    const fbR = this.ctx.createGain();
    fbR.gain.value = 0.26;

    const wetFilter = this.ctx.createBiquadFilter();
    wetFilter.type = 'lowpass';
    wetFilter.frequency.value = 2400;

    const wetGain = this.ctx.createGain();
    wetGain.gain.value = 0.35;

    this.musicGain.connect(this.masterGain);
    this.musicGain.connect(delayL);
    this.musicGain.connect(delayR);
    delayL.connect(fbL);
    fbL.connect(delayR);
    delayR.connect(fbR);
    fbR.connect(wetFilter);
    wetFilter.connect(delayL);
    delayL.connect(wetGain);
    delayR.connect(wetGain);
    wetGain.connect(this.masterGain);

    // Noise buffer for wind + snow footsteps
    const sampleRate = this.ctx.sampleRate;
    const length = sampleRate * 4;
    this.noiseBuffer = this.ctx.createBuffer(1, length, sampleRate);
    const data = this.noiseBuffer.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      lastOut = (lastOut + 0.04 * white) / 1.04;
      data[i] = lastOut * 3.2;
    }

    // Continuous wind loop
    const windSrc = this.ctx.createBufferSource();
    windSrc.buffer = this.noiseBuffer;
    windSrc.loop = true;

    this.windFilter = this.ctx.createBiquadFilter();
    this.windFilter.type = 'bandpass';
    this.windFilter.frequency.value = 260;
    this.windFilter.Q.value = 1.6;

    this.windGain = this.ctx.createGain();
    this.windGain.gain.value = 0.08;

    windSrc.connect(this.windFilter);
    this.windFilter.connect(this.windGain);
    this.windGain.connect(this.masterGain);
    windSrc.start();

    // Schedule music box
    this.nextNoteTime = this.ctx.currentTime + 0.4;
    this.schedulerTimer = setInterval(() => this._scheduleNotes(), 120);
  }

  setEnabled(flag) {
    this.enabled = flag;
    if (!this.ctx || !this.masterGain) return;
    if (flag && this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
    const now = this.ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setTargetAtTime(flag ? 0.85 : 0.0, now, 0.12);
  }

  update(dt, windStrength, distToTree, walkSpeedRatio) {
    if (!this.ctx || !this.started) return;
    const now = this.ctx.currentTime;

    // Wind responds to live gusts
    const targetFreq = 190 + windStrength * 340;
    const targetWindVol = 0.045 + windStrength * 0.095;
    this.windFilter.frequency.setTargetAtTime(targetFreq, now, 0.25);
    this.windGain.gain.setTargetAtTime(targetWindVol, now, 0.25);

    // Music swells warmly as you get closer to the Christmas tree
    const proximity = Math.max(0, Math.min(1, 1 - (distToTree - 4) / 34));
    const targetMusicVol = 0.08 + proximity * 0.26;
    this.musicGain.gain.setTargetAtTime(targetMusicVol, now, 0.25);

    // Soft snow crunch footsteps while strolling
    if (walkSpeedRatio > 0.15 && this.enabled) {
      this.stepTimer += dt * (0.85 + walkSpeedRatio * 0.8);
      if (this.stepTimer >= 0.68) {
        this.stepTimer = 0;
        this._playSnowFootstep(0.45 + walkSpeedRatio * 0.55);
      }
    } else {
      this.stepTimer = 0.45;
    }
  }

  playGiftChime() {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const notes = [NOTE_FREQ.C5, NOTE_FREQ.E5, NOTE_FREQ.G5, NOTE_FREQ.C6];
    notes.forEach((freq, idx) => {
      this._playBellTone(freq, now + idx * 0.075, 0.14, 1.4);
    });
  }

  _scheduleNotes() {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const beatSec = 0.44; // ~136 bpm eighth-feel, gentle & cozy

    while (this.nextNoteTime < this.ctx.currentTime + 0.35) {
      const [melody, bass, beats] = JINGLE_BELLS[this.noteIndex];
      if (melody && NOTE_FREQ[melody]) {
        this._playBellTone(NOTE_FREQ[melody], this.nextNoteTime, 0.22, 1.85);
      }
      if (bass && NOTE_FREQ[bass]) {
        this._playBellTone(NOTE_FREQ[bass], this.nextNoteTime, 0.11, 2.2);
      }
      this.nextNoteTime += beats * beatSec;
      this.noteIndex = (this.noteIndex + 1) % JINGLE_BELLS.length;
    }
  }

  _playBellTone(freq, startTime, volume, decay) {
    const osc = this.ctx.createOscillator();
    const overtone = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const overtoneGain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, startTime);

    // Celesta/music-box bell harmonic
    overtone.type = 'triangle';
    overtone.frequency.setValueAtTime(freq * 2.0, startTime);
    overtoneGain.gain.setValueAtTime(0.16, startTime);
    overtoneGain.gain.exponentialRampToValueAtTime(0.001, startTime + decay * 0.35);

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(volume, startTime + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0008, startTime + decay);

    osc.connect(gain);
    overtone.connect(overtoneGain);
    overtoneGain.connect(gain);
    gain.connect(this.musicGain);

    osc.start(startTime);
    overtone.start(startTime);
    osc.stop(startTime + decay + 0.05);
    overtone.stop(startTime + decay + 0.05);
  }

  _playSnowFootstep(intensity) {
    if (!this.ctx || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.playbackRate.value = 0.85 + Math.random() * 0.35;

    const hp = this.ctx.createBiquadFilter();
    hp.type = 'bandpass';
    hp.frequency.value = 1100 + Math.random() * 550;
    hp.Q.value = 0.9;

    const gain = this.ctx.createGain();
    const peak = 0.065 * intensity;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(peak, now + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0005, now + 0.19);

    src.connect(hp);
    hp.connect(gain);
    gain.connect(this.masterGain);

    const offset = Math.random() * 2.5;
    src.start(now, offset, 0.24);
  }
}
