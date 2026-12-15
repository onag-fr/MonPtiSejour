import { validSettings } from '@monptisejour/shared/settings';
import { describe, expect, it } from 'vitest';
import {
  initialConfiguration,
  type OptionRecord,
  type PlatformRecord,
  publicSettings,
  stateOf,
  toSettings,
} from './model';

const NOW = '2026-12-15T08:00:00.000Z';

describe('modèle de la configuration (V0.3.3.0)', () => {
  it('états : actif, désactivé ; éléments supprimés exclus du Settings reconstitué', () => {
    expect(stateOf(true)).toBe('active');
    expect(stateOf(false)).toBe('disabled');
    const { settings, platforms } = initialConfiguration(NOW);
    const extra: PlatformRecord[] = [
      { ...platforms[0], id: 'url', name: 'Avec URL', managementUrl: 'https://a.fr/', position: 3 },
      { ...platforms[0], id: 'off', name: 'Désactivée', state: 'disabled', position: 4 },
      { ...platforms[0], id: 'gone', name: 'Supprimée', state: 'deleted', position: 5 },
    ];
    const options: OptionRecord[] = [
      { id: 'o1', name: 'Lit', state: 'active', position: 0, createdAt: NOW, updatedAt: NOW },
      { id: 'o2', name: 'Vélo', state: 'disabled', position: 1, createdAt: NOW, updatedAt: NOW },
      { id: 'o3', name: 'Ancienne', state: 'deleted', position: 2, createdAt: NOW, updatedAt: NOW },
    ];
    const s = toSettings(settings, [...platforms, ...extra], options);
    expect(s.platforms.map((p) => [p.id, p.active, p.managementUrl ?? null])).toEqual([
      ['Airbnb', true, null],
      ['Booking', true, null],
      ['Direct', true, null],
      ['url', true, 'https://a.fr/'],
      ['off', false, null],
    ]);
    expect(s.options).toEqual([
      { id: 'o1', name: 'Lit', active: true },
      { id: 'o2', name: 'Vélo', active: false },
    ]);
    expect(s.logo).toBe('');
    expect(validSettings(s)).toBe(true);
  });

  it('paramètres publics sans horodatages techniques', () => {
    const p = publicSettings(initialConfiguration(NOW).settings);
    expect('createdAt' in p || 'updatedAt' in p).toBe(false);
    expect(p.logoContentType).toBeNull();
  });
});
