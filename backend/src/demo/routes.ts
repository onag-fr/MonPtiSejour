/**
 * Heure de démonstration (V0.4.6.1, décisions D2 et D5) : PUT /demo/clock déplace l'heure simulée
 * du serveur (heure de l'hébergement, Europe/Paris, changements d'heure compris) ; elle avance
 * ensuite au rythme réel. Route présente seulement si le serveur a démarré avec une heure simulée
 * (`SIMULATED_NOW`, refusée en production) : 404 sinon. Non conservée au redémarrage. Écriture
 * tracée (AB09).
 */
import { PROPERTY_TIME_ZONE, wallClock, zonedInstant } from '@monptisejour/shared/clock';
import { Router } from 'express';
import type { ServerClock } from '../config';
import { parseBody } from '../configuration/routes';
import { DemoClockSchema } from '../contracts';
import type { User } from '../identity';
import type { Logger } from '../logger';

export function demoRouter(clock: ServerClock, logger: Logger) {
  const r = Router();
  const set = clock.set;
  if (!set) return r;
  r.put('/demo/clock', (req, res) => {
    const { date, time } = parseBody(DemoClockSchema, req);
    set(new Date(zonedInstant(`${date}T${time}:00`)));
    logger.trace({
      operation: 'demo.clock',
      result: 'success',
      traceId: String(res.locals.traceId),
      userObjectId: (res.locals.user as User).objectId,
      resourceId: 'clock',
    });
    res.json({ propertyClock: { ...wallClock(clock.now()), timeZone: PROPERTY_TIME_ZONE } });
  });
  return r;
}
