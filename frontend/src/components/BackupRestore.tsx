import { useRef, useState } from 'react';
import { Upload } from 'lucide-react';
import { type Data, DataError, inspectBackup } from '../backup';
import { LIMITS } from '@monptisejour/shared/limits';
import { summarize } from '@monptisejour/shared/validation';

type Picked = { data: Data; warnings: string[] };
type Failure = { message: string; details: string[] };

/**
 * Sélection, analyse et confirmation d'une sauvegarde JSON. Les erreurs bloquent la
 * restauration ; les avertissements (règles métier actuelles) sont affichés avant confirmation.
 */
export function BackupRestore({ onConfirm }: { onConfirm: (d: Data) => void }) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [picked, setPicked] = useState<Picked | null>(null);
  const [failure, setFailure] = useState<Failure | null>(null);
  return (
    <>
      <button className="primary" onClick={() => fileRef.current?.click()}>
        <Upload size={16} /> Restaurer
      </button>
      <input
        ref={fileRef}
        hidden
        type="file"
        accept=".json,application/json"
        onChange={async (e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          setPicked(null);
          setFailure(null);
          if (!f) return;
          if (f.size > LIMITS.fileBytes)
            return setFailure({
              message: 'Sauvegarde trop volumineuse (10 Mo maximum).',
              details: [],
            });
          try {
            setPicked(inspectBackup(await f.text()));
          } catch (err) {
            setFailure(
              err instanceof DataError
                ? { message: err.message, details: err.details }
                : { message: 'Sauvegarde illisible.', details: [] },
            );
          }
        }}
      />
      {failure && (
        <div className="notice" role="alert">
          <p className="error">{failure.message} Aucune donnée n’a été modifiée.</p>
          {!!failure.details.length && (
            <ul>
              {summarize(failure.details).map((d, i) => (
                <li key={i}>{d}</li>
              ))}
            </ul>
          )}
        </div>
      )}
      {picked && (
        <>
          <p>
            {picked.data.bookings.length} réservation(s) · {picked.data.settings.propertyName}
          </p>
          {!!picked.warnings.length && (
            <div className="notice" role="alert">
              <p>
                Ces réservations ne respectent pas les règles actuelles de l’hébergement. Elles
                seront restaurées telles quelles :
              </p>
              <ul>
                {summarize(picked.warnings).map((w, i) => (
                  <li key={i}>{w}</li>
                ))}
              </ul>
            </div>
          )}
          <button
            onClick={() => {
              if (!confirm('Remplacer toutes les données actuelles ?')) return;
              onConfirm(picked.data);
              setPicked(null);
            }}
          >
            Confirmer la restauration
          </button>
        </>
      )}
    </>
  );
}
