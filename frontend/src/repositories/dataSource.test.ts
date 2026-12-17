/** Source asynchrone adossée au dépôt LocalStorage (V0.4.1.0) : comportement identique. */
import { describe, expect, it } from 'vitest';
import { defaults } from '@monptisejour/shared/settings';
import {
  createLocalStorageRepository,
  type StorageEvents,
  type StorageLike,
} from './localStorageRepository';
import { localDataSource } from './dataSource';

describe('source locale asynchrone', () => {
  it('lecture, enregistrement et abonnement délégués au dépôt', async () => {
    const store = new Map<string, string>();
    const memory = (): StorageLike => ({
      getItem: (k) => store.get(k) ?? null,
      setItem: (k, v) => void store.set(k, v),
      removeItem: (k) => void store.delete(k),
    });
    const target = new EventTarget();
    const source = localDataSource(
      createLocalStorageRepository(memory, () => target as unknown as StorageEvents),
    );
    const first = await source.load();
    expect(first.ok && first.data.bookings).toEqual([]);
    const data = { settings: structuredClone(defaults), bookings: [] };
    data.settings.appName = 'Essai';
    expect(await source.save(data)).toEqual({ ok: true });
    const again = await source.load();
    expect(again.ok && again.data.settings.appName).toBe('Essai');
    const calls: number[] = [];
    const unsubscribe = source.subscribe(() => calls.push(1));
    target.dispatchEvent(Object.assign(new Event('storage'), { key: null }));
    unsubscribe();
    expect(calls).toEqual([1]);
  });
});
