import type { Dispatch, SetStateAction } from 'react';
import type { Data } from '../../backup';
import type { Settings } from '@monptisejour/shared/settings';

/** Propriétés communes aux rubriques des paramètres (brouillon non enregistré). */
export type RubricProps = {
  /** Paramètres en cours de modification. */
  s: Settings;
  setS: Dispatch<SetStateAction<Settings>>;
  change: <K extends keyof Settings>(k: K, v: Settings[K]) => void;
  /** Données enregistrées (réservations utilisées pour interdire certaines suppressions). */
  data: Data;
};
