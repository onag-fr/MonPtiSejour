import { useEffect, useRef, useState } from 'react';
import { allowPageUnload } from './useUnsavedChangesGuard';
import type { Data } from '../backup';
import type { Booking } from '@monptisejour/shared/domain';
import type { Settings } from '@monptisejour/shared/settings';
import type { DataSource } from '../repositories/dataSource';

/**
 * Données de l'application, enregistrement via la source et synchronisation entre onglets
 * (AUD-02, AUD-10). Enregistrements asynchrones depuis V0.4.1.0 : l'état affiché n'est mis à
 * jour qu'après un enregistrement réussi ; en cas d'échec, la saisie reste dans le formulaire.
 */
export function useAppData({
  initial,
  source,
  unsaved,
  onPlatformsReset,
  notify,
}: {
  initial: Data;
  source: DataSource;
  /** Saisies non enregistrées dans cet onglet (formulaire ou paramètres). */
  unsaved: boolean;
  /** Réinitialise les filtres de plateformes après un changement de paramètres. */
  onPlatformsReset: (settings: Settings) => void;
  notify: (message: string) => void;
}) {
  const [config, setConfig] = useState(initial.settings),
    [bookings, setBookings] = useState(initial.bookings),
    // Données modifiées dans un autre onglet alors que celui-ci a des saisies en cours.
    [stale, setStale] = useState(false),
    // Incrémenté à chaque mise à jour venue d'un autre onglet (réinitialise les paramètres affichés).
    [externalVersion, setExternalVersion] = useState(0);

  const saveBookings = async (next: Booking[]) => {
    const saved = await source.save({ settings: config, bookings: next });
    if (!saved.ok) {
      if (saved.conflict) setStale(true);
      alert(
        saved.conflict
          ? 'Enregistrement refusé. ' +
              saved.message +
              ' Rechargez la page pour afficher les données à jour.'
          : 'Enregistrement impossible. ' + saved.message,
      );
      return false;
    }
    setBookings(next);
    return true;
  };

  /** Enregistre paramètres et réservations ; rejette avec le motif en cas d'échec. */
  const saveData = async (d: Data) => {
    const saved = await source.save(d);
    if (!saved.ok) {
      if (saved.conflict) setStale(true);
      throw Error(saved.message);
    }
    setConfig(d.settings);
    setBookings(d.bookings);
    onPlatformsReset(d.settings);
  };

  // Modification faite dans un autre onglet : mise à jour immédiate sans saisie en cours,
  // sinon bandeau ; l'enregistrement sera de toute façon refusé tant que l'onglet n'est pas rechargé.
  const onExternalChange = useRef(async () => {});
  useEffect(() => {
    onExternalChange.current = async () => {
      if (unsaved) return setStale(true);
      const loaded = await source.load();
      if (!loaded.ok) return setStale(true);
      const d = loaded.data;
      if (JSON.stringify(d.settings.platforms) !== JSON.stringify(config.platforms))
        onPlatformsReset(d.settings);
      setConfig(d.settings);
      setBookings(d.bookings);
      setExternalVersion((k) => k + 1);
      notify('Données mises à jour depuis un autre onglet.');
    };
  });
  useEffect(() => {
    return source.subscribe(() => void onExternalChange.current());
  }, [source]);

  const reloadPage = () => {
    if (
      unsaved &&
      !confirm('Recharger la page ? Les modifications non enregistrées seront perdues.')
    )
      return;
    allowPageUnload();
    location.reload();
  };

  return {
    config,
    bookings,
    saveBookings,
    saveData,
    stale,
    externalVersion,
    reloadPage,
  };
}
