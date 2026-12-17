/**
 * Planification dans le processus (V0.3.6.0, décision D7 du 17 décembre 2026) : un tour au
 * démarrage puis toutes les 15 minutes. Chaque tâche est idempotente et décide elle-même si elle
 * est due (sauvegarde quotidienne à 3 h avec rattrapage, reprise d'une restauration interrompue,
 * anonymisation) : un tour manqué ou un second processus sont sans conséquence. Les tours ne se
 * chevauchent jamais ; l'échec d'une tâche n'empêche pas les suivantes.
 */
import type { Logger } from '../logger';
import { errorCode } from '../persistence';

export const TICK_MS = 15 * 60 * 1000;

export type Job = { name: string; run: () => Promise<unknown> };

export class Scheduler {
  private running: Promise<void> | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;

  constructor(
    private readonly jobs: Job[],
    private readonly logger: Logger,
  ) {}

  /** Un tour : tâches dans l'ordre ; un tour déjà en cours est rejoint, jamais doublé. */
  tick(): Promise<void> {
    this.running ??= (async () => {
      for (const job of this.jobs)
        try {
          await job.run();
        } catch (err) {
          this.logger.error('job_failed', { job: job.name, error: errorCode(err) });
        }
    })().finally(() => {
      this.running = null;
    });
    return this.running;
  }

  /** Démarre les tours périodiques (minuteur non bloquant pour l'arrêt du processus). */
  start(intervalMs = TICK_MS) {
    if (this.timer) return;
    this.timer = setInterval(() => void this.tick(), intervalMs);
    this.timer.unref();
  }

  stop() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }
}
