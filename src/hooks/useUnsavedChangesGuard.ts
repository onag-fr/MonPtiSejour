import { useCallback, useEffect, useRef } from 'react';
import { useBlocker, useLocation, useNavigate } from 'react-router-dom';

/** Rechargement volontaire (bandeau de conflit) : pas d'alerte de sortie. */
let unloadAllowed = false;
export function allowPageUnload() {
  unloadAllowed = true;
}

/** Une navigation interne doit-elle être confirmée ? (les changements de paramètres d'URL ne quittent pas la page) */
export function shouldBlockNavigation({
  dirty,
  allowed,
  currentPath,
  nextPath,
}: {
  dirty: boolean;
  allowed: boolean;
  currentPath: string;
  nextPath: string;
}) {
  return dirty && !allowed && currentPath !== nextPath;
}

/**
 * Protection générique des modifications non enregistrées (AUD-21) : navigation interne,
 * boutons Précédent/Suivant du navigateur, rechargement et fermeture de l'onglet.
 * `allowNavigation()` lève la protection juste avant une navigation volontaire (après enregistrement).
 */
export function useUnsavedChangesGuard(dirty: boolean, message: string) {
  const allowed = useRef(false);
  const blocker = useBlocker(({ currentLocation, nextLocation }) =>
    shouldBlockNavigation({
      dirty,
      allowed: allowed.current,
      currentPath: currentLocation.pathname,
      nextPath: nextLocation.pathname,
    }),
  );
  useEffect(() => {
    if (blocker.state !== 'blocked') return;
    if (confirm(message)) blocker.proceed();
    else blocker.reset();
  }, [blocker, message]);
  useEffect(() => {
    if (!dirty) return;
    const onUnload = (e: BeforeUnloadEvent) => {
      if (unloadAllowed) return;
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onUnload);
    return () => window.removeEventListener('beforeunload', onUnload);
  }, [dirty]);
  return {
    allowNavigation: () => {
      allowed.current = true;
    },
  };
}

/**
 * Retour : page précédente si elle appartient à l'application, sinon page parente
 * (arrivée directe par un lien ou un favori).
 */
export function useBack(fallback: string) {
  const navigate = useNavigate();
  const location = useLocation();
  return useCallback(() => {
    if (location.key !== 'default') navigate(-1);
    else navigate(fallback, { replace: true });
  }, [navigate, location.key, fallback]);
}
