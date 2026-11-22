/**
 * Salutation selon l'heure (Dar Sout) : en darija le matin et le soir,
 * en amazigh l'après-midi. En lettres latines, puis dans l'écriture d'origine
 * (arabe, ou tifinagh pour l'amazigh).
 */
export interface Greeting {
  latin: string;
  script: string;
  /** Langue de `script` : arabe (ar) ou amazigh standard en tifinagh (zgh). */
  lang: 'ar' | 'zgh';
  dir: 'rtl' | 'ltr';
}

/**
 * - avant 12 h : « Sbah lkhir » (bonjour, littéralement « matin de bien ») ;
 * - de 12 h à 18 h : « Azul » (salut, en amazigh) ;
 * - à partir de 18 h : « Msa lkhir » (bonsoir).
 */
export function greetingFor(hour: number): Greeting {
  if (hour < 12) return { latin: 'Sbah lkhir', script: 'صباح الخير', lang: 'ar', dir: 'rtl' };
  if (hour < 18) return { latin: 'Azul', script: 'ⴰⵣⵓⵍ', lang: 'zgh', dir: 'ltr' };
  return { latin: 'Msa lkhir', script: 'مساء الخير', lang: 'ar', dir: 'rtl' };
}

/** Premier mot du nom (« Youssef Ben… » → « Youssef ») ; vide si le nom est absent. */
export function firstName(name: string | undefined | null): string {
  return (name ?? '').trim().split(/\s+/)[0] ?? '';
}
