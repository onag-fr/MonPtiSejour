import { useState } from 'react';
import { Download, Trash2 } from 'lucide-react';
import { type Data, downloadRaw } from '../backup';
import type { DataRepository, LoadFailure } from '../repositories/dataRepository';
import { summarize } from '@monptisejour/shared/validation';
import { DEMO_MODE } from '../app/mode';
import { InfoPanel } from './InfoPanel';
import { SectionCard } from './SectionCard';
import { BackupRestore } from './BackupRestore';

/**
 * Écran affiché lorsque les données locales sont illisibles (AUD-03). Rien n'est écrit sans
 * action explicite ; le contenu brut est téléchargé avant toute restauration ou réinitialisation.
 */
export function RecoveryScreen({
  failure: { raw, message, details },
  repository,
}: {
  failure: LoadFailure;
  repository: DataRepository;
}) {
  const [status, setStatus] = useState('');
  const exportRaw = () => {
    if (raw !== null) downloadRaw(raw);
  };
  return (
    <>
      <header>
        <div>
          <b>MonPtiSéjour</b>
          <small>Récupération des données</small>
        </div>
      </header>
      <main>
        <h1>Récupération des données</h1>
        <SectionCard title="Données locales illisibles">
          <p className="error" role="alert">
            {message}
          </p>
          {!!details.length && (
            <ul>
              {summarize(details).map((d, i) => (
                <li key={i}>{d}</li>
              ))}
            </ul>
          )}
          <p>
            Les données enregistrées dans ce navigateur n’ont pas été modifiées. Exportez-les avant
            toute autre action.
          </p>
          <InfoPanel title="Exporter les données brutes" icon="info">
            <p>Télécharge le contenu enregistré tel quel, pour le conserver ou l’analyser.</p>
            <button className="primary" disabled={raw === null} onClick={exportRaw}>
              <Download size={16} /> Exporter
            </button>
            {raw === null && <p className="muted">Stockage du navigateur inaccessible.</p>}
          </InfoPanel>
          <InfoPanel title="Restaurer une sauvegarde" icon="info">
            <p>
              Remplace les données illisibles par une sauvegarde JSON après confirmation. Les
              données brutes sont téléchargées au préalable.
            </p>
            <BackupRestore
              onConfirm={(d: Data) => {
                exportRaw();
                // Écriture forcée : aucune donnée lisible n'a pu être chargée dans cet onglet.
                const saved = repository.save(d, { force: true });
                if (saved.ok) location.reload();
                else setStatus('Restauration impossible. ' + saved.message);
              }}
            />
          </InfoPanel>
          <InfoPanel title="Réinitialiser" icon="info">
            <p>
              Supprime les données illisibles de ce navigateur et redémarre l’application{' '}
              {DEMO_MODE ? 'avec les données de démonstration' : 'sans réservation'}. Les données
              brutes sont téléchargées au préalable.
            </p>
            <button
              className="delete-reservation"
              onClick={() => {
                if (
                  !confirm('Supprimer les données illisibles de ce navigateur ?') ||
                  !confirm('Confirmer la réinitialisation ? Cette action est définitive.')
                )
                  return;
                exportRaw();
                const reset = repository.reset();
                if (reset.ok) location.reload();
                else setStatus('Réinitialisation impossible. ' + reset.message);
              }}
            >
              <Trash2 size={16} /> Réinitialiser
            </button>
          </InfoPanel>
          <p role="status">{status}</p>
        </SectionCard>
      </main>
    </>
  );
}
