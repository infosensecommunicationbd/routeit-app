import type { ScanTone } from './scanDisplay';

/**
 * A short tone for each scan result, so somebody working through a trolley of
 * parcels hears a problem without looking up at the screen.
 *
 * One high beep is fine, two beeps need a look, a low buzz is no match.
 * Off is remembered on this computer.
 */

const STORAGE_KEY = 'routeit.scan.sound';

export function isScanSoundOn(): boolean {
  try {
    return window.localStorage.getItem(STORAGE_KEY) !== 'off';
  } catch {
    return true;
  }
}

export function setScanSoundOn(on: boolean): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, on ? 'on' : 'off');
  } catch {
    // Private mode: the choice lasts until the page is closed.
  }
}

type AudioContextCtor = typeof AudioContext;
let audio: AudioContext | null = null;

const TONES: Record<ScanTone, { hz: number; wave: OscillatorType; beeps: number; ms: number }> = {
  ok: { hz: 880, wave: 'sine', beeps: 1, ms: 90 },
  warn: { hz: 520, wave: 'sine', beeps: 2, ms: 110 },
  miss: { hz: 180, wave: 'square', beeps: 1, ms: 280 },
};

export function playScanTone(tone: ScanTone): void {
  if (!isScanSoundOn()) return;
  try {
    const Ctor: AudioContextCtor | undefined =
      window.AudioContext ?? (window as unknown as { webkitAudioContext?: AudioContextCtor }).webkitAudioContext;
    if (!Ctor) return;
    audio ??= new Ctor();
    void audio.resume();

    const { hz, wave, beeps, ms } = TONES[tone];
    for (let i = 0; i < beeps; i += 1) {
      const start = audio.currentTime + i * ((ms + 70) / 1000);
      const end = start + ms / 1000;
      const oscillator = audio.createOscillator();
      const gain = audio.createGain();
      oscillator.type = wave;
      oscillator.frequency.value = hz;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.18, start + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, end);
      oscillator.connect(gain).connect(audio.destination);
      oscillator.start(start);
      oscillator.stop(end + 0.02);
    }
  } catch {
    // No audio device, or the browser refused: the screen still says it all.
  }
}
