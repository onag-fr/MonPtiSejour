import { describe, expect, it } from 'vitest';
import {
  contrastRatio,
  DARK_TEXT,
  formatRatio,
  LIGHT_TEXT,
  MIN_CONTRAST,
  readableTextColor,
} from './colors';
import { defaults } from './settings';
import { themes } from './pages/settings/AppearanceSettings';

describe('contrastes (AUD-22)', () => {
  it('calcule les ratios WCAG de référence', () => {
    expect(contrastRatio('#ffffff', '#000000')).toBeCloseTo(21, 1);
    expect(contrastRatio('#777777', '#ffffff')).toBeCloseTo(4.48, 2);
    expect(contrastRatio('#52715f', '#ffffff')).toBe(contrastRatio('#ffffff', '#52715f'));
  });

  it('choisit un texte lisible sur chaque couleur de plateforme', () => {
    for (const bg of ['#ff5a5f', '#003580', '#52715f', '#64748b', '#ffff00', '#000000', '#ffffff'])
      expect(contrastRatio(bg, readableTextColor(bg)), bg).toBeGreaterThanOrEqual(MIN_CONTRAST);
    expect(readableTextColor('#ff5a5f')).toBe(DARK_TEXT);
    expect(readableTextColor('#003580')).toBe(LIGHT_TEXT);
  });

  it('garantit des thèmes prédéfinis et des plateformes initiales lisibles', () => {
    for (const [name, primary, nav] of themes) {
      expect(contrastRatio(primary, LIGHT_TEXT), name).toBeGreaterThanOrEqual(MIN_CONTRAST);
      expect(contrastRatio(nav, LIGHT_TEXT), name).toBeGreaterThanOrEqual(MIN_CONTRAST);
    }
    for (const p of defaults.platforms)
      expect(contrastRatio(p.color, readableTextColor(p.color)), p.name).toBeGreaterThanOrEqual(
        MIN_CONTRAST,
      );
  });

  it('affiche le ratio arrondi vers le bas', () => {
    expect(formatRatio(4.49)).toBe('4,4:1');
    expect(formatRatio(3.94)).toBe('3,9:1');
  });
});
