import { describe, expect, it } from 'vitest';
import { contrastRatio, formatRatio, LIGHT_TEXT, MIN_CONTRAST } from './colors';
import { themes } from './pages/settings/AppearanceSettings';

describe('contrastes (AUD-22)', () => {
  it('calcule les ratios WCAG de référence', () => {
    expect(contrastRatio('#ffffff', '#000000')).toBeCloseTo(21, 1);
    expect(contrastRatio('#777777', '#ffffff')).toBeCloseTo(4.48, 2);
    expect(contrastRatio('#52715f', '#ffffff')).toBe(contrastRatio('#ffffff', '#52715f'));
  });

  it('garantit des thèmes prédéfinis lisibles', () => {
    for (const [name, primary, nav] of themes) {
      expect(contrastRatio(primary, LIGHT_TEXT), name).toBeGreaterThanOrEqual(MIN_CONTRAST);
      expect(contrastRatio(nav, LIGHT_TEXT), name).toBeGreaterThanOrEqual(MIN_CONTRAST);
    }
  });

  it('affiche le ratio arrondi vers le bas', () => {
    expect(formatRatio(4.49)).toBe('4,4:1');
    expect(formatRatio(3.94)).toBe('3,9:1');
  });
});
