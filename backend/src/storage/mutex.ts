/**
 * Mutex applicatif (AB08, ADR-018) : sérialise les écritures d'un même processus pour limiter les
 * conflits, sans jamais être la seule garantie (les marqueurs de version protègent aussi contre un
 * second processus).
 */
export class Mutex {
  private tail: Promise<unknown> = Promise.resolve();

  /** Exécute `task` après les tâches précédentes ; une tâche en échec ne bloque pas les suivantes. */
  run<T>(task: () => Promise<T>): Promise<T> {
    const result = this.tail.then(task, task);
    this.tail = result.catch(() => undefined);
    return result;
  }
}
