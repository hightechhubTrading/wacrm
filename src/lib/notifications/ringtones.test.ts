import { expect, it } from 'vitest';
import { RINGTONES, RINGTONE_IDS } from './ringtones';
import en from '../../../messages/en.json';
import ar from '../../../messages/ar.json';
it('ends every tone before the 2 s preview closes, with labels in both languages', () => {
  for (const id of RINGTONE_IDS) {
    const end = Math.max(...RINGTONES[id].map(([, at, length]) => at + length));
    expect(end).toBeLessThan(2);
    expect(en.NotificationCenter.ringtones[id]).toBeTruthy();
    expect(ar.NotificationCenter.ringtones[id]).toBeTruthy();
  }
});
