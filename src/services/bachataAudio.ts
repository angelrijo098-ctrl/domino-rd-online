export type BachataTrackId = 'romantica' | 'patio' | 'suave';

export interface BachataTrackInfo {
  id: BachataTrackId;
  name: string;
  bpm: number;
  desc: string;
}

export const BACHATA_TRACKS: BachataTrackInfo[] = [
  { id: 'romantica', name: 'Bachata Romántica', bpm: 124, desc: 'Requinto cálido y bajo melódico' },
  { id: 'patio', name: 'Bachata de Patio', bpm: 132, desc: 'Ritmo sabroso con güira marcada' },
  { id: 'suave', name: 'Bachata Suave', bpm: 112, desc: 'Guitarra acústica relajada de mesa' },
];

// Authentic minor/major bachata progressions (MIDI note numbers)
const PROGRESSIONS: Record<BachataTrackId, { bass: number[]; arp: number[][] }> = {
  romantica: {
    // Am - F - C - G (classic Dominican bachata progression)
    bass: [45, 41, 48, 43],
    arp: [
      [69, 72, 76, 72, 79, 76, 72, 76],
      [65, 69, 72, 69, 77, 72, 69, 72],
      [60, 64, 67, 64, 72, 67, 64, 67],
      [62, 67, 71, 67, 74, 71, 67, 71],
    ],
  },
  patio: {
    // Em - C - G - D
    bass: [40, 48, 43, 38],
    arp: [
      [64, 67, 71, 74, 71, 67, 76, 71],
      [60, 64, 67, 72, 67, 64, 72, 67],
      [62, 67, 71, 74, 71, 67, 79, 74],
      [62, 66, 69, 74, 69, 66, 76, 69],
    ],
  },
  suave: {
    // Dm - Bb - F - A7
    bass: [38, 46, 41, 45],
    arp: [
      [62, 65, 69, 65, 74, 69, 65, 69],
      [62, 65, 70, 65, 74, 70, 65, 70],
      [60, 65, 69, 65, 72, 69, 65, 69],
      [61, 64, 69, 64, 73, 69, 64, 69],
    ],
  },
};

function midiToHz(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

class BachataMusicEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private timer: number | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private step = 0;
  private running = false;
  private trackId: BachataTrackId = 'romantica';
  private volume = 0.45; // 0..1

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.volume;
      this.masterGain.connect(this.ctx.destination);

      // Build reusable short noise buffer for güira scrape
      const sampleRate = this.ctx.sampleRate;
      const len = Math.floor(sampleRate * 0.14);
      const buffer = this.ctx.createBuffer(1, len, sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buffer;
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public setVolume(vol01: number) {
    this.volume = Math.max(0, Math.min(1, vol01));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.04);
    }
  }

  public setTrack(trackId: BachataTrackId) {
    this.trackId = trackId;
    if (this.running) {
      this.stop();
      this.start(trackId, this.volume);
    }
  }

  public start(trackId?: BachataTrackId, vol01?: number) {
    if (trackId) this.trackId = trackId;
    if (typeof vol01 === 'number') this.volume = Math.max(0, Math.min(1, vol01));
    if (this.running) {
      this.setVolume(this.volume);
      return;
    }
    const ctx = this.ensureContext();
    if (!ctx) return;

    this.running = true;
    const track = BACHATA_TRACKS.find((t) => t.id === this.trackId) ?? BACHATA_TRACKS[0];
    const eighthMs = (60 / track.bpm / 2) * 1000;

    this.tick();
    this.timer = window.setInterval(() => this.tick(), eighthMs);
  }

  public stop() {
    this.running = false;
    if (this.timer !== null) {
      window.clearInterval(this.timer);
      this.timer = null;
    }
  }

  private playRequinto(midi: number, time: number, accent: boolean) {
    if (!this.ctx || !this.masterGain) return;
    const osc = this.ctx.createOscillator();
    const harm = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();

    osc.type = 'triangle';
    harm.type = 'sine';
    const hz = midiToHz(midi);
    osc.frequency.setValueAtTime(hz, time);
    harm.frequency.setValueAtTime(hz * 2, time);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(accent ? 2800 : 2100, time);
    filter.frequency.exponentialRampToValueAtTime(700, time + 0.34);

    const peak = accent ? 0.14 : 0.09;
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(peak, time + 0.009);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.38);

    const harmGain = this.ctx.createGain();
    harmGain.gain.value = 0.22;

    osc.connect(filter);
    harm.connect(harmGain);
    harmGain.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);

    osc.start(time);
    harm.start(time);
    osc.stop(time + 0.42);
    harm.stop(time + 0.42);
  }

  private playBass(midi: number, time: number, duration: number) {
    if (!this.ctx || !this.masterGain) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(midiToHz(midi), time);

    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(0.24, time + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(time);
    osc.stop(time + duration + 0.04);
  }

  private playBongo(time: number, high: boolean, tap: boolean) {
    if (!this.ctx || !this.masterGain) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    const startHz = high ? (tap ? 340 : 285) : 160;
    osc.frequency.setValueAtTime(startHz, time);
    osc.frequency.exponentialRampToValueAtTime(high ? 135 : 72, time + 0.09);

    const peak = tap ? 0.16 : 0.11;
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(peak, time + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.12);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(time);
    osc.stop(time + 0.14);
  }

  private playGuira(time: number, accented: boolean) {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = accented ? 5600 : 4800;
    filter.Q.value = 3.2;

    const gain = this.ctx.createGain();
    const peak = accented ? 0.055 : 0.025;
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(peak, time + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + (accented ? 0.095 : 0.055));

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start(time);
  }

  private tick() {
    if (!this.ctx || !this.running) return;
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
      return;
    }

    const now = this.ctx.currentTime + 0.01;
    const prog = PROGRESSIONS[this.trackId];
    const barIndex = Math.floor(this.step / 8) % prog.bass.length;
    const beatInBar = this.step % 8; // 8 eighth-notes per 4/4 bachata bar

    // Bachata requinto arpeggio on every eighth-note with feel
    const note = prog.arp[barIndex][beatInBar];
    const accent = beatInBar === 0 || beatInBar === 3 || beatInBar === 6;
    this.playRequinto(note, now, accent);

    // Classic Dominican bachata bass pattern (1, 2-and, 3, 4-tap)
    const root = prog.bass[barIndex];
    if (beatInBar === 0) this.playBass(root, now, 0.36);
    else if (beatInBar === 3) this.playBass(root + 7, now, 0.24);
    else if (beatInBar === 4) this.playBass(root, now, 0.28);
    else if (beatInBar === 6) this.playBass(root + 12, now, 0.16);

    // Classic bachata bongo groove (tap emphasis on beat 4 = step 6)
    if (beatInBar === 0) this.playBongo(now, false, false);
    else if (beatInBar === 2) this.playBongo(now, true, false);
    else if (beatInBar === 4) this.playBongo(now, false, false);
    else if (beatInBar === 6) this.playBongo(now, true, true);

    // Güira scrape texture (stronger on 'patio')
    const isPatio = this.trackId === 'patio';
    if (beatInBar % 2 === 0 || isPatio) {
      this.playGuira(now, beatInBar === 2 || beatInBar === 6);
    }

    this.step = (this.step + 1) % 32;
  }
}

export const bachataEngine = new BachataMusicEngine();
