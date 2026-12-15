/**
 * Ambient audio, fully synthesised with the Web Audio API: no audio files,
 * so nothing to license or download and the bundle stays small.
 *
 * Layers:
 *  - fridge hum (low sawtooth + noise, very quiet)
 *  - fan whir (band-passed noise, modulated)
 *  - distant motorbike (occasional filtered noise sweep with a pitch wobble)
 *  - neighbour chatter (murmuring formant-ish blips, far away)
 *  - radio music (a slow pentatonic melody on a soft square wave)
 *  - events: door bell, cash register, plastic packaging, cardboard
 *
 * Everything starts only after a user gesture (browser autoplay rules) and
 * can be muted or volume-adjusted at any time.
 */

type Layer = 'hum' | 'fan' | 'street' | 'radio'

const STORAGE_KEY = 'warung24.audio.v1'

export class AudioSystem {
  private ctx: AudioContext | null = null
  private master: GainNode | null = null
  private layerGains = new Map<Layer, GainNode>()
  private started = false
  private timers: ReturnType<typeof setInterval>[] = []
  volume = 0.6
  muted = false

  constructor() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY)
      if (raw) {
        const parsed = JSON.parse(raw) as { volume?: number; muted?: boolean }
        if (typeof parsed.volume === 'number') this.volume = Math.min(1, Math.max(0, parsed.volume))
        if (typeof parsed.muted === 'boolean') this.muted = parsed.muted
      }
    } catch {
      // Ignore a broken audio preference; defaults are fine.
    }
  }

  /** Must be called from a user gesture (button click / tap). */
  start(): void {
    if (this.started) {
      void this.ctx?.resume()
      return
    }
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!Ctor) return
    this.ctx = new Ctor()
    this.master = this.ctx.createGain()
    this.master.gain.value = this.muted ? 0 : this.volume
    this.master.connect(this.ctx.destination)
    this.started = true

    this.buildHum()
    this.buildFan()
    this.buildStreet()
    this.buildRadio()
  }

  private layer(name: Layer, gainValue: number): GainNode {
    const ctx = this.ctx!
    const g = ctx.createGain()
    g.gain.value = gainValue
    g.connect(this.master!)
    this.layerGains.set(name, g)
    return g
  }

  /** Fridge compressor hum: a low triangle plus a barely-audible wobble. */
  private buildHum(): void {
    const ctx = this.ctx!
    const out = this.layer('hum', 0.05)
    for (const [freq, type] of [
      [50, 'triangle'],
      [100, 'sine'],
    ] as const) {
      const osc = ctx.createOscillator()
      osc.type = type
      osc.frequency.value = freq
      const g = ctx.createGain()
      g.gain.value = type === 'triangle' ? 1 : 0.4
      osc.connect(g).connect(out)
      osc.start()
    }
    // Slow wobble, like a compressor cycling.
    const lfo = ctx.createOscillator()
    lfo.frequency.value = 0.15
    const lfoGain = ctx.createGain()
    lfoGain.gain.value = 0.012
    lfo.connect(lfoGain).connect(out.gain)
    lfo.start()
  }

  /** Ceiling fan: band-passed noise with a gentle amplitude flutter. */
  private buildFan(): void {
    const ctx = this.ctx!
    const out = this.layer('fan', 0.035)
    const noise = this.noiseSource(4)
    const bp = ctx.createBiquadFilter()
    bp.type = 'bandpass'
    bp.frequency.value = 420
    bp.Q.value = 0.7
    noise.connect(bp).connect(out)
    noise.start()
    const flutter = ctx.createOscillator()
    flutter.frequency.value = 3.2
    const flutterGain = ctx.createGain()
    flutterGain.gain.value = 0.012
    flutter.connect(flutterGain).connect(out.gain)
    flutter.start()
  }

  /** Street: occasional motorbike passes and neighbour chatter. */
  private buildStreet(): void {
    const out = this.layer('street', 0.05)
    const motorbike = (): void => {
      const ctx = this.ctx!
      if (!ctx || this.muted) return
      const t = ctx.currentTime
      const osc = ctx.createOscillator()
      osc.type = 'sawtooth'
      osc.frequency.setValueAtTime(78, t)
      osc.frequency.linearRampToValueAtTime(120, t + 1.6)
      osc.frequency.linearRampToValueAtTime(62, t + 3.4)
      const lp = ctx.createBiquadFilter()
      lp.type = 'lowpass'
      lp.frequency.value = 520
      const g = ctx.createGain()
      g.gain.setValueAtTime(0.0001, t)
      g.gain.exponentialRampToValueAtTime(0.5, t + 1.4)
      g.gain.exponentialRampToValueAtTime(0.0001, t + 3.6)
      osc.connect(lp).connect(g).connect(out)
      osc.start(t)
      osc.stop(t + 3.7)
    }
    const chatter = (): void => {
      const ctx = this.ctx!
      if (!ctx || this.muted) return
      const t0 = ctx.currentTime
      // Two voices trading short vowel-ish blips.
      for (let i = 0; i < 6; i++) {
        const t = t0 + i * 0.34 + Math.random() * 0.1
        const osc = ctx.createOscillator()
        osc.type = 'triangle'
        const base = i % 2 === 0 ? 180 : 220
        osc.frequency.setValueAtTime(base + Math.random() * 40, t)
        osc.frequency.linearRampToValueAtTime(base - 30, t + 0.22)
        const bp = ctx.createBiquadFilter()
        bp.type = 'bandpass'
        bp.frequency.value = 700
        bp.Q.value = 2.5
        const g = ctx.createGain()
        g.gain.setValueAtTime(0.0001, t)
        g.gain.exponentialRampToValueAtTime(0.25, t + 0.04)
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.26)
        osc.connect(bp).connect(g).connect(out)
        osc.start(t)
        osc.stop(t + 0.3)
      }
    }
    this.timers.push(setInterval(motorbike, 19000))
    this.timers.push(setInterval(chatter, 27000))
  }

  /** Low-volume radio: a slow pentatonic melody, soft square wave. */
  private buildRadio(): void {
    const out = this.layer('radio', 0.02)
    const scale = [261.63, 293.66, 329.63, 392.0, 440.0]
    let step = 0
    const play = (): void => {
      const ctx = this.ctx
      if (!ctx || this.muted) return
      const t = ctx.currentTime
      const note = scale[step % scale.length] * (step % 16 < 8 ? 1 : 0.5)
      step++
      const osc = ctx.createOscillator()
      osc.type = 'square'
      osc.frequency.value = note
      const lp = ctx.createBiquadFilter()
      lp.type = 'lowpass'
      lp.frequency.value = 900
      const g = ctx.createGain()
      g.gain.setValueAtTime(0.0001, t)
      g.gain.exponentialRampToValueAtTime(0.5, t + 0.02)
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.55)
      osc.connect(lp).connect(g).connect(out)
      osc.start(t)
      osc.stop(t + 0.6)
    }
    this.timers.push(setInterval(play, 620))
  }

  /** Short looping noise buffer, reused by the fan layer. */
  private noiseSource(seconds: number): AudioBufferSourceNode {
    const ctx = this.ctx!
    const length = Math.floor(ctx.sampleRate * seconds)
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate)
    const data = buffer.getChannelData(0)
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1
    const src = ctx.createBufferSource()
    src.buffer = buffer
    src.loop = true
    return src
  }

  /** One-shot envelope helper for event sounds. */
  private blip(freq: number, duration: number, type: OscillatorType, gainValue: number, slideTo?: number): void {
    const ctx = this.ctx
    if (!ctx || this.muted) return
    const t = ctx.currentTime
    const osc = ctx.createOscillator()
    osc.type = type
    osc.frequency.setValueAtTime(freq, t)
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + duration)
    const g = ctx.createGain()
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(gainValue, t + 0.01)
    g.gain.exponentialRampToValueAtTime(0.0001, t + duration)
    osc.connect(g).connect(this.master!)
    osc.start(t)
    osc.stop(t + duration + 0.02)
  }

  /** Door bell: two bright metallic strikes. */
  bell(): void {
    this.blip(1760, 0.45, 'sine', 0.12)
    setTimeout(() => this.blip(1320, 0.5, 'sine', 0.1), 140)
  }

  /** Cash register: a short "ding" plus a paper-roll click. */
  register(): void {
    this.blip(2093, 0.16, 'square', 0.06)
    setTimeout(() => this.blip(2637, 0.22, 'square', 0.05), 90)
    this.blip(220, 0.05, 'triangle', 0.08)
  }

  /** Plastic packaging rustle: quick high bursts of noise. */
  packaging(): void {
    const ctx = this.ctx
    if (!ctx || this.muted) return
    const t = ctx.currentTime
    const noise = this.noiseSource(0.25)
    const hp = ctx.createBiquadFilter()
    hp.type = 'highpass'
    hp.frequency.value = 2400
    const g = ctx.createGain()
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(0.12, t + 0.03)
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.24)
    noise.connect(hp).connect(g).connect(this.master!)
    noise.start(t)
    noise.stop(t + 0.26)
  }

  /** Cardboard movement: a dull low thump. */
  cardboard(): void {
    this.blip(110, 0.18, 'triangle', 0.09, 70)
  }

  /** Coins / kembalian clink. */
  coin(): void {
    this.blip(3136, 0.12, 'sine', 0.07)
    setTimeout(() => this.blip(3951, 0.16, 'sine', 0.06), 70)
    setTimeout(() => this.blip(2637, 0.2, 'sine', 0.05), 150)
  }

  /** Soft two-note customer greeting blip. */
  greeting(): void {
    this.blip(660, 0.12, 'sine', 0.05, 880)
    setTimeout(() => this.blip(880, 0.14, 'sine', 0.045, 990), 130)
  }

  /** Footstep: short low noise tap. */
  step(): void {
    this.blip(90, 0.07, 'triangle', 0.035, 60)
  }

  setVolume(v: number): void {
    this.volume = Math.min(1, Math.max(0, v))
    if (this.master && !this.muted) this.master.gain.value = this.volume
    this.persist()
  }

  setMuted(m: boolean): void {
    this.muted = m
    if (this.master) this.master.gain.value = m ? 0 : this.volume
    this.persist()
  }

  private persist(): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ volume: this.volume, muted: this.muted }))
    } catch {
      // Ignore storage errors.
    }
  }

  dispose(): void {
    for (const t of this.timers) clearInterval(t)
    this.timers = []
    void this.ctx?.close()
    this.ctx = null
    this.started = false
  }
}
