// Harbor Cup: every sound is synthesized with WebAudio, so the game ships
// no audio files and plays offline. One file, one job: the noises a match
// makes — a boot on the ball, a whistle, a goal, a crowd.

import { AUDIO } from './config.js';

/**
 * Build the sound board. Call `resume()` from a user gesture before playing
 * (browsers keep the AudioContext suspended until then).
 */
export function createAudio() {
  let context = null;
  let master = null;
  let crowdNodes = null;

  function ensure() {
    if (context !== null) return true;
    try {
      const AudioContextClass = window.AudioContext ?? window.webkitAudioContext;
      if (!AudioContextClass) return false;
      context = new AudioContextClass();
      master = context.createGain();
      master.gain.value = AUDIO.volume;
      master.connect(context.destination);
    } catch {
      return false;
    }
    return true;
  }

  function resume() {
    if (!ensure()) return;
    if (context.state === 'suspended') void context.resume();
  }

  /** A short tone that slides from `fromHz` to `toHz` over `seconds`. */
  function tone({ fromHz, toHz = fromHz, seconds, type = 'sine', gain = 0.4, delay = 0 }) {
    if (!ensure() || context.state !== 'running') return;
    const start = context.currentTime + delay;
    const oscillator = context.createOscillator();
    const envelope = context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(fromHz, start);
    oscillator.frequency.exponentialRampToValueAtTime(Math.max(1, toHz), start + seconds);
    envelope.gain.setValueAtTime(0, start);
    envelope.gain.linearRampToValueAtTime(gain, start + 0.008);
    envelope.gain.exponentialRampToValueAtTime(0.001, start + seconds);
    oscillator.connect(envelope);
    envelope.connect(master);
    oscillator.start(start);
    oscillator.stop(start + seconds + 0.05);
  }

  /** Filtered noise for `seconds`, the thump of a boot or a crowd swell. */
  function noise({ seconds, frequency = 800, gain = 0.4, delay = 0, type = 'lowpass' }) {
    if (!ensure() || context.state !== 'running') return;
    const start = context.currentTime + delay;
    const length = Math.max(1, Math.floor(context.sampleRate * seconds));
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
    const source = context.createBufferSource();
    source.buffer = buffer;
    const filter = context.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = frequency;
    const envelope = context.createGain();
    envelope.gain.setValueAtTime(gain, start);
    envelope.gain.exponentialRampToValueAtTime(0.001, start + seconds);
    source.connect(filter);
    filter.connect(envelope);
    envelope.connect(master);
    source.start(start);
    source.stop(start + seconds + 0.05);
  }

  return {
    resume,

    /** A soft click for menus and the kickoff whistle's first peep. */
    click() {
      tone({ fromHz: 660, toHz: 520, seconds: 0.07, type: 'triangle', gain: 0.25 });
    },

    /** The thump of a boot meeting the ball; louder with a harder kick. */
    kick(power = 0.5) {
      noise({ seconds: 0.09, frequency: 320, gain: 0.25 + 0.45 * power });
      tone({ fromHz: 150, toHz: 70, seconds: 0.08, type: 'sine', gain: 0.3 * power });
    },

    /** A short referee whistle: one blast for kickoff, two for full time. */
    whistle(blasts = 1) {
      for (let i = 0; i < blasts; i += 1) {
        tone({ fromHz: 2350, toHz: 2150, seconds: 0.28, type: 'square', gain: 0.12, delay: i * 0.38 });
        tone({ fromHz: 2450, toHz: 2250, seconds: 0.28, type: 'square', gain: 0.08, delay: i * 0.38 });
      }
    },

    /** The crowd erupts: a swell of noise under a rising three-note cheer. */
    goalCheer() {
      noise({ seconds: 1.6, frequency: 1200, gain: 0.5, type: 'bandpass' });
      tone({ fromHz: 523, seconds: 0.16, type: 'triangle', gain: 0.3 });
      tone({ fromHz: 659, seconds: 0.16, type: 'triangle', gain: 0.3, delay: 0.14 });
      tone({ fromHz: 784, seconds: 0.42, type: 'triangle', gain: 0.35, delay: 0.28 });
    },

    /** The dull knock of the ball off a post or the crossbar. */
    post() {
      tone({ fromHz: 340, toHz: 180, seconds: 0.16, type: 'square', gain: 0.2 });
      noise({ seconds: 0.06, frequency: 900, gain: 0.2 });
    },

    /** Start the low murmur of the crowd that runs under a match. */
    startCrowd() {
      if (!ensure() || crowdNodes !== null) return;
      const length = context.sampleRate * 2;
      const buffer = context.createBuffer(1, length, context.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * 0.5;
      const source = context.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      const filter = context.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 500;
      filter.Q.value = 0.6;
      const gain = context.createGain();
      gain.gain.value = 0.05;
      source.connect(filter);
      filter.connect(gain);
      gain.connect(master);
      source.start();
      crowdNodes = { source, gain };
    },

    /** Swell the crowd murmur while a goal is celebrated, then settle it. */
    crowdSwell(up) {
      if (!crowdNodes || !ensure()) return;
      const target = up ? 0.16 : 0.05;
      crowdNodes.gain.gain.linearRampToValueAtTime(target, context.currentTime + 0.4);
    },
  };
}
