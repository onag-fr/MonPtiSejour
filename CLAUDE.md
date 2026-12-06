# MonPtiSéjour — Instructions Claude Code

@AGENTS.md

## Documents de référence

@PROJECT.md
@TECHNICAL_AUDIT.md
@ROADMAP.md
@REVENUE_SPECIFICATION.md

## Méthodologie de travail

- Respecter les instructions définies dans AGENTS.md.
- Respecter le périmètre fonctionnel et graphique validé.
- Respecter le plan de remédiation défini dans ROADMAP.md.
- Ne pas anticiper les travaux des versions suivantes sans autorisation.
- Signaler toute incohérence entre la documentation et le code source.
- Présenter les impacts et les risques avant toute modification structurante.
- Maintenir les documents de référence à jour.
- Commits et push autorisés sans demande préalable (décision du propriétaire, 5 décembre 2026), aux conditions suivantes :
  - uniquement après `npm run quality` réussi (et `npm audit` si les dépendances changent) ;
  - commits atomiques et lisibles, en français, séparant outillage, formatage et changements fonctionnels ;
  - push sur `origin/main` en avance rapide uniquement ;
  - toujours soumis à autorisation explicite : push forcé, réécriture d'historique publié, `git reset --hard`, suppression de branche, tag, incrément de version, et tout commit de secrets, de `.env` ou de données voyageurs réelles ;
  - indiquer les commits et le push dans le bilan de fin de tâche.
- Communiquer en français.