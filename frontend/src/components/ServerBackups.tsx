import { useCallback, useEffect, useRef, useState } from 'react';
import { Download, RotateCcw, Save, Trash2, Upload } from 'lucide-react';
import { LIMITS } from '@monptisejour/shared/limits';
import { summarize } from '@monptisejour/shared/validation';
import { download, downloadRaw, EXPORT_WARNING } from '../backup';
import { legacyEntries, removeLegacy } from '../legacy/localData';
import {
  BACKUP_KINDS,
  type BackupAnalysis,
  type BackupApi,
  type BackupInfo,
  type BackupStatus,
  backupFailure,
  downloadName,
  formatDateTime,
  formatSize,
  RESTORE_CONFIRM,
  summaryLines,
} from '../api/backups';
import { InfoPanel } from './InfoPanel';

/** Contenu analysé en attente de confirmation : sauvegarde du serveur ou fichier importé. */
type Pending =
  | { source: 'stored'; backup: BackupInfo; analysis: BackupAnalysis }
  | { source: 'file'; name: string; file: Uint8Array; analysis: BackupAnalysis };

/**
 * Rubrique Sauvegarde en mode serveur (V0.4.5.0, décisions D2 à D6) : sauvegardes du serveur
 * (état, sauvegarde manuelle, téléchargement précédé de l'avertissement AB22, restauration) et
 * import d'un fichier. Restauration et import : analyse par le serveur, résumé, erreurs et
 * avertissements affichés avant confirmation ; données relues ensuite (`onRestored`).
 */
export function ServerBackups({
  api,
  onRestored,
  onLegacyChanged,
}: {
  api: BackupApi;
  /** Données restaurées : relecture complète, avec le message donné. */
  onRestored: (message: string) => Promise<void>;
  /** Anciennes données du navigateur supprimées (bandeau de l'application, V0.4.6.0). */
  onLegacyChanged?: () => void;
}) {
  // Anciennes données du navigateur (V0.4.6.0, décision D5) : téléchargement, import, suppression.
  const [legacy, setLegacy] = useState(() => legacyEntries());
  const [backups, setBackups] = useState<BackupInfo[] | null>(null);
  const [status, setStatus] = useState<BackupStatus | null>(null);
  const [loadError, setLoadError] = useState('');
  const [busy, setBusy] = useState('');
  const [message, setMessage] = useState('');
  const [pending, setPending] = useState<Pending | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const reload = useCallback(async () => {
    try {
      const [list, state] = await Promise.all([api.list(), api.status()]);
      setBackups(list);
      setStatus(state);
      setLoadError('');
    } catch (err) {
      setLoadError(backupFailure(err));
    }
  }, [api]);
  useEffect(() => {
    void reload();
  }, [reload]);

  /** Opération en cours (boutons désactivés) ; message d'échec sans donnée technique. */
  const run = async (label: string, action: () => Promise<void>) => {
    if (busy) return;
    setBusy(label);
    setMessage('');
    try {
      await action();
    } catch (err) {
      setMessage(backupFailure(err));
    } finally {
      setBusy('');
    }
  };

  const createNow = () =>
    run('Sauvegarde en cours…', async () => {
      const made = await api.create();
      await reload();
      setMessage(`Sauvegarde du ${formatDateTime(made.createdAt)} enregistrée sur le serveur.`);
    });

  const downloadBackup = (b: BackupInfo) => {
    // Avertissement avant le téléchargement (AB22, ADR-069, D4).
    if (!confirm(EXPORT_WARNING)) return;
    void run('Téléchargement…', async () => {
      download(await api.download(b.id), downloadName(b), 'application/json');
      setMessage('Téléchargement de la sauvegarde lancé.');
    });
  };

  const analyzeStored = (b: BackupInfo) =>
    run('Analyse…', async () => {
      setPending(null);
      setPending({ source: 'stored', backup: b, analysis: await api.analyzeStored(b.id) });
    });

  const analyzeFile = (f: File) =>
    run('Analyse…', async () => {
      setPending(null);
      if (f.size > LIMITS.fileBytes) {
        setMessage('Sauvegarde trop volumineuse (10 Mo maximum). Aucune donnée n’a été modifiée.');
        return;
      }
      const file = new Uint8Array(await f.arrayBuffer());
      setPending({ source: 'file', name: f.name, file, analysis: await api.analyzeFile(file) });
    });

  const confirmRestore = (p: Pending) => {
    if (!confirm(RESTORE_CONFIRM)) return;
    void run('Restauration en cours…', async () => {
      const result =
        p.source === 'stored'
          ? await api.restoreStored(p.backup.id, p.analysis.sha256)
          : await api.importFile(p.file, p.analysis.sha256);
      setPending(null);
      const list = await api.list().catch(() => null);
      const pre = list?.find((b) => b.id === result.preRestore);
      await onRestored(
        'Données restaurées.' +
          (pre ? ` Sauvegarde préalable : ${formatDateTime(pre.createdAt)}.` : ''),
      );
    });
  };

  const downloadLegacy = (raw: string) => {
    if (!confirm(EXPORT_WARNING)) return;
    downloadRaw(raw);
    setMessage('Téléchargement des anciennes données lancé.');
  };
  const importLegacy = (label: string, raw: string) =>
    run('Analyse…', async () => {
      setPending(null);
      const file = new TextEncoder().encode(raw);
      setPending({ source: 'file', name: label, file, analysis: await api.analyzeFile(file) });
    });
  const removeFromBrowser = (key: string, label: string) => {
    if (
      !confirm(
        `Supprimer « ${label} » de ce navigateur ? Téléchargez ces données au préalable si vous souhaitez les conserver.`,
      ) ||
      !confirm('Confirmer la suppression ? Cette action est définitive.')
    )
      return;
    setMessage(
      removeLegacy([key])
        ? `« ${label} » supprimé de ce navigateur.`
        : 'Suppression impossible : stockage du navigateur inaccessible.',
    );
    setLegacy(legacyEntries());
    onLegacyChanged?.();
  };

  const disabled = !!busy;
  return (
    <>
      <InfoPanel title="Sauvegardes du serveur" icon="info">
        <p>
          Le serveur sauvegarde les données chaque jour à 3 h, chaque mois, et avant chaque
          restauration ou import. Les fichiers téléchargés contiennent les données personnelles des
          voyageurs, non chiffrées.
        </p>
        {status && (
          <p>
            {status.lastSuccess
              ? `Dernière sauvegarde : ${formatDateTime(status.lastSuccess.createdAt)} (${BACKUP_KINDS[status.lastSuccess.kind].toLowerCase()}).`
              : 'Aucune sauvegarde pour le moment.'}{' '}
            Prochaine sauvegarde automatique : {formatDateTime(status.nextRunAt)}.
          </p>
        )}
        <button className="primary" disabled={disabled} onClick={() => void createNow()}>
          <Save size={16} /> Sauvegarder maintenant
        </button>
        {loadError ? (
          <div className="notice" role="alert">
            <p>{loadError}</p>
            <button type="button" onClick={() => void reload()}>
              Réessayer
            </button>
          </div>
        ) : !backups ? (
          <p className="muted" role="status">
            Chargement des sauvegardes…
          </p>
        ) : backups.length ? (
          <div
            className="table-scroll"
            tabIndex={0}
            role="region"
            aria-label="Sauvegardes du serveur, tableau défilant"
          >
            <table className="revenue-table">
              <thead>
                <tr>
                  <th scope="col">Date</th>
                  <th scope="col">Type</th>
                  <th scope="col">Réservations</th>
                  <th scope="col">Taille</th>
                  <th scope="col">Actions</th>
                </tr>
              </thead>
              <tbody>
                {backups.map((b) => (
                  <tr key={b.id}>
                    <th scope="row">{formatDateTime(b.createdAt)}</th>
                    <td>{BACKUP_KINDS[b.kind]}</td>
                    <td>{b.reservations}</td>
                    <td>{formatSize(b.sizeBytes)}</td>
                    <td>
                      <button
                        type="button"
                        disabled={disabled}
                        aria-label={`Télécharger la sauvegarde du ${formatDateTime(b.createdAt)}`}
                        onClick={() => downloadBackup(b)}
                      >
                        <Download size={16} aria-hidden="true" /> Télécharger
                      </button>{' '}
                      <button
                        type="button"
                        disabled={disabled}
                        aria-label={`Restaurer la sauvegarde du ${formatDateTime(b.createdAt)}`}
                        onClick={() => void analyzeStored(b)}
                      >
                        <RotateCcw size={16} aria-hidden="true" /> Restaurer…
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="muted">Aucune sauvegarde sur le serveur.</p>
        )}
      </InfoPanel>
      <InfoPanel title="Importer un fichier de sauvegarde" icon="info">
        <p>
          Remplacer toutes les données du serveur par celles d’un fichier JSON (formats 1 à 7, 10 Mo
          au plus). Le fichier est analysé avant toute modification.
        </p>
        <button className="primary" disabled={disabled} onClick={() => fileRef.current?.click()}>
          <Upload size={16} /> Choisir un fichier…
        </button>
        <input
          ref={fileRef}
          hidden
          type="file"
          accept=".json,application/json"
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = '';
            if (f) void analyzeFile(f);
          }}
        />
      </InfoPanel>
      {!!legacy.length && (
        <InfoPanel title="Données d’une ancienne version dans ce navigateur" icon="info">
          <p>
            Ces données ont été enregistrées dans ce navigateur par une version antérieure de
            l’application. Elles ne sont plus utilisées : téléchargez-les, importez-les sur le
            serveur ou supprimez-les de ce navigateur.
          </p>
          <ul className="legacy-data">
            {legacy.map((e) => (
              <li key={e.key}>
                <b>{e.label}</b> —{' '}
                {e.reservations === null
                  ? 'contenu illisible'
                  : `${e.reservations} réservation${e.reservations > 1 ? 's' : ''}`}{' '}
                <button
                  type="button"
                  disabled={disabled}
                  aria-label={`Télécharger : ${e.label}`}
                  onClick={() => downloadLegacy(e.raw)}
                >
                  <Download size={16} aria-hidden="true" /> Télécharger
                </button>{' '}
                {e.reservations !== null && (
                  <button
                    type="button"
                    disabled={disabled}
                    aria-label={`Importer sur le serveur : ${e.label}`}
                    onClick={() => void importLegacy(e.label, e.raw)}
                  >
                    <Upload size={16} aria-hidden="true" /> Importer sur le serveur…
                  </button>
                )}{' '}
                <button
                  type="button"
                  disabled={disabled}
                  aria-label={`Supprimer de ce navigateur : ${e.label}`}
                  onClick={() => removeFromBrowser(e.key, e.label)}
                >
                  <Trash2 size={16} aria-hidden="true" /> Supprimer de ce navigateur
                </button>
              </li>
            ))}
          </ul>
        </InfoPanel>
      )}
      {pending && (
        <InfoPanel
          title={
            pending.source === 'stored'
              ? `Restaurer la sauvegarde du ${formatDateTime(pending.backup.createdAt)}`
              : `Importer « ${pending.name} »`
          }
          icon="info"
        >
          {summaryLines(pending.analysis).map((l) => (
            <p key={l}>{l}</p>
          ))}
          {!pending.analysis.valid ? (
            <div className="notice" role="alert">
              <p className="error">Contenu refusé. Aucune donnée n’a été modifiée.</p>
              <ul>
                {summarize(pending.analysis.errors).map((d, i) => (
                  <li key={i}>{d}</li>
                ))}
              </ul>
            </div>
          ) : (
            <>
              {!!pending.analysis.warnings.length && (
                <div className="notice">
                  <p>
                    Avertissements (règles actuelles des paramètres) : les données seront restaurées
                    telles quelles.
                  </p>
                  <ul>
                    {summarize(pending.analysis.warnings).map((w, i) => (
                      <li key={i}>{w}</li>
                    ))}
                  </ul>
                </div>
              )}
              <button
                className="primary"
                disabled={disabled}
                onClick={() => confirmRestore(pending)}
              >
                {pending.source === 'stored' ? 'Confirmer la restauration' : 'Confirmer l’import'}
              </button>
            </>
          )}{' '}
          <button type="button" disabled={disabled} onClick={() => setPending(null)}>
            Annuler
          </button>
        </InfoPanel>
      )}
      {(busy || message) && <p role="status">{busy || message}</p>}
    </>
  );
}
