import { useEffect, useMemo, useSyncExternalStore } from 'react';

const key = 'lab-sound';
const subscribe = (notify: () => void) => {
  window.addEventListener('lab-sound-change', notify);
  window.addEventListener('storage', notify);
  return () => {
    window.removeEventListener('lab-sound-change', notify);
    window.removeEventListener('storage', notify);
  };
};

class Soundscape {
  private context?: AudioContext;
  private master?: GainNode;
  preference?: boolean;

  setPreference(enabled: boolean) {
    this.preference = enabled;
    try {
      localStorage.setItem(key, enabled ? 'on' : 'off');
    } catch {}
    if (enabled) this.start();
    else this.volume(false);
    window.dispatchEvent(new Event('lab-sound-change'));
  }

  start() {
    if (!window.AudioContext) return;
    if (!this.context) {
      const ctx = new AudioContext();
      this.context = ctx;
      const gain = ctx.createGain();
      this.master = gain;
      gain.gain.value = 0;
      gain.connect(ctx.destination);
      for (const detune of [-5, 5]) {
        const sine = ctx.createOscillator();
        sine.frequency.value = 110;
        sine.detune.value = detune;
        sine.connect(gain);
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
      noise.connect(filter).connect(gain);
      noise.start();
    }
    if (this.context.state === 'suspended') void this.context.resume().catch(() => {});
    this.volume(true);
  }

  volume(enabled: boolean) {
    if (this.context && this.master)
      this.master.gain.setTargetAtTime(enabled ? 0.011 : 0, this.context.currentTime, 0.12);
  }

  tick() {
    const ctx = this.context;
    if (!ctx || ctx.state !== 'running' || !this.master) return;
    const oscillator = ctx.createOscillator();
    const envelope = ctx.createGain();
    const now = ctx.currentTime;
    oscillator.frequency.setValueAtTime(880, now);
    oscillator.frequency.exponentialRampToValueAtTime(480, now + 0.06);
    envelope.gain.setValueAtTime(0.65, now);
    envelope.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
    oscillator.connect(envelope).connect(this.master);
    oscillator.onended = () => {
      oscillator.disconnect();
      envelope.disconnect();
    };
    oscillator.start();
    oscillator.stop(now + 0.08);
  }

  close() {
    if (this.context) void this.context.close().catch(() => {});
    this.context = undefined;
    this.master = undefined;
  }
}

export function useLabSound(defaultOn: boolean) {
  const sound = useMemo(() => new Soundscape(), []);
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
    sound.volume(enabled);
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
  return {
    enabled,
    toggle: () => {
      const next = !read();
      sound.setPreference(next);
    },
  };
}
