import type { ChickenKind } from './chickens';
import type { SoundEvent } from './engine';

/**
 * All sound is synthesised with the Web Audio API: no audio files to download or license.
 * Effects are short synth patches; the music is a small step sequencer playing a cheerful
 * loop (bass, off-beat chords, marimba melody and light drums).
 */

const STORAGE_KEY = 'kippetje:audio';
const MUSIC_GAIN = 0.32;
/** Music tempo at the start of a run and the most it ever speeds up to. */
const BPM_MIN = 108;
const BPM_MAX = 140;

export interface AudioSettings {
	music: boolean;
	sfx: boolean;
}

type Mood = 'play' | 'paused' | 'off';

const midi = (n: number) => 440 * Math.pow(2, (n - 69) / 12);

// C major, eight bars: C Am F G C Am Dm G (root notes, MIDI).
const PROGRESSION = [48, 45, 41, 43, 48, 45, 50, 43];
const CHORDS: Record<number, number[]> = {
	48: [60, 64, 67],
	45: [57, 60, 64],
	41: [53, 57, 60],
	43: [55, 59, 62],
	50: [50 + 12, 53 + 12, 57 + 12]
};
const SCALE = [0, 2, 4, 7, 9]; // major pentatonic

function mulberry32(seed: number) {
	return () => {
		seed |= 0;
		seed = (seed + 0x6d2b79f5) | 0;
		let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

/** An eight-bar melody: one MIDI note (or null) per eighth note. */
function composePhrase(seed: number): (number | null)[] {
	const rng = mulberry32(seed);
	const notes: (number | null)[] = [];
	const pool: number[] = [];
	for (const oct of [72, 84]) for (const s of SCALE) pool.push(oct + s);
	let idx = 4;
	for (let bar = 0; bar < 8; bar++) {
		const chord = CHORDS[PROGRESSION[bar]].map((n) => (n % 12) + 72);
		for (let step = 0; step < 8; step++) {
			const strong = step % 4 === 0;
			const play = strong ? rng() < 0.85 : rng() < (step % 2 ? 0.35 : 0.55);
			if (!play || (bar % 4 === 3 && step > 4)) {
				notes.push(null);
				continue;
			}
			if (strong) {
				// Land on a chord tone on the strong beats.
				const target = chord[Math.floor(rng() * chord.length)];
				idx = pool.reduce(
					(best, n, i) => (Math.abs(n - target) < Math.abs(pool[best] - target) ? i : best),
					0
				);
			} else {
				idx = Math.max(0, Math.min(pool.length - 1, idx + Math.round((rng() - 0.5) * 3)));
			}
			notes.push(pool[idx]);
		}
	}
	return notes;
}

export class GameAudio {
	settings: AudioSettings = { music: true, sfx: true };

	private ctx: AudioContext | null = null;
	private master!: GainNode;
	private sfxBus!: GainNode;
	private musicBus!: GainNode;
	private musicFilter!: BiquadFilterNode;
	private reverb!: ConvolverNode;
	private noise!: AudioBuffer;

	private mood: Mood = 'off';
	private intensity = 0;
	private timer: ReturnType<typeof setInterval> | null = null;
	private nextStepTime = 0;
	/** Alternates the plofkip tick between two pitches (tick, tock). */
	private tickTock = false;
	private step = 0;
	private phrases = [composePhrase(11), composePhrase(23)];

	constructor() {
		try {
			const saved = JSON.parse(
				localStorage.getItem(STORAGE_KEY) ?? 'null'
			) as Partial<AudioSettings> | null;
			if (saved) this.settings = { music: saved.music !== false, sfx: saved.sfx !== false };
		} catch {
			// Ignore unreadable settings.
		}
	}

	/** Must be called from a user gesture (click / key press) before anything is audible. */
	unlock() {
		if (!this.ctx) {
			this.build();
			// A run may already be going (e.g. started before the first gesture reached us).
			if (this.mood !== 'off') this.startLoop();
		}
		if (this.ctx?.state === 'suspended') void this.ctx.resume();
	}

	setMusic(on: boolean) {
		this.settings.music = on;
		this.save();
		if (this.ctx) this.ramp(this.musicBus.gain, on ? MUSIC_GAIN : 0, 0.3);
	}

	setSfx(on: boolean) {
		this.settings.sfx = on;
		this.save();
		if (this.ctx) this.ramp(this.sfxBus.gain, on ? 0.75 : 0, 0.05);
	}

	/** 0 at the start of a run, 1 once it is hectic: the music speeds up and gets busier. */
	setIntensity(v: number) {
		this.intensity = Math.max(0, Math.min(1, v));
	}

	setMood(mood: Mood) {
		if (mood === this.mood) return;
		const prev = this.mood;
		this.mood = mood;
		if (!this.ctx) return;
		const now = this.ctx.currentTime;
		if (mood === 'play') {
			this.musicFilter.frequency.setTargetAtTime(18000, now, 0.1);
			if (prev === 'off') this.startLoop();
		} else if (mood === 'paused') {
			this.musicFilter.frequency.setTargetAtTime(500, now, 0.15);
		} else {
			this.ramp(this.musicBus.gain, 0, 0.6);
			setTimeout(() => {
				if (this.mood === 'off' && this.timer) {
					clearInterval(this.timer);
					this.timer = null;
				}
			}, 800);
		}
	}

	play(e: SoundEvent) {
		if (!this.ctx || !this.settings.sfx) return;
		const t = this.ctx.currentTime + 0.005;
		switch (e.type) {
			case 'jump':
				return this.jump(t);
			case 'land':
				return this.land(t);
			case 'cluck':
				return this.cluck(t, e.kind, e.pan);
			case 'crow':
				return this.crow(t, e.pan);
			case 'hit':
				return this.hit(t, e.kind, e.pan);
			case 'golden':
				return this.golden(t, e.pan);
			case 'life':
				return this.life(t, e.pan);
			case 'boing':
				return this.boing(t, e.pan, e.strength);
			case 'whistle':
				return this.whistle(t, e.pan);
			case 'dash':
				return this.dash(t, e.pan);
			case 'tick':
				return this.tick(t, e.pan, e.urgency);
			case 'boom':
				return this.boom(t, e.pan);
			case 'zap':
				return this.zap(t, e.pan);
			case 'gameover':
				return this.gameOver(t);
		}
	}

	fanfare() {
		if (!this.ctx || !this.settings.sfx) return;
		const t = this.ctx.currentTime + 0.05;
		[72, 76, 79, 84].forEach((n, i) => this.bell(t + i * 0.11, midi(n), 0.9, 0.16, 0));
		for (const n of [72, 76, 79]) this.bell(t + 0.5, midi(n), 1.6, 0.1, 0);
	}

	dispose() {
		if (this.timer) clearInterval(this.timer);
		this.timer = null;
		void this.ctx?.close();
		this.ctx = null;
	}

	// ------------------------------------------------------------ setup

	private save() {
		try {
			localStorage.setItem(STORAGE_KEY, JSON.stringify(this.settings));
		} catch {
			// Private mode etc.
		}
	}

	private build() {
		const ctx = (this.ctx = new AudioContext({ latencyHint: 'interactive' }));
		const comp = ctx.createDynamicsCompressor();
		comp.threshold.value = -14;
		comp.ratio.value = 4;
		this.master = ctx.createGain();
		this.master.gain.value = 0.9;
		this.master.connect(comp).connect(ctx.destination);

		this.reverb = ctx.createConvolver();
		this.reverb.buffer = this.impulse(1.8);
		const wet = ctx.createGain();
		wet.gain.value = 0.25;
		this.reverb.connect(wet).connect(this.master);

		this.sfxBus = ctx.createGain();
		this.sfxBus.gain.value = this.settings.sfx ? 0.75 : 0;
		this.sfxBus.connect(this.master);

		this.musicFilter = ctx.createBiquadFilter();
		this.musicFilter.type = 'lowpass';
		this.musicFilter.frequency.value = 18000;
		this.musicBus = ctx.createGain();
		this.musicBus.gain.value = 0;
		this.musicBus.connect(this.musicFilter).connect(this.master);

		this.noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
		const data = this.noise.getChannelData(0);
		for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
	}

	private impulse(seconds: number) {
		const ctx = this.ctx!;
		const len = Math.floor(ctx.sampleRate * seconds);
		const buf = ctx.createBuffer(2, len, ctx.sampleRate);
		for (let ch = 0; ch < 2; ch++) {
			const d = buf.getChannelData(ch);
			for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
		}
		return buf;
	}

	private ramp(param: AudioParam, to: number, time: number) {
		const now = this.ctx!.currentTime;
		param.cancelScheduledValues(now);
		param.setValueAtTime(param.value, now);
		param.linearRampToValueAtTime(to, now + time);
	}

	/** A panned output into the effects bus, with an optional reverb send. */
	private out(pan = 0, send = 0.15): AudioNode {
		const ctx = this.ctx!;
		const p = ctx.createStereoPanner();
		p.pan.value = Math.max(-1, Math.min(1, pan * 0.7));
		p.connect(this.sfxBus);
		if (send > 0) {
			const s = ctx.createGain();
			s.gain.value = send;
			p.connect(s).connect(this.reverb);
		}
		return p;
	}

	private env(g: GainNode, t: number, peak: number, attack: number, decay: number) {
		g.gain.setValueAtTime(0.0001, t);
		g.gain.exponentialRampToValueAtTime(peak, t + attack);
		g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
	}

	private osc(type: OscillatorType, freq: number, t: number, dur: number) {
		const o = this.ctx!.createOscillator();
		o.type = type;
		o.frequency.setValueAtTime(freq, t);
		o.start(t);
		o.stop(t + dur + 0.05);
		return o;
	}

	private noiseSrc(t: number, dur: number) {
		const n = this.ctx!.createBufferSource();
		n.buffer = this.noise;
		n.loop = true;
		n.start(t, Math.random() * 0.5);
		n.stop(t + dur + 0.05);
		return n;
	}

	private filter(type: BiquadFilterType, freq: number, q = 1) {
		const f = this.ctx!.createBiquadFilter();
		f.type = type;
		f.frequency.value = freq;
		f.Q.value = q;
		return f;
	}

	// ------------------------------------------------------------ effects

	private jump(t: number) {
		const dest = this.out(0, 0.08);
		const g = this.ctx!.createGain();
		this.env(g, t, 0.22, 0.01, 0.2);
		const o = this.osc('triangle', 240, t, 0.22);
		o.frequency.exponentialRampToValueAtTime(620, t + 0.14);
		const o2 = this.osc('sine', 480, t, 0.22);
		o2.frequency.exponentialRampToValueAtTime(1240, t + 0.14);
		const g2 = this.ctx!.createGain();
		g2.gain.value = 0.3;
		o.connect(g).connect(dest);
		o2.connect(g2).connect(g);
	}

	private land(t: number) {
		const dest = this.out(0, 0);
		const g = this.ctx!.createGain();
		this.env(g, t, 0.35, 0.005, 0.12);
		this.noiseSrc(t, 0.15).connect(this.filter('lowpass', 500)).connect(g).connect(dest);
		const g2 = this.ctx!.createGain();
		this.env(g2, t, 0.3, 0.005, 0.12);
		const o = this.osc('sine', 130, t, 0.15);
		o.frequency.exponentialRampToValueAtTime(55, t + 0.12);
		o.connect(g2).connect(dest);
	}

	/** One "bok": a buzzy pitch drop shaped by two vowel-ish formant filters. */
	private bok(t: number, f: number, dur: number, gain: number, dest: AudioNode, rise = false) {
		const ctx = this.ctx!;
		const o = this.osc('sawtooth', rise ? f * 0.85 : f, t, dur);
		if (rise) {
			o.frequency.exponentialRampToValueAtTime(f * 1.35, t + dur * 0.35);
			o.frequency.exponentialRampToValueAtTime(f * 0.8, t + dur);
		} else {
			o.frequency.exponentialRampToValueAtTime(f * 0.68, t + dur);
		}
		const g = ctx.createGain();
		this.env(g, t, gain, 0.006, dur);
		const f1 = this.filter('bandpass', 1050, 5);
		const f2 = this.filter('bandpass', 2500, 7);
		const mix = ctx.createGain();
		o.connect(f1).connect(mix);
		o.connect(f2).connect(mix);
		mix.connect(g).connect(dest);
	}

	private cluck(t: number, kind: ChickenKind, pan: number) {
		const dest = this.out(pan, 0.12);
		if (kind === 'chick') {
			// Peep peep.
			for (let i = 0; i < 2; i++) {
				const g = this.ctx!.createGain();
				this.env(g, t + i * 0.13, 0.12, 0.01, 0.09);
				const o = this.osc('sine', 2300, t + i * 0.13, 0.1);
				o.frequency.exponentialRampToValueAtTime(3100, t + i * 0.13 + 0.06);
				o.connect(g).connect(dest);
			}
			return;
		}
		const base =
			(kind === 'silkie' ? 620 : kind === 'diver' ? 430 : 520) * (0.9 + Math.random() * 0.2);
		const n = 2 + Math.floor(Math.random() * 2);
		for (let i = 0; i < n; i++) this.bok(t + i * 0.11, base, 0.07, 0.5, dest);
		if (Math.random() < 0.5) this.bok(t + n * 0.11 + 0.03, base * 1.1, 0.2, 0.55, dest, true);
	}

	private crow(t: number, pan: number) {
		const ctx = this.ctx!;
		const dest = this.out(pan, 0.2);
		const o = this.osc('sawtooth', 600, t, 1.0);
		const fr = o.frequency;
		fr.setValueAtTime(600, t);
		fr.exponentialRampToValueAtTime(780, t + 0.1);
		fr.setValueAtTime(700, t + 0.14);
		fr.exponentialRampToValueAtTime(820, t + 0.24);
		fr.exponentialRampToValueAtTime(1050, t + 0.4);
		fr.setValueAtTime(1050, t + 0.6);
		fr.exponentialRampToValueAtTime(640, t + 0.95);
		const vib = this.osc('sine', 28, t + 0.4, 0.6);
		const vibGain = ctx.createGain();
		vibGain.gain.value = 30;
		vib.connect(vibGain).connect(fr);
		const g = ctx.createGain();
		g.gain.setValueAtTime(0.0001, t);
		g.gain.exponentialRampToValueAtTime(0.35, t + 0.02);
		g.gain.setValueAtTime(0.35, t + 0.11);
		g.gain.exponentialRampToValueAtTime(0.12, t + 0.135);
		g.gain.exponentialRampToValueAtTime(0.4, t + 0.16);
		g.gain.setValueAtTime(0.4, t + 0.8);
		g.gain.exponentialRampToValueAtTime(0.0001, t + 1.0);
		const f1 = this.filter('bandpass', 950, 4);
		const f2 = this.filter('bandpass', 2300, 6);
		const mix = ctx.createGain();
		o.connect(f1).connect(mix);
		o.connect(f2).connect(mix);
		mix.connect(g).connect(dest);
	}

	private hit(t: number, kind: ChickenKind, pan: number) {
		const ctx = this.ctx!;
		const dest = this.out(pan, 0.15);
		// Thud.
		const g = ctx.createGain();
		this.env(g, t, 0.6, 0.004, 0.28);
		const o = this.osc('sine', 170, t, 0.3);
		o.frequency.exponentialRampToValueAtTime(45, t + 0.25);
		o.connect(g).connect(dest);
		// Feathery whoosh.
		const gn = ctx.createGain();
		this.env(gn, t, 0.3, 0.01, 0.3);
		this.noiseSrc(t, 0.35)
			.connect(this.filter('bandpass', 1800, 0.8))
			.connect(gn)
			.connect(dest);
		// Indignant squawk.
		const base = kind === 'chick' ? 1400 : kind === 'rooster' ? 560 : 760;
		this.bok(t + 0.04, base, 0.3, 0.55, dest, true);
	}

	/** Rubbery spring for the bouncing chicken; softer as the bounces die down. */
	private boing(t: number, pan: number, strength: number) {
		const ctx = this.ctx!;
		const dest = this.out(pan, 0.15);
		const dur = 0.22 + strength * 0.18;
		const o = this.osc('sine', 150, t, dur);
		o.frequency.setValueAtTime(140, t);
		o.frequency.exponentialRampToValueAtTime(380 + strength * 260, t + dur * 0.55);
		o.frequency.exponentialRampToValueAtTime(300, t + dur);
		const wob = this.osc('sine', 22, t, dur);
		const wg = ctx.createGain();
		wg.gain.setValueAtTime(60, t);
		wg.gain.exponentialRampToValueAtTime(4, t + dur);
		wob.connect(wg).connect(o.frequency);
		const g = ctx.createGain();
		this.env(g, t, 0.22 + strength * 0.2, 0.005, dur);
		o.connect(g).connect(dest);
	}

	/** Two quick whistle blasts: a sprinter is lining up at the back. */
	private whistle(t: number, pan: number) {
		const ctx = this.ctx!;
		const dest = this.out(pan, 0.25);
		for (const [start, dur] of [
			[0, 0.12],
			[0.17, 0.26]
		]) {
			const o = this.osc('sine', 2900, t + start, dur);
			const trill = this.osc('square', 34, t + start, dur);
			const tg = ctx.createGain();
			tg.gain.value = 140;
			trill.connect(tg).connect(o.frequency);
			const g = ctx.createGain();
			this.env(g, t + start, 0.09, 0.01, dur);
			o.connect(g).connect(dest);
		}
	}

	/** Clock-like tick of a falling plofkip; higher and louder the closer it is to the ground. */
	private tick(t: number, pan: number, urgency: number) {
		const ctx = this.ctx!;
		const dest = this.out(pan, 0.05);
		this.tickTock = !this.tickTock;
		const f = (this.tickTock ? 1900 : 1500) * (1 + urgency * 0.35);
		const o = this.osc('square', f, t, 0.04);
		const g = ctx.createGain();
		this.env(g, t, 0.05 + urgency * 0.07, 0.002, 0.035);
		o.connect(this.filter('bandpass', f, 3))
			.connect(g)
			.connect(dest);
		// Woody click underneath, like a wind-up timer.
		const gn = ctx.createGain();
		this.env(gn, t, 0.08 + urgency * 0.06, 0.001, 0.02);
		this.noiseSrc(t, 0.03).connect(this.filter('highpass', 3000)).connect(gn).connect(dest);
	}

	/** Plofkip explosion: a sub-bass thump under a burst of rumbling noise. */
	private boom(t: number, pan: number) {
		const ctx = this.ctx!;
		const dest = this.out(pan, 0.35);
		const g = ctx.createGain();
		this.env(g, t, 0.9, 0.004, 0.6);
		const o = this.osc('sine', 120, t, 0.65);
		o.frequency.exponentialRampToValueAtTime(32, t + 0.5);
		o.connect(g).connect(dest);
		const f = this.filter('lowpass', 2400, 0.7);
		f.frequency.setValueAtTime(2400, t);
		f.frequency.exponentialRampToValueAtTime(180, t + 0.8);
		const gn = ctx.createGain();
		this.env(gn, t, 0.75, 0.003, 0.85);
		this.noiseSrc(t, 0.9).connect(f).connect(gn).connect(dest);
	}

	/** Cartoon electrocution buzz for chickens caught in the blast. */
	private zap(t: number, pan: number) {
		const ctx = this.ctx!;
		const dest = this.out(pan, 0.1);
		const o = this.osc('sawtooth', 110, t + 0.04, 0.45);
		const lfo = this.osc('square', 28, t + 0.04, 0.45);
		const lg = ctx.createGain();
		lg.gain.value = 45;
		lfo.connect(lg).connect(o.frequency);
		const g = ctx.createGain();
		this.env(g, t + 0.04, 0.16, 0.01, 0.42);
		o.connect(this.filter('bandpass', 1400, 1.2))
			.connect(g)
			.connect(dest);
	}

	/** Whoosh as the sprinter takes off across the field. */
	private dash(t: number, pan: number) {
		const ctx = this.ctx!;
		const f = this.filter('bandpass', 500, 2.5);
		f.frequency.setValueAtTime(500, t);
		f.frequency.exponentialRampToValueAtTime(3200, t + 0.45);
		const g = ctx.createGain();
		this.env(g, t, 0.35, 0.05, 0.5);
		this.noiseSrc(t, 0.55).connect(f).connect(g).connect(this.out(pan, 0.2));
	}

	private bell(t: number, f: number, dur: number, gain: number, pan: number) {
		const ctx = this.ctx!;
		const dest = this.out(pan, 0.45);
		const g = ctx.createGain();
		this.env(g, t, gain, 0.005, dur);
		const o = this.osc('sine', f, t, dur);
		const o2 = this.osc('triangle', f * 2, t, dur * 0.5);
		const g2 = ctx.createGain();
		g2.gain.value = 0.25;
		o.connect(g).connect(dest);
		o2.connect(g2).connect(g);
	}

	private golden(t: number, pan: number) {
		[84, 88, 91, 96].forEach((n, i) => this.bell(t + i * 0.06, midi(n), 0.7, 0.16, pan));
		const g = this.ctx!.createGain();
		this.env(g, t, 0.06, 0.05, 0.6);
		this.noiseSrc(t, 0.7)
			.connect(this.filter('highpass', 7000))
			.connect(g)
			.connect(this.out(pan, 0.5));
	}

	/** Rising, warm arpeggio: a life comes back. */
	private life(t: number, pan: number) {
		[67, 71, 74, 79].forEach((n, i) => this.bell(t + i * 0.07, midi(n), 0.45, 0.13, pan));
	}

	private gameOver(t: number) {
		const ctx = this.ctx!;
		const dest = this.out(0, 0.3);
		const notes = [67, 66, 65, 64];
		notes.forEach((n, i) => {
			const start = t + 0.15 + i * 0.38;
			const dur = i === notes.length - 1 ? 1.1 : 0.32;
			const o = this.osc('sawtooth', midi(n), start, dur);
			const lp = this.filter('lowpass', 1200, 2);
			lp.frequency.setValueAtTime(400, start);
			lp.frequency.linearRampToValueAtTime(1600, start + 0.12);
			lp.frequency.linearRampToValueAtTime(500, start + dur);
			const g = ctx.createGain();
			g.gain.setValueAtTime(0.0001, start);
			g.gain.exponentialRampToValueAtTime(0.22, start + 0.03);
			g.gain.setValueAtTime(0.22, start + dur * 0.7);
			g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
			if (i === notes.length - 1) {
				const vib = this.osc('sine', 5.5, start, dur);
				const vg = ctx.createGain();
				vg.gain.value = 6;
				vib.connect(vg).connect(o.frequency);
			}
			o.connect(lp).connect(g).connect(dest);
		});
	}

	// ------------------------------------------------------------ music

	/** Starts the music loop from the first bar. */
	private startLoop() {
		const ctx = this.ctx!;
		const now = ctx.currentTime;
		this.step = 0;
		this.nextStepTime = now + 0.1;
		this.musicBus.gain.cancelScheduledValues(now);
		this.musicBus.gain.setValueAtTime(this.settings.music ? MUSIC_GAIN : 0, now);
		this.timer ??= setInterval(() => this.schedule(), 25);
	}

	/**
	 * Tempo follows the run: relaxed at the start, building up as it gets hectic, and capped
	 * so a long run never turns into a frantic blur.
	 */
	private bpm() {
		return BPM_MIN + this.intensity * (BPM_MAX - BPM_MIN);
	}

	private schedule() {
		const ctx = this.ctx;
		if (!ctx) return;
		// Keep a short window of notes scheduled ahead of the audio clock.
		while (this.nextStepTime < ctx.currentTime + 0.12) {
			this.playStep(this.step, this.nextStepTime);
			this.nextStepTime += 60 / this.bpm() / 4;
			this.step++;
		}
	}

	/** One sixteenth-note step of the loop. */
	private playStep(step: number, t: number) {
		if (!this.settings.music || this.mood === 'off') return;
		const s16 = step % 16;
		const bar = Math.floor(step / 16);
		const barInLoop = bar % 8;
		const root = PROGRESSION[barInLoop];
		const chord = CHORDS[root];
		const busy = this.intensity;

		// Drums.
		if (s16 === 0 || s16 === 8 || (busy > 0.75 && s16 === 10)) this.kick(t);
		if (s16 === 4 || s16 === 12) this.snare(t);
		if (s16 % 2 === 0 || busy > 0.45) this.hat(t, s16 % 4 === 2 ? 0.07 : 0.04);

		// Bass: root on the beat, fifth on the "and" of 2 and 4.
		if (s16 === 0 || s16 === 8) this.bass(t, midi(root - 12), 0.32);
		if (s16 === 6 || s16 === 14) this.bass(t, midi(root - 5), 0.18);

		// Off-beat chord stabs.
		if (s16 % 4 === 2) for (const n of chord) this.keys(t, midi(n), 0.035);

		// Melody on eighth notes; phrases A A B A.
		if (s16 % 2 === 0) {
			const which = [0, 0, 1, 0][Math.floor(bar / 8) % 4];
			const note = this.phrases[which][barInLoop * 8 + s16 / 2];
			if (note !== null) this.marimba(t, midi(note), 0.085);
		}
	}

	private musicOut() {
		return this.musicBus;
	}

	private kick(t: number) {
		const g = this.ctx!.createGain();
		this.env(g, t, 0.9, 0.003, 0.22);
		const o = this.osc('sine', 150, t, 0.25);
		o.frequency.exponentialRampToValueAtTime(42, t + 0.18);
		o.connect(g).connect(this.musicOut());
	}

	private snare(t: number) {
		const g = this.ctx!.createGain();
		this.env(g, t, 0.28, 0.002, 0.13);
		this.noiseSrc(t, 0.15)
			.connect(this.filter('bandpass', 2200, 0.7))
			.connect(g)
			.connect(this.musicOut());
		const g2 = this.ctx!.createGain();
		this.env(g2, t, 0.18, 0.002, 0.07);
		this.osc('triangle', 190, t, 0.08).connect(g2).connect(this.musicOut());
	}

	private hat(t: number, gain: number) {
		const g = this.ctx!.createGain();
		this.env(g, t, gain, 0.001, 0.035);
		this.noiseSrc(t, 0.05)
			.connect(this.filter('highpass', 7500))
			.connect(g)
			.connect(this.musicOut());
	}

	private bass(t: number, f: number, gain: number) {
		const g = this.ctx!.createGain();
		this.env(g, t, gain, 0.005, 0.32);
		const lp = this.filter('lowpass', 700, 1.5);
		this.osc('triangle', f, t, 0.35).connect(lp);
		const sub = this.osc('sine', f, t, 0.35);
		const sg = this.ctx!.createGain();
		sg.gain.value = 0.8;
		sub.connect(sg).connect(lp);
		lp.connect(g).connect(this.musicOut());
	}

	private keys(t: number, f: number, gain: number) {
		const g = this.ctx!.createGain();
		this.env(g, t, gain, 0.004, 0.22);
		const lp = this.filter('lowpass', 2600);
		for (const detune of [-5, 5]) {
			const o = this.osc('triangle', f, t, 0.25);
			o.detune.value = detune;
			o.connect(lp);
		}
		lp.connect(g).connect(this.musicOut());
	}

	private marimba(t: number, f: number, gain: number) {
		const ctx = this.ctx!;
		const g = ctx.createGain();
		this.env(g, t, gain, 0.002, 0.35);
		this.osc('sine', f, t, 0.4).connect(g);
		const h = ctx.createGain();
		this.env(h, t, gain * 0.35, 0.001, 0.06);
		this.osc('sine', f * 4, t, 0.08)
			.connect(h)
			.connect(g);
		g.connect(this.musicOut());
		const send = ctx.createGain();
		send.gain.value = 0.35;
		g.connect(send).connect(this.reverb);
	}
}
