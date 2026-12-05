import { describe, expect, it } from 'vitest';
import { migrate, SCHEMA_VERSION } from './migrations';
import { defaults } from './settings';
import { blank } from './domain';

// Données fictives reproduisant les formats historiques.
const legacyBooking = (id: number) => ({
  ...blank('2026-12-10', defaults),
  id,
  name: 'Fictif',
  platform: 'Direct',
});
const settingsV0272 = () => {
  // Avant V0.2.7.2 : pas de maximum d'enfants ; avant V0.2.7.4 : pas d'options.
  const s: Partial<typeof defaults> = { ...structuredClone(defaults), capacity: 15 };
  delete s.children;
  delete s.options;
  return s;
};

describe('migrate', () => {
  it('migre les données locales sans version (format 0)', () => {
    const m = migrate({ settings: settingsV0272(), bookings: [legacyBooking(1796463324415)] });
    expect(m.ok).toBe(true);
    if (!m.ok) return;
    expect(m.from).toBe(0);
    expect(m.value.schemaVersion).toBeUndefined();
    const v = m.value as { settings: typeof defaults; bookings: { id: unknown }[] };
    expect(v.bookings[0].id).toBe('1796463324415');
    expect(v.settings.children).toBe(15);
    expect(v.settings.options).toEqual([]);
  });

  it('migre une sauvegarde V0.2.7.1 (format 1)', () => {
    const m = migrate(
      { schemaVersion: 1, settings: settingsV0272(), bookings: [legacyBooking(3)] },
      { requireVersion: true },
    );
    expect(m.ok && m.from).toBe(1);
    expect(m.ok && (m.value.bookings as { id: unknown }[])[0].id).toBe('3');
  });

  it('conserve options, URL de gestion et champs existants', () => {
    const settings = structuredClone(defaults);
    settings.options = [{ id: 'bed', name: 'Lit bébé', active: false }];
    settings.platforms[0].managementUrl = 'https://example.com/';
    const booking = { ...legacyBooking(7), optionIds: ['bed'], vehicleCount: 0, notes: 'Note' };
    const m = migrate({ schemaVersion: 1, settings, bookings: [booking] });
    expect(m.ok && m.value).toEqual({ settings, bookings: [{ ...booking, id: '7' }] });
  });

  it('est idempotente et ne modifie pas les données reçues', () => {
    const input = { schemaVersion: 1, settings: settingsV0272(), bookings: [legacyBooking(5)] };
    const copy = structuredClone(input);
    const first = migrate(input);
    expect(input).toEqual(copy);
    if (!first.ok) throw Error(first.error);
    const second = migrate({ ...first.value, schemaVersion: SCHEMA_VERSION });
    expect(second.ok && second.value).toEqual(first.value);
    expect(second.ok && second.from).toBe(SCHEMA_VERSION);
  });

  it('laisse les éléments invalides à la validation', () => {
    const m = migrate({ schemaVersion: 1, settings: null, bookings: [null, { id: -1 }] });
    expect(m.ok && m.value).toEqual({ settings: null, bookings: [null, { id: -1 }] });
  });

  it('refuse les versions absentes, invalides ou futures', () => {
    expect(migrate({ settings: {} }, { requireVersion: true }).ok).toBe(false);
    for (const schemaVersion of [-1, 1.5, '1', null])
      expect(migrate({ schemaVersion }).ok, String(schemaVersion)).toBe(false);
    const future = migrate({ schemaVersion: SCHEMA_VERSION + 1 });
    expect(!future.ok && future.error).toContain('version plus récente');
  });

  it('refuse un contenu qui n’est pas un objet', () => {
    for (const input of [null, 'texte', 42, []]) expect(migrate(input).ok).toBe(false);
  });
});
