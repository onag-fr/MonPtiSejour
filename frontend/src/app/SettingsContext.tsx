import { createContext, useContext } from 'react';
import type { Settings } from '@monptisejour/shared/settings';

/**
 * Paramètres de l'hébergement actuellement enregistrés (AUD-09). Fournis par l'application ;
 * les composants les lisent ici et les passent explicitement aux fonctions métier.
 */
export const SettingsContext = createContext<Settings | null>(null);

export function useSettings(): Settings {
  const settings = useContext(SettingsContext);
  if (!settings) throw Error('SettingsContext absent : composant rendu hors de l’application.');
  return settings;
}
