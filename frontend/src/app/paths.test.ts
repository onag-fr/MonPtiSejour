import { describe, expect, it } from 'vitest';
import { dateParam, legacyRubrics, paths, sectionOf, sectionPaths } from './paths';
import { rubricSlugs } from '../pages/settings/SettingsPage';
import { shouldBlockNavigation } from '../hooks/useUnsavedChangesGuard';

describe('adresses (AUD-11)', () => {
  it('construit les adresses des pages', () => {
    expect(paths.calendar).toBe('/calendar');
    expect(paths.newReservation()).toBe('/reservations/new');
    expect(paths.newReservation('2027-01-10')).toBe('/reservations/new?date=2027-01-10');
    expect(paths.reservation('1796463324415')).toBe('/reservations/1796463324415');
    expect(paths.editReservation('a-b_c')).toBe('/reservations/a-b_c/edit');
    expect(paths.reservationPreparation('a b')).toBe('/reservations/a%20b/preparation');
    expect(paths.reservationPricing('a-b_c')).toBe('/reservations/a-b_c/pricing');
    expect(paths.revenue()).toBe('/revenue');
    expect(paths.revenue('details')).toBe('/revenue/details');
    expect(paths.settings()).toBe('/settings');
    expect(paths.settings('platforms')).toBe('/settings/platforms');
  });

  it('accepte uniquement une date valide pour la création', () => {
    expect(dateParam('2027-01-10')).toBe('2027-01-10');
    for (const v of [null, '', '2027-02-30', 'demain', '2027-1-1'])
      expect(dateParam(v)).toBe(undefined);
  });

  it('associe chaque adresse à son entrée de menu', () => {
    expect(sectionOf('/')).toBe('Accueil');
    expect(sectionOf('/calendar')).toBe('Calendrier');
    for (const p of [
      '/reservations',
      '/reservations/new',
      '/reservations/1',
      '/reservations/1/edit',
    ])
      expect(sectionOf(p)).toBe('Réservations');
    expect(sectionOf('/settings/backup')).toBe('Paramètres');
    expect(sectionOf('/revenue/details')).toBe('Revenus');
    // Gestion des tâches (V0.9.3.0) : liste, création et fiche.
    expect([paths.tasks, paths.newTask, paths.task('a b')]).toEqual([
      '/tasks',
      '/tasks/new',
      '/tasks/a%20b',
    ]);
    for (const p of [paths.tasks, paths.newTask, paths.task('x')])
      expect(sectionOf(p)).toBe('Tâches');
    expect(sectionOf('/unknown')).toBeUndefined();
    for (const [section, path] of Object.entries(sectionPaths))
      expect(sectionOf(path)).toBe(section);
  });
});

describe('rubriques des paramètres (V0.9.1.0, décision E5 ; V0.9.2.0 ; V0.9.3.0)', () => {
  it('neuf rubriques dont « Préparation » et « Gestion des tâches » ; Identité visuelle fusionnée', () => {
    expect(rubricSlugs).toHaveLength(9);
    expect(rubricSlugs).toContain('preparation');
    expect(rubricSlugs).toContain('tasks');
    expect(rubricSlugs).not.toContain('branding');
    expect(legacyRubrics).toEqual({ branding: 'appearance' });
  });

  it('ancienne adresse : redirigée vers une rubrique existante, jamais vers elle-même', () => {
    for (const [from, to] of Object.entries(legacyRubrics)) {
      expect(rubricSlugs).toContain(to);
      expect(rubricSlugs).not.toContain(from);
    }
  });
});

describe('protection des modifications (AUD-21)', () => {
  const base = {
    dirty: true,
    allowed: false,
    currentPath: '/settings/branding',
    nextPath: '/calendar',
  };

  it('bloque une sortie de page avec des modifications non enregistrées', () => {
    expect(shouldBlockNavigation(base)).toBe(true);
    expect(shouldBlockNavigation({ ...base, nextPath: '/settings' })).toBe(true);
  });

  it('laisse passer sans modification, après enregistrement ou sans changement de page', () => {
    expect(shouldBlockNavigation({ ...base, dirty: false })).toBe(false);
    expect(shouldBlockNavigation({ ...base, allowed: true })).toBe(false);
    expect(shouldBlockNavigation({ ...base, nextPath: base.currentPath })).toBe(false);
  });
});
