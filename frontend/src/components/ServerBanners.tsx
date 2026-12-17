import { loginUrl } from '../api/client';
import type { ServerProblem } from '../api/status';

/**
 * Bandeaux de l'état du serveur (V0.4.1.0, décisions D4 et D6) : jamais bloquants, la page reste
 * consultable et les saisies en cours sont conservées dans la page (rien n'est enregistré
 * durablement).
 */
export function ServerBanners({
  problem,
  onRetry,
  returnPath,
}: {
  problem: ServerProblem;
  onRetry: () => void;
  returnPath: string;
}) {
  if (!problem) return null;
  const retry = (
    <button type="button" onClick={onRetry}>
      Réessayer
    </button>
  );
  if (problem === 'session')
    return (
      <div className="notice" role="alert">
        <p>
          Votre session a expiré. Reconnectez-vous dans un nouvel onglet, puis revenez ici : les
          saisies en cours de cette page sont conservées.
        </p>
        <button
          type="button"
          onClick={() => window.open(loginUrl(returnPath), '_blank', 'noopener,noreferrer')}
        >
          Se reconnecter
        </button>{' '}
        {retry}
      </div>
    );
  if (problem === 'forbidden')
    return (
      <div className="notice" role="alert">
        <p>Accès refusé : ce compte n’est pas autorisé à utiliser l’application.</p>
      </div>
    );
  if (problem === 'maintenance')
    return (
      <div className="notice" role="status">
        <p>
          Maintenance en cours : les modifications sont temporairement impossibles. Cette page se
          mettra à jour automatiquement.
        </p>
        {retry}
      </div>
    );
  return (
    <div className="notice" role="alert">
      <p>Serveur injoignable. Nouvelle tentative automatique dans quelques instants.</p>
      {retry}
    </div>
  );
}
