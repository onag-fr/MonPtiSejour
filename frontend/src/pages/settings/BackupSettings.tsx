import { Download } from 'lucide-react';
import { type Data, downloadBackup, EXPORT_WARNING } from '../../backup';
import type { Settings } from '@monptisejour/shared/settings';
import { InfoPanel } from '../../components/InfoPanel';
import { BackupRestore } from '../../components/BackupRestore';
import { ServerBackups } from '../../components/ServerBackups';
import type { BackupApi } from '../../api/backups';

/** Sauvegardes du serveur (mode `api`, V0.4.5.0). */
export type ServerBackupsAccess = {
  api: BackupApi;
  /** Données restaurées : relecture complète, avec le message donné. */
  onRestored: (message: string) => Promise<void>;
};

/** Rubrique « Sauvegarde et restauration » : enregistre immédiatement, sans brouillon. */
export function BackupSettings({
  data,
  save,
  onRestored,
  setMsg,
  server,
}: {
  data: Data;
  save: (d: Data) => Promise<void>;
  /** Aligne le brouillon des paramètres sur les données restaurées. */
  onRestored: (s: Settings) => void;
  setMsg: (m: string) => void;
  /**
   * Mode `api` (V0.4.5.0, décisions D2 et D3) : sauvegardes du serveur à la place de l'export et de
   * la restauration depuis le navigateur.
   */
  server?: ServerBackupsAccess;
}) {
  if (server) return <ServerBackups api={server.api} onRestored={server.onRestored} />;
  return (
    <>
      <InfoPanel title="Sauvegarde des données" icon="info">
        <p>
          La sauvegarde contient toutes les réservations et les paramètres. Le fichier contient les
          données personnelles des voyageurs, non chiffrées : conservez-le en lieu sûr.
        </p>
        <button
          className="primary"
          onClick={() => {
            // Avertissement avant le téléchargement (AB22, ADR-069, V0.4.5.0).
            if (!confirm(EXPORT_WARNING)) return;
            downloadBackup(data);
            setMsg('Téléchargement de la sauvegarde lancé.');
          }}
        >
          <Download size={16} /> Sauvegarder
        </button>
      </InfoPanel>
      <InfoPanel title="Restauration des données" icon="info">
        <p>
          Restaurer les données à partir d’un fichier JSON. Les données actuelles seront remplacées
          après confirmation ; une sauvegarde de sécurité des données actuelles est téléchargée au
          préalable.
        </p>
        <BackupRestore
          onConfirm={async (restored) => {
            downloadBackup(data);
            try {
              await save(restored);
              onRestored(restored.settings);
              setMsg(
                'Données restaurées. Une sauvegarde de sécurité des données précédentes a été téléchargée.',
              );
            } catch (e) {
              setMsg('Restauration impossible. ' + (e as Error).message);
            }
          }}
        />
      </InfoPanel>
    </>
  );
}
