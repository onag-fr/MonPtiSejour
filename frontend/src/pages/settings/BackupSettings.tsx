import { ServerBackups } from '../../components/ServerBackups';
import type { BackupApi } from '../../api/backups';

/** Sauvegardes du serveur (V0.4.5.0). */
export type ServerBackupsAccess = {
  api: BackupApi;
  /** Données restaurées : relecture complète, avec le message donné. */
  onRestored: (message: string) => Promise<void>;
  /** Anciennes données du navigateur supprimées (V0.4.6.0). */
  onLegacyChanged?: () => void;
};

/**
 * Rubrique « Sauvegarde et restauration » : sauvegardes du serveur (V0.4.5.0) ; depuis V0.4.6.0,
 * plus d'export ni de restauration depuis le navigateur (décision D4).
 */
export function BackupSettings({ server }: { server: ServerBackupsAccess }) {
  return (
    <ServerBackups
      api={server.api}
      onRestored={server.onRestored}
      onLegacyChanged={server.onLegacyChanged}
    />
  );
}
