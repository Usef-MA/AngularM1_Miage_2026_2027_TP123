/*
 * Transitions entre les pages (View Transitions API, activée dans le routeur
 * avec withViewTransitions). Le navigateur photographie l'ancienne page puis
 * la nouvelle et passe de l'une à l'autre en fondu.
 *
 * Pour qu'un élément « vole » d'une page à l'autre (la pochette d'une instru
 * qui devient celle de la session studio), il doit porter le même
 * `view-transition-name` des deux côtés, et ce nom doit être unique sur la page.
 */

/** Nom partagé entre la pochette cliquée et celle de la session studio. */
export const SESSION_ART = 'session-art';

let marked: HTMLElement | null = null;

/** Donne le nom de transition à l'élément cliqué (et le retire du précédent). */
export function morphFrom(element: HTMLElement, name = SESSION_ART): void {
  if (marked && marked !== element) marked.style.removeProperty('view-transition-name');
  element.style.setProperty('view-transition-name', name);
  marked = element;
}

/** L'utilisateur préfère moins d'animations : on saute la transition. */
export function prefersReducedMotion(win: Window | undefined = globalThis.window): boolean {
  return !!win?.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}
