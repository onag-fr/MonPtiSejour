import { Download } from 'lucide-react';
import { type Data, downloadBackup } from '../../backup';
import type { Settings } from '@monptisejour/shared/settings';
import { InfoPanel } from '../../components/InfoPanel';
import { BackupRestore } from '../../components/BackupRestore';

/** Rubrique « Sauvegarde et restauration » : enregistre immédiatement, sans brouillon. */
export function BackupSettings({
  data,
  save,
  onRestored,
  setMsg,
}: {
  data: Data;
  save: (d: Data) => Promise<void>;
  /** Aligne le brouillon des paramètres sur les données restaurées. */
  onRestored: (s: Settings) => void;
  setMsg: (m: string) => void;
}) {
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
