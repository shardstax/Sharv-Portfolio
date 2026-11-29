import { useEffect, useMemo, useSyncExternalStore } from 'react';
import { CUE_GAP, playCue, type SoundCue } from './sound-cues';

const key = 'lab-sound';
const changeEvent = 'lab-sound-change';
const subscribe = (notify: () => void) => {
  window.addEventListener(changeEvent, notify);
  window.addEventListener('storage', notify);
  return () => {
    window.removeEventListener(changeEvent, notify);
    window.removeEventListener('storage', notify);
  };
};

/** Seconds for music to swell in or fall away. */
const FADE = 1.6;
const VOLUME_RAMP = 0.035;
/** Seconds the soundtrack takes to follow a change in the story's energy. */
const SCORE_EASE = 0.35;
/** The soundtrack's brightness: muffled while a chapter rests, fully open in flight. */
const cutoff = (energy: number) => 700 + 15300 * energy * energy;
/** Where the soundtrack's brightness sinks to when the portrait is fully scattered, in hertz. */
const UNDERWATER = 260;
/** The interface sounds' channel; each cue is shaped quietly within it. */
const EFFECTS_LEVEL = 0.45;

/**
 * The Lab's sound. With a soundtrack set in Studio it plays that, looping, with gentle fades;
 * without one it hums a quiet two-oscillator tone over soft noise. Interface sounds sit on their
 * own quiet channel either way. Nothing starts until a visitor's gesture allows audio.
 */
class Soundscape {
  private context?: AudioContext;
  private effects?: GainNode;
  private music?: GainNode;
  private track?: HTMLAudioElement;
  private pauseTimer?: number;
  private source: string | null = null;
  private level = 0.55;
  private on = false;
  private lastCue = new Map<SoundCue, number>();
  private warmth?: BiquadFilterNode;
  /** How much is happening on screen, from 0 (a chapter at rest) to 1 (flight or finale). */
  private energy = 1;
  private muffled = 0;
  preference?: boolean;

  configure(source: string | null, level: number) {
    this.source = source;
    this.level = level;
    if (this.on && this.context) {
      this.music?.gain.setTargetAtTime(this.musicLevel(), this.context.currentTime, VOLUME_RAMP);
    }
  }

  setPreference(enabled: boolean) {
    this.preference = enabled;
    try {
      localStorage.setItem(key, enabled ? 'on' : 'off');
    } catch {}
    if (enabled) this.start();
    else this.setEnabled(false);
    window.dispatchEvent(new Event(changeEvent));
  }

  start() {
    if (!window.AudioContext) return;
    if (!this.context) {
      const ctx = new AudioContext();
      this.context = ctx;
      this.effects = ctx.createGain();
      this.effects.gain.value = 0;
      this.effects.connect(ctx.destination);
      this.music = ctx.createGain();
      this.music.gain.value = 0;
      this.warmth = ctx.createBiquadFilter();
      this.warmth.type = 'lowpass';
      this.warmth.frequency.value = this.brightness();
      this.music.connect(this.warmth).connect(ctx.destination);
      if (this.source) this.loadTrack(ctx, this.source);
      else this.hum(ctx);
    }
    if (this.context.state === 'suspended') void this.context.resume().catch(() => {});
    if (this.track?.paused) void this.track.play().catch(() => {});
    this.setEnabled(true);
  }

  private loadTrack(ctx: AudioContext, source: string) {
    const track = new Audio(source);
    track.loop = true;
    track.preload = 'auto';
    this.track = track;
    ctx.createMediaElementSource(track).connect(this.music!);
  }

  private hum(ctx: AudioContext) {
    for (const detune of [-5, 5]) {
      const sine = ctx.createOscillator();
      sine.frequency.value = 110;
      sine.detune.value = detune;
      sine.connect(this.music!);
      sine.start();
    }
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const samples = buffer.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    const noise = ctx.createBufferSource();
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 460;
    noise.buffer = buffer;
    noise.loop = true;
    noise.connect(filter).connect(this.music!);
    noise.start();
  }

  private musicLevel() {
    return this.level * (this.track ? 1 : 0.02) * (0.55 + 0.45 * this.energy) * (1 - 0.5 * this.muffled);
  }

  /** Steers the soundtrack towards the current energy and muffling. */
  private follow() {
    const ctx = this.context;
    if (!ctx || !this.on || !this.music || !this.warmth) return;
    this.music.gain.setTargetAtTime(this.musicLevel(), ctx.currentTime, SCORE_EASE);
    this.warmth.frequency.setTargetAtTime(this.brightness(), ctx.currentTime, SCORE_EASE);
    this.warmth.Q.setTargetAtTime(0.7 + 5 * this.muffled, ctx.currentTime, SCORE_EASE);
  }

  /** Open with the story's energy; sinking towards an underwater murmur as the portrait scatters. */
  private brightness() {
    const open = cutoff(this.energy);
    return open * Math.pow(UNDERWATER / open, this.muffled);
  }

  /**
   * The soundtrack follows the story: it softens and closes in while a chapter rests, and swells
   * and opens up as the particles fly to the next one and at the finale.
   */
  score = (energy: number) => {
    if (Math.abs(energy - this.energy) < 0.015) return;
    this.energy = energy;
    this.follow();
  };

  /**
   * While the portrait is scattered the soundtrack sinks and goes muffled, as if underwater, and
   * clears again as the particles come home (0 is clear, 1 fully scattered).
   */
  muffle = (amount: number) => {
    if (Math.abs(amount - this.muffled) < 0.02 && amount !== 0) return;
    if (amount === this.muffled) return;
    this.muffled = amount;
    this.follow();
  };

  setEnabled(enabled: boolean) {
    const ctx = this.context;
    if (!ctx || !this.music || !this.effects || this.on === enabled) return;
    this.on = enabled;
    window.clearTimeout(this.pauseTimer);
    const now = ctx.currentTime;
    const target = enabled ? this.musicLevel() : 0;
    this.music.gain.cancelScheduledValues(now);
    this.music.gain.setValueAtTime(this.music.gain.value, now);
    this.music.gain.linearRampToValueAtTime(target, now + FADE);
    this.effects.gain.setTargetAtTime(enabled ? EFFECTS_LEVEL : 0, now, 0.12);
    if (this.track && !enabled) {
      const track = this.track;
      this.pauseTimer = window.setTimeout(() => track.pause(), FADE * 1000 + 50);
    }
  }

  /** Pauses while the tab is hidden, so music never plays to nobody. */
  visible(shown: boolean) {
    if (!this.on || !this.track) return;
    if (shown) void this.track.play().catch(() => {});
    else this.track.pause();
  }

  /** Plays one interface sound on the effects channel, if sound is on and it is not too soon. */
  cue = (name: SoundCue) => {
    const ctx = this.context;
    if (!ctx || !this.on || ctx.state !== 'running' || !this.effects) return;
    if (ctx.currentTime - (this.lastCue.get(name) ?? -Infinity) < CUE_GAP[name]) return;
    this.lastCue.set(name, ctx.currentTime);
    playCue(ctx, this.effects, name);
  };

  close() {
    window.clearTimeout(this.pauseTimer);
    this.track?.pause();
    if (this.context) void this.context.close().catch(() => {});
    this.on = false;
    this.context = undefined;
    this.effects = undefined;
    this.music = undefined;
    this.warmth = undefined;
    this.track = undefined;
  }
}

export type LabSound = ReturnType<typeof useLabSound>;

export function useLabSound(defaultOn: boolean, music: string | null, level: number) {
  const sound = useMemo(() => new Soundscape(), []);
  useEffect(() => sound.configure(music, level), [sound, music, level]);
  const read = () => {
    try {
      const saved = localStorage.getItem(key);
      if (saved !== null) return saved === 'on';
    } catch {}
    return sound.preference ?? defaultOn;
  };
  const enabled = useSyncExternalStore(subscribe, read, () => defaultOn);
  useEffect(() => () => sound.close(), [sound]);
  useEffect(() => {
    const visibility = () => sound.visible(document.visibilityState === 'visible');
    document.addEventListener('visibilitychange', visibility);
    return () => document.removeEventListener('visibilitychange', visibility);
  }, [sound]);
  useEffect(() => {
    sound.setEnabled(enabled);
    if (!enabled) return;
    const gesture = (e: Event) => {
      if (e.isTrusted) sound.start();
    };
    const hover = (e: PointerEvent) => {
      if (!(e.target instanceof Element)) return;
      const control = e.target.closest('.lab a, .lab button');
      if (control && !(e.relatedTarget instanceof Node && control.contains(e.relatedTarget)))
        sound.cue('hover');
    };
    const press = (e: MouseEvent) => {
      if (e.target instanceof Element && e.target.closest('.lab a, .lab button')) sound.cue('press');
    };
    window.addEventListener('click', gesture);
    window.addEventListener('keydown', gesture);
    window.addEventListener('pointerup', gesture);
    window.addEventListener('pointerover', hover);
    window.addEventListener('click', press);
    return () => {
      window.removeEventListener('click', gesture);
      window.removeEventListener('keydown', gesture);
      window.removeEventListener('pointerup', gesture);
      window.removeEventListener('pointerover', hover);
      window.removeEventListener('click', press);
    };
  }, [enabled, sound]);
  return useMemo(
    () => ({
      enabled,
      toggle: () => sound.setPreference(!enabled),
      /** Called from the enter button's click, so browsers allow the audio to start. */
      choose: (on: boolean) => sound.setPreference(on),
      cue: sound.cue,
      score: sound.score,
      muffle: sound.muffle,
    }),
    [enabled, sound],
  );
}
