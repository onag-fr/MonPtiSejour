/**
 * Enregistrement des paramètres sur le serveur (V0.4.2.0, décision D3) : fonctions pures qui
 * traduisent la différence entre les paramètres connus du serveur et ceux à enregistrer en une
 * suite de requêtes de l'API (API_SPECIFICATION.md), sans réimplémenter aucune règle métier.
 *
 * Chaque opération porte l'état obtenu après son succès (`apply`) : après un échec en cours de
 * route, les paramètres connus reflètent exactement ce qui a été enregistré et un nouvel
 * enregistrement n'envoie que le reste. La rubrique Tarification est enregistrée en une seule
 * requête (`PUT /settings/pricing`, atomique).
 */
import type { AccommodationOption, PlatformConfig, Settings } from '@monptisejour/shared/settings';

/** Champs de `PUT /settings` (contrat `GeneralSettings` du backend). */
export const GENERAL_FIELDS = [
  'appName',
  'propertyName',
  'capacity',
  'adults',
  'children',
  'babies',
  'vehicles',
  'minNights',
  'arrival',
  'departure',
  'prep',
  'primary',
  'nav',
] as const;

export type SettingsOperation =
  | { kind: 'json'; method: 'POST' | 'PUT' | 'DELETE'; path: string; body?: unknown }
  | { kind: 'logo'; dataUrl: string }
  | { kind: 'deleteLogo' };

export type PlannedOperation = SettingsOperation & {
  /** Paramètres connus du serveur après le succès de l'opération. */
  apply: (s: Settings) => Settings;
};

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
/** Adresse de gestion : vide et absente sont équivalentes (le serveur ne garde pas le vide). */
const url = (v: string | undefined) => (v?.trim() ? v : undefined);

const platformBody = (p: PlatformConfig) => ({
  name: p.name,
  color: p.color,
  active: p.active,
  ...(url(p.managementUrl) ? { managementUrl: p.managementUrl } : {}),
});
const platformChanged = (a: PlatformConfig, b: PlatformConfig) =>
  !same(platformBody(a), platformBody(b));
const ratesOf = (p: PlatformConfig) => ({
  commissionRateBp: p.commissionRateBp,
  commissionVatBp: p.commissionVatBp,
  taxCollector: p.taxCollector,
});

/** Remplace (ou ajoute à la fin) l'élément de même identifiant. */
function upsert<T extends { id: string }>(items: T[], item: T): T[] {
  return items.some((i) => i.id === item.id)
    ? items.map((i) => (i.id === item.id ? item : i))
    : [...items, item];
}
const without = <T extends { id: string }>(items: T[], id: string) =>
  items.filter((i) => i.id !== id);
const enc = encodeURIComponent;

/**
 * Opérations à envoyer, dans l'ordre : suppressions (libèrent les limites), créations et
 * modifications des plateformes et options (dans leur ordre d'affichage), paramètres généraux,
 * tarification, logo.
 */
export function planSettings(before: Settings, after: Settings): PlannedOperation[] {
  const ops: PlannedOperation[] = [];
  const known = (list: { id: string }[], id: string) => list.some((i) => i.id === id);

  for (const p of before.platforms)
    if (!known(after.platforms, p.id))
      ops.push({
        kind: 'json',
        method: 'DELETE',
        path: `/platforms/${enc(p.id)}`,
        apply: (s) => ({ ...s, platforms: without(s.platforms, p.id) }),
      });
  for (const o of before.options)
    if (!known(after.options, o.id))
      ops.push({
        kind: 'json',
        method: 'DELETE',
        path: `/options/${enc(o.id)}`,
        apply: (s) => ({ ...s, options: without(s.options, o.id) }),
      });

  for (const p of after.platforms) {
    const old = before.platforms.find((x) => x.id === p.id);
    if (!old)
      ops.push({
        kind: 'json',
        method: 'POST',
        path: '/platforms',
        body: { id: p.id, ...platformBody(p), ...ratesOf(p) },
        apply: (s) => ({ ...s, platforms: upsert(s.platforms, p) }),
      });
    else if (platformChanged(old, p))
      ops.push({
        kind: 'json',
        method: 'PUT',
        path: `/platforms/${enc(p.id)}`,
        body: platformBody(p),
        apply: (s) => ({
          ...s,
          platforms: s.platforms.map((x) => (x.id === p.id ? { ...p, ...ratesOf(x) } : x)),
        }),
      });
  }
  for (const o of after.options) {
    const old = before.options.find((x) => x.id === o.id);
    const body = { name: o.name, active: o.active };
    if (!old)
      ops.push({
        kind: 'json',
        method: 'POST',
        path: '/options',
        body: { id: o.id, ...body },
        apply: (s) => ({ ...s, options: upsert(s.options, o as AccommodationOption) }),
      });
    else if (!same({ name: old.name, active: old.active }, body))
      ops.push({
        kind: 'json',
        method: 'PUT',
        path: `/options/${enc(o.id)}`,
        body,
        apply: (s) => ({ ...s, options: upsert(s.options, o) }),
      });
  }

  const general = Object.fromEntries(GENERAL_FIELDS.map((k) => [k, after[k]]));
  if (GENERAL_FIELDS.some((k) => !same(before[k], after[k])))
    ops.push({
      kind: 'json',
      method: 'PUT',
      path: '/settings',
      body: general,
      apply: (s) => ({ ...s, ...general }),
    });

  // Tarification : taux des plateformes déjà connues du serveur (les nouvelles reçoivent les
  // leurs à la création), enregistrée en une seule requête.
  const existing = after.platforms.filter((p) => known(before.platforms, p.id));
  const ratesChanged = existing.some(
    (p) => !same(ratesOf(p), ratesOf(before.platforms.find((x) => x.id === p.id)!)),
  );
  if (
    ratesChanged ||
    !same(before.pricing, after.pricing) ||
    !same(before.touristTaxRules, after.touristTaxRules) ||
    before.trackPayments !== after.trackPayments
  )
    ops.push({
      kind: 'json',
      method: 'PUT',
      path: '/settings/pricing',
      body: {
        pricing: after.pricing,
        touristTaxRules: after.touristTaxRules,
        trackPayments: after.trackPayments,
        platforms: existing.map((p) => ({ id: p.id, ...ratesOf(p) })),
      },
      apply: (s) => ({
        ...s,
        pricing: after.pricing,
        touristTaxRules: after.touristTaxRules,
        trackPayments: after.trackPayments,
        platforms: s.platforms.map((x) => {
          const p = existing.find((e) => e.id === x.id);
          return p ? { ...x, ...ratesOf(p) } : x;
        }),
      }),
    });

  // Préparation de l'hébergement (V0.9.2.0) : checklist par défaut et activation, en une requête.
  if (!same(before.preparation, after.preparation))
    ops.push({
      kind: 'json',
      method: 'PUT',
      path: '/settings/preparation',
      body: after.preparation,
      apply: (s) => ({ ...s, preparation: after.preparation }),
    });

  // Gestion des tâches (V0.9.3.0, T2) : activation et catégories, en une requête.
  if (!same(before.tasks, after.tasks))
    ops.push({
      kind: 'json',
      method: 'PUT',
      path: '/settings/tasks',
      body: after.tasks,
      apply: (s) => ({ ...s, tasks: after.tasks }),
    });

  if (before.logo !== after.logo)
    ops.push(
      after.logo
        ? { kind: 'logo', dataUrl: after.logo, apply: (s) => ({ ...s, logo: after.logo }) }
        : { kind: 'deleteLogo', apply: (s) => ({ ...s, logo: '' }) },
    );
  return ops;
}

/** Contenu binaire et type d'une image `data:` (logo validé par `validSettings`). */
export function dataUrlBytes(dataUrl: string): { type: string; bytes: Uint8Array } {
  const m = /^data:([^;,]+);base64,(.*)$/.exec(dataUrl);
  if (!m) throw Error('Image invalide');
  const bin = atob(m[2]);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return { type: m[1], bytes };
}

/** Image `data:` à partir de son contenu binaire (logo lu sur le serveur). */
export function bytesDataUrl(type: string, bytes: Uint8Array): string {
  let bin = '';
  const CHUNK = 0x8000;
  for (let i = 0; i < bytes.length; i += CHUNK)
    bin += String.fromCharCode(...bytes.subarray(i, i + CHUNK));
  return `data:${type};base64,${btoa(bin)}`;
}

/** Paramètres du frontend reconstitués depuis `/bootstrap` (et le logo lu à part). */
export function settingsFromBootstrap(
  b: {
    settings: Record<string, unknown>;
    platforms: PlatformConfig[];
    options: AccommodationOption[];
  },
  logo: string,
): Settings {
  const { logoContentType: _type, ...rest } = b.settings;
  return {
    ...(rest as Omit<Settings, 'platforms' | 'options' | 'logo'>),
    logo,
    platforms: b.platforms,
    options: b.options,
  } as Settings;
}
