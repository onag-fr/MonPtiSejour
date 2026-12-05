import { useCallback, useEffect, useRef, useState } from 'react';
import type { Data } from '../backup';
import type { Booking } from '../domain';
import type { Settings } from '../settings';
import type { DataRepository } from '../repositories/dataRepository';

/**
 * Données de l'application, enregistrement via le dépôt et synchronisation entre onglets
 * (AUD-02, AUD-10).
 */
export function useAppData({
  initial,
  repository,
  unsaved,
  onPlatformsReset,
  notify,
}: {
  initial: Data;
  repository: DataRepository;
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
  const allowUnload = useRef(false);
  const unloadAllowed = useCallback(() => allowUnload.current, []);

  const saveBookings = (next: Booking[]) => {
    const saved = repository.save({ settings: config, bookings: next });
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

  /** Enregistre paramètres et réservations ; lève une erreur avec le motif en cas d'échec. */
  const saveData = (d: Data) => {
    const saved = repository.save(d);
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
  const onExternalChange = useRef(() => {});
  useEffect(() => {
    onExternalChange.current = () => {
      if (unsaved) return setStale(true);
      const loaded = repository.load();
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
  useEffect(() => repository.subscribe(() => onExternalChange.current()), [repository]);

  const reloadPage = () => {
    if (
      unsaved &&
      !confirm('Recharger la page ? Les modifications non enregistrées seront perdues.')
    )
      return;
    allowUnload.current = true;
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
    /** true si la page est rechargée volontairement (pas d'alerte de sortie). */
    unloadAllowed,
  };
}
