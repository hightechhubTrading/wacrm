/** Synthesized alert tones: [frequency Hz, start s, length s, wave, decays]. */
type Note = [number, number, number, OscillatorType, boolean?];

export const RINGTONES = {
  // Two-tone square chime played twice; the original loud alert.
  chime: [
    [880, 0, 0.2, 'square'],
    [1320, 0.22, 0.2, 'square'],
    [880, 0.69, 0.2, 'square'],
    [1320, 0.91, 0.2, 'square'],
  ],
  // Two ringing bell strikes.
  bell: [
    [1046, 0, 1.2, 'triangle', true],
    [2093, 0, 0.8, 'sine', true],
    [1046, 0.6, 1.2, 'triangle', true],
    [2093, 0.6, 0.8, 'sine', true],
  ],
  // Fast high/low alarm for busy rooms.
  alarm: [988, 740, 988, 740, 988, 740].map(
    (f, i) => [f, i * 0.16, 0.14, 'sawtooth'] as Note
  ),
  // Rising four-note marimba.
  marimba: [523, 659, 784, 1046].map(
    (f, i) => [f, i * 0.13, 0.45, 'triangle', true] as Note
  ),
  // Three short beeps.
  beeps: [0, 0.18, 0.36].map((at) => [1000, at, 0.1, 'square'] as Note),
} satisfies Record<string, Note[]>;

export type Ringtone = keyof typeof RINGTONES;
export const RINGTONE_IDS = Object.keys(RINGTONES) as Ringtone[];

export const ringtoneKey = (accountId: string, userId: string) =>
  `crm-ringtone:${accountId}:${userId}`;

export function savedRingtone(key: string): Ringtone {
  try {
    const value = localStorage.getItem(key);
    if (value && value in RINGTONES) return value as Ringtone;
  } catch {
    /* Storage unavailable: use the default. */
  }
  return 'chime';
}

export function playRingtone(context: AudioContext, id: Ringtone) {
  const now = context.currentTime;
  for (const [frequency, at, length, type, decays] of RINGTONES[id] as Note[]) {
    const start = now + at;
    const end = start + length;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = type;
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(0.7, start + 0.01);
    if (decays) gain.gain.exponentialRampToValueAtTime(0.001, end);
    else {
      gain.gain.setValueAtTime(0.7, end - 0.04);
      gain.gain.linearRampToValueAtTime(0, end);
    }
    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.onended = () => {
      oscillator.disconnect();
      gain.disconnect();
    };
    oscillator.start(start);
    oscillator.stop(end);
  }
}
