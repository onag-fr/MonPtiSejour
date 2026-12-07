/**
 * Montants et pourcentages (V0.2.9.0, décision A1). Montants en centimes entiers d'euro ;
 * pourcentages en points de base entiers (1 550 = 15,50 %). Aucun calcul en virgule flottante
 * sur les montants : les arrondis sont explicites et les répartitions conservent les totaux.
 */

/** Part d'un montant en points de base, arrondie au centime le plus proche (0,5 vers le haut). */
export function percentOf(cents: number, basisPoints: number): number {
  const product = cents * basisPoints;
  const sign = product < 0 ? -1 : 1;
  return sign * Math.floor((Math.abs(product) + 5000) / 10000);
}

/**
 * Répartit un montant entier selon des poids positifs, au centime près (méthode des plus forts
 * restes) : la somme des parts est toujours égale au montant. À reste égal, le centime va à la
 * première position (ordre chronologique des nuits), ce qui rend le résultat déterministe.
 */
export function allocate(totalCents: number, weights: number[]): number[] {
  if (!weights.length) return [];
  const sumWeights = weights.reduce((a, w) => a + w, 0);
  const shares = sumWeights > 0 ? weights : weights.map(() => 1);
  const sum = sumWeights > 0 ? sumWeights : weights.length;
  const sign = totalCents < 0 ? -1 : 1;
  const total = Math.abs(totalCents);
  const exact = shares.map((w) => (total * w) / sum);
  const parts = exact.map(Math.floor);
  let rest = total - parts.reduce((a, p) => a + p, 0);
  const order = exact
    .map((x, i) => ({ i, r: x - Math.floor(x) }))
    .sort((a, b) => b.r - a.r || a.i - b.i);
  for (let k = 0; rest > 0; k++, rest--) parts[order[k % order.length].i]++;
  return parts.map((p) => sign * p);
}

/** Affichage français : « 1 234,50 € ». */
export function formatEuros(cents: number): string {
  return (
    new Intl.NumberFormat('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
      .format(cents / 100)
      .replace(/\u202f/g, '\u00a0') + '\u00a0€'
  );
}

/** Affichage d'un taux : « 15,5 % ». */
export function formatPercent(basisPoints: number): string {
  return (
    new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 }).format(basisPoints / 100) +
    '\u00a0%'
  );
}

/**
 * Saisie d'un montant en euros (« 129 », « 129,5 », « 1 234,56 », « 12.30 € »). Chaîne vide :
 * null (non renseigné, distinct de 0). Valeur invalide ou plus de deux décimales : undefined.
 */
export function parseEuros(text: string): number | null | undefined {
  const t = text.replace(/[\s\u00a0\u202f€]/g, '').replace(',', '.');
  if (!t) return null;
  if (!/^-?\d+(\.\d{1,2})?$/.test(t)) return undefined;
  const [units, decimals = ''] = t.replace('-', '').split('.');
  const cents = Number(units) * 100 + Number((decimals + '00').slice(0, 2));
  return t.startsWith('-') ? -cents : cents;
}

/** Saisie d'un pourcentage (« 15,5 », « 15,50 % ») en points de base ; mêmes conventions. */
export function parsePercent(text: string): number | null | undefined {
  const t = text.replace(/[\s\u00a0\u202f%]/g, '');
  if (!t) return null;
  const cents = parseEuros(t);
  return cents === undefined || cents === null || cents < 0 ? undefined : cents;
}

/** Valeur d'un champ de saisie à partir de centimes (« 129,50 ») ; vide si non renseigné. */
export const centsToInput = (cents: number | null | undefined) =>
  cents == null ? '' : (cents / 100).toFixed(2).replace('.', ',').replace(/,00$/, '');

/** Valeur d'un champ de taux à partir de points de base, sans zéro superflu (« 15,5 »). */
export const rateToInput = (basisPoints: number | null | undefined) =>
  basisPoints == null
    ? ''
    : (basisPoints / 100).toFixed(2).replace(/0+$/, '').replace(/\.$/, '').replace('.', ',');
