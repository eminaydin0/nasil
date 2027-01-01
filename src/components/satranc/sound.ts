import { createSounds } from '../dost-kazigi/sound';

const FILES = import.meta.glob<string>('./sounds/*.m4a', { eager: true, query: '?url', import: 'default' });

/** Gerçek ahşap vuruşları (sounds/KAYNAK.txt) */
export const { unlock, play } = createSounds(FILES, {
  land: ['wood-place', 0.9, 0.3], // taş kareye konur
  soft: ['wood-place', 0.35, 0.25], // açılışta inen taşlar, geri bırakılan taş
  take: ['wood-take', 1, 0.4], // taş alma
  tray: ['wood-place', 0.45, 0.25], // alınan taş yana konur
  fall: ['wood-fall', 1, 0.7], // şah devrilir
});
