/**
 * Horloge de l'hébergement (AUD-04). Les règles métier manipulent des heures « murales »
 * (AAAA-MM-JJTHH:mm) exprimées dans le fuseau de l'hébergement, quel que soit le fuseau de
 * l'appareil. Le fuseau deviendra un paramètre de l'hébergement avec le backend.
 */
export const PROPERTY_TIME_ZONE = 'Europe/Paris';

export type WallClock = { date: string; time: string };

/** Date et heure murales d'un instant dans le fuseau donné. */
export function wallClock(instant: Date = new Date(), timeZone = PROPERTY_TIME_ZONE): WallClock {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    })
      .formatToParts(instant)
      .map((p) => [p.type, p.value]),
  );
  return {
    date: `${parts.year}-${parts.month}-${parts.day}`,
    time: `${parts.hour}:${parts.minute}`,
  };
}

/** Décalage (ms) du fuseau par rapport à UTC à un instant donné. */
function offsetAt(instant: number, timeZone: string) {
  const w = wallClock(new Date(instant), timeZone);
  return Date.parse(`${w.date}T${w.time}Z`) - Math.floor(instant / 60000) * 60000;
}

/**
 * Instant (ms depuis l'époque) correspondant à une heure murale dans le fuseau. Deux passes
 * suffisent à traiter les changements d'heure ; une heure inexistante (passage à l'heure d'été)
 * est décalée d'une heure, une heure répétée (passage à l'heure d'hiver) prend la première
 * occurrence.
 */
export function zonedInstant(wall: string, timeZone = PROPERTY_TIME_ZONE) {
  const asUtc = Date.parse(wall + 'Z');
  const first = asUtc - offsetAt(asUtc, timeZone);
  return asUtc - offsetAt(first, timeZone);
}

/** Minutes réellement écoulées entre deux heures murales du fuseau. */
export const minutesBetween = (from: string, to: string, timeZone = PROPERTY_TIME_ZONE) =>
  Math.round((zonedInstant(to, timeZone) - zonedInstant(from, timeZone)) / 60000);
