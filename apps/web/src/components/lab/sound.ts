import { useEffect, useMemo, useSyncExternalStore } from 'react';

const key = 'lab-sound';
const volumeKey = 'lab-volume';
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
const clampVolume = (value: number) => Math.max(0, Math.min(1, value));

/**
 * The Lab's sound. With a soundtrack set in Studio it plays that, looping, with gentle fades;
 * without one it hums a quiet two-oscillator tone over soft noise. Interface ticks sit on their
 * own quiet channel either way. Nothing starts until a visitor's gesture allows audio.
 */
class Soundscape {
  private context?: AudioContext;
  private effects?: GainNode;
  private music?: GainNode;
  private visitorGain?: GainNode;
  private track?: HTMLAudioElement;
  private pauseTimer?: number;
  private source: string | null = null;
  private level = 0.55;
  private visitorVolume = 1;
  private unsavedVolume?: number;
  private on = false;
  preference?: boolean;

  configure(source: string | null, level: number) {
    this.source = source;
    this.level = level;
    if (this.on && this.context) {
      this.music?.gain.setTargetAtTime(this.musicLevel(), this.context.currentTime, VOLUME_RAMP);
    }
  }

  readVolume = () => {
    if (this.unsavedVolume !== undefined) return this.unsavedVolume;
    try {
      const saved = localStorage.getItem(volumeKey);
      if (saved?.trim() && Number.isFinite(Number(saved))) return clampVolume(Number(saved));
    } catch {}
    return 1;
  };

  applyVolume(volume: number) {
    if (volume === this.visitorVolume) return;
    this.visitorVolume = volume;
    if (this.context) {
      this.visitorGain?.gain.setTargetAtTime(volume, this.context.currentTime, VOLUME_RAMP);
    }
  }

  setVolume = (volume: number) => {
    if (!Number.isFinite(volume)) return;
    const value = clampVolume(volume);
    this.applyVolume(value);
    try {
      localStorage.setItem(volumeKey, String(value));
      this.unsavedVolume = undefined;
    } catch {
      this.unsavedVolume = value;
    }
    window.dispatchEvent(new Event(changeEvent));
  };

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
      // Visitor adjustments should never interrupt the soundtrack's mute or unmute fade.
      this.visitorGain = ctx.createGain();
      this.visitorVolume = this.readVolume();
      this.visitorGain.gain.value = this.visitorVolume;
      this.visitorGain.connect(ctx.destination);
      this.music = ctx.createGain();
      this.music.gain.value = 0;
      this.music.connect(this.visitorGain);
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
    return this.level * (this.track ? 1 : 0.02);
  }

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
    this.effects.gain.setTargetAtTime(enabled ? 0.011 : 0, now, 0.12);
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

  tick() {
    const ctx = this.context;
    if (!ctx || ctx.state !== 'running' || !this.effects) return;
    const oscillator = ctx.createOscillator();
    const envelope = ctx.createGain();
    const now = ctx.currentTime;
    oscillator.frequency.setValueAtTime(880, now);
    oscillator.frequency.exponentialRampToValueAtTime(480, now + 0.06);
    envelope.gain.setValueAtTime(0.65, now);
    envelope.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
    oscillator.connect(envelope).connect(this.effects);
    oscillator.onended = () => {
      oscillator.disconnect();
      envelope.disconnect();
    };
    oscillator.start();
    oscillator.stop(now + 0.08);
  }

  close() {
    window.clearTimeout(this.pauseTimer);
    this.track?.pause();
    if (this.context) void this.context.close().catch(() => {});
    this.on = false;
    this.context = undefined;
    this.effects = undefined;
    this.music = undefined;
    this.visitorGain = undefined;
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
  const volume = useSyncExternalStore(subscribe, sound.readVolume, () => 1);
  useEffect(() => sound.applyVolume(volume), [sound, volume]);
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
    const tick = (e: Event) => {
      if (!(e.target instanceof Element)) return;
      const control = e.target.closest('.lab a, .lab button');
      if (
        control &&
        !(e instanceof PointerEvent && e.relatedTarget instanceof Node && control.contains(e.relatedTarget))
      )
        sound.tick();
    };
    window.addEventListener('click', gesture);
    window.addEventListener('keydown', gesture);
    window.addEventListener('pointerup', gesture);
    window.addEventListener('pointerover', tick);
    window.addEventListener('click', tick);
    return () => {
      window.removeEventListener('click', gesture);
      window.removeEventListener('keydown', gesture);
      window.removeEventListener('pointerup', gesture);
      window.removeEventListener('pointerover', tick);
      window.removeEventListener('click', tick);
    };
  }, [enabled, sound]);
  return useMemo(
    () => ({
      enabled,
      volume,
      setVolume: sound.setVolume,
      toggle: () => sound.setPreference(!enabled),
      /** Called from the enter button's click, so browsers allow the audio to start. */
      choose: (on: boolean) => sound.setPreference(on),
    }),
    [enabled, sound, volume],
  );
}
