import { useEffect } from 'react';

/**
 * Relance `run` au retour sur l'onglet (focus, page de nouveau visible). Extrait de la
 * préparation de l'hébergement (V0.9.2.0) en V0.9.3.0 (arbitrage T13), sans changement.
 */
export function useOnReturn(run: () => void) {
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === 'visible') run();
    };
    window.addEventListener('focus', run);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.removeEventListener('focus', run);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [run]);
}
