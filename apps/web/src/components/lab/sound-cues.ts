/** The small sounds the Lab makes, all synthesised on the fly: no audio files to download. */
export type SoundCue = 'hover' | 'press' | 'whoosh' | 'crackle' | 'scatter' | 'bloom';

/** Shortest gap between two plays of the same cue, in seconds, so nothing ever chatters. */
export const CUE_GAP: Record<SoundCue, number> = {
  hover: 0.045,
  press: 0.06,
  whoosh: 0.7,
  crackle: 0.3,
  scatter: 0.8,
  bloom: 2,
};

const noiseBuffers = new WeakMap<BaseAudioContext, AudioBuffer>();

/** One second of white noise, made once per audio context and shared by every cue. */
function noiseOf(ctx: BaseAudioContext) {
  let buffer = noiseBuffers.get(ctx);
  if (!buffer) {
    buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const samples = buffer.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    noiseBuffers.set(ctx, buffer);
  }
  return buffer;
}

/** Disconnects a chain of nodes once its source has finished playing. */
function release(source: AudioScheduledSourceNode, ...nodes: AudioNode[]) {
  source.onended = () => [source, ...nodes].forEach((node) => node.disconnect());
}

function tone(
  ctx: AudioContext,
  out: AudioNode,
  at: number,
  from: number,
  to: number,
  peak: number,
  length: number,
) {
  const oscillator = ctx.createOscillator();
  const envelope = ctx.createGain();
  oscillator.frequency.setValueAtTime(from, at);
  oscillator.frequency.exponentialRampToValueAtTime(to, at + length * 0.8);
  envelope.gain.setValueAtTime(0.0001, at);
  envelope.gain.exponentialRampToValueAtTime(peak, at + 0.006);
  envelope.gain.exponentialRampToValueAtTime(0.0001, at + length);
  oscillator.connect(envelope).connect(out);
  release(oscillator, envelope);
  oscillator.start(at);
  oscillator.stop(at + length + 0.02);
}

/** Filtered noise whose colour and loudness follow the given curves. */
function air(
  ctx: AudioContext,
  out: AudioNode,
  at: number,
  {
    type,
    frequencies,
    peak,
    length,
    attack,
    pan,
  }: {
    type: BiquadFilterType;
    frequencies: number[];
    peak: number;
    length: number;
    attack: number;
    pan?: [number, number];
  },
) {
  const source = ctx.createBufferSource();
  const filter = ctx.createBiquadFilter();
  const envelope = ctx.createGain();
  const panner = ctx.createStereoPanner();
  source.buffer = noiseOf(ctx);
  source.loop = true;
  filter.type = type;
  filter.Q.value = 1.1;
  filter.frequency.setValueCurveAtTime(Float32Array.from(frequencies), at, length);
  envelope.gain.setValueAtTime(0.0001, at);
  envelope.gain.exponentialRampToValueAtTime(peak, at + attack);
  envelope.gain.exponentialRampToValueAtTime(0.0001, at + length);
  if (pan) {
    panner.pan.setValueAtTime(pan[0], at);
    panner.pan.linearRampToValueAtTime(pan[1], at + length);
  }
  source.connect(filter).connect(envelope).connect(panner).connect(out);
  release(source, filter, envelope, panner);
  source.start(at);
  source.stop(at + length + 0.05);
}

/** Plays one cue into `out`, starting now. */
export function playCue(ctx: AudioContext, out: AudioNode, cue: SoundCue) {
  const now = ctx.currentTime;
  switch (cue) {
    case 'hover':
      tone(ctx, out, now, 1320, 940, 0.022, 0.05);
      break;
    case 'press':
      tone(ctx, out, now, 620, 420, 0.045, 0.09);
      tone(ctx, out, now + 0.045, 930, 700, 0.025, 0.08);
      break;
    case 'whoosh':
      air(ctx, out, now, {
        type: 'bandpass',
        frequencies: [260, 900, 2100, 1100, 520],
        peak: 0.32,
        length: 1.15,
        attack: 0.42,
        pan: [-0.6, 0.6],
      });
      break;
    case 'crackle':
      // A handful of tiny sparks of bright noise, scattered across a third of a second.
      for (let i = 0; i < 11; i++)
        air(ctx, out, now + Math.random() * 0.32, {
          type: 'highpass',
          frequencies: [2600 + Math.random() * 3000, 1800],
          peak: 0.08 + Math.random() * 0.14,
          length: 0.025 + Math.random() * 0.04,
          attack: 0.003,
          pan: [Math.random() * 1.6 - 0.8, Math.random() * 1.6 - 0.8],
        });
      break;
    case 'scatter':
      air(ctx, out, now, {
        type: 'highpass',
        frequencies: [700, 2400, 6200],
        peak: 0.2,
        length: 1.4,
        attack: 0.6,
      });
      tone(ctx, out, now, 220, 660, 0.035, 1.2);
      break;
    case 'bloom':
      tone(ctx, out, now, 55, 52, 0.22, 2.6);
      tone(ctx, out, now + 0.05, 110, 108, 0.08, 2.2);
      air(ctx, out, now, {
        type: 'lowpass',
        frequencies: [180, 1400, 300],
        peak: 0.18,
        length: 2.2,
        attack: 0.5,
      });
      break;
  }
}
