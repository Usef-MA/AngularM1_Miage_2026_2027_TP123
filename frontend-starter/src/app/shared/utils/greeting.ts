/** Salutation en darija (marocain) selon l'heure, en lettres latines et en arabe. */
export interface Greeting {
  darija: string;
  arabic: string;
}

/**
 * - 5 h – 12 h : « Sbah l'khir » (bonjour, littéralement « matin de bien ») ;
 * - 12 h – 18 h : « Salam » ;
 * - 18 h – 23 h : « Msa l'khir » (bonsoir) ;
 * - 23 h – 5 h : « Tsbah 3la khir » (bonne nuit).
 */
export function greetingFor(hour: number): Greeting {
  if (hour >= 5 && hour < 12) return { darija: "Sbah l'khir", arabic: 'صباح الخير' };
  if (hour >= 12 && hour < 18) return { darija: 'Salam', arabic: 'السلام' };
  if (hour >= 18 && hour < 23) return { darija: "Msa l'khir", arabic: 'مساء الخير' };
  return { darija: 'Tsbah 3la khir', arabic: 'تصبح على خير' };
}

/** Premier mot du nom (« Youssef Ben… » → « Youssef ») ; vide si le nom est absent. */
export function firstName(name: string | undefined | null): string {
  return (name ?? '').trim().split(/\s+/)[0] ?? '';
}
