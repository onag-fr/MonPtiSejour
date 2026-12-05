import { settings as legacySettings, platformName, type Settings } from './settings';
import { type Booking, guests, nights, vehicleLabel, labels, status, fmt } from './domain';
export type SectionData = {
  title: string;
  context?: string;
  headers: string[];
  rows: string[][];
  privateColumns?: number[];
};
/**
 * Paramètres obligatoires pour TypeScript (AUD-09). L'ordre des paramètres historiques est
 * conservé pour scripts/test-export.cjs, qui s'appuie sur le repli global.
 */
export function bookingData(
  title: string,
  rs: Booking[],
  now: string,
  context: string | undefined,
  detail: boolean,
  s: Settings,
): SectionData {
  const headers = [
    'Voyageur',
    'Plateforme',
    'Statut',
    'Arrivée',
    'Départ',
    'Nuits',
    'Voyageurs',
    'Véhicules',
    ...(detail ? ['Référence', 'Accueil', 'Note'] : []),
  ];
  return {
    title,
    context,
    headers,
    rows: rs.map((r) => [
      r.name,
      platformName(r.platform, s),
      labels[status(r, now)],
      `${fmt(r.start, true)} à ${r.arrival}`,
      `${fmt(r.end, true)} à ${r.departure}`,
      String(nights(r)),
      guests(r),
      vehicleLabel(r),
      ...(detail ? [r.reference, r.welcome, r.notes] : []),
    ]),
    privateColumns: detail ? [8, 10] : [],
  };
}
export function csv(data: SectionData) {
  const cell = (s: string) =>
    '"' + (/^[\s\uFEFF]*[=+\-@]|^[\t\r\n]/.test(s) ? "'" + s : s).replace(/"/g, '""') + '"';
  return '\uFEFF' + [data.headers, ...data.rows].map((r) => r.map(cell).join(';')).join('\r\n');
}
export function shareText(data: SectionData, includePrivate: boolean, s: Settings) {
  return [
    (s ?? legacySettings).propertyName,
    data.title,
    data.context || '',
    ...data.rows.map((r) =>
      data.headers
        .map((h, i) =>
          !includePrivate && data.privateColumns?.includes(i) ? '' : `${h} : ${r[i] || '—'}`,
        )
        .filter(Boolean)
        .join('\n'),
    ),
    ...(!data.rows.length ? ['Aucune information à afficher.'] : []),
  ]
    .filter(Boolean)
    .join('\n\n');
}
