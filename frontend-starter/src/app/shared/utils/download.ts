/** Extension de fichier selon le type renvoyé (audio, ou PNG pour l'affiche d'une prise). */
const EXTENSIONS: Record<string, string> = {
  'audio/mpeg': 'mp3',
  'audio/mp3': 'mp3',
  'audio/wav': 'wav',
  'audio/x-wav': 'wav',
  'audio/wave': 'wav',
  'audio/ogg': 'ogg',
  'audio/webm': 'webm',
  'video/webm': 'webm',
  'audio/mp4': 'm4a',
  'audio/x-m4a': 'm4a',
  'audio/aac': 'aac',
  'audio/flac': 'flac',
  'image/png': 'png',
};

/**
 * Nom du fichier téléchargé : le titre sans caractères interdits par les systèmes
 * de fichiers, suivi de l'extension du type audio (« piste » si le titre est vide).
 */
export function downloadName(title: string, mimeType: string): string {
  const base =
    title
      .replace(/[\\/:*?"<>|\u0000-\u001f]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .replace(/^\.+/, '')
      .slice(0, 100)
      .trim() || 'piste';
  const type = mimeType.split(';')[0].trim().toLowerCase();
  const ext = EXTENSIONS[type];
  return ext ? `${base}.${ext}` : base;
}

/** Fait télécharger un fichier déjà chargé dans le navigateur (URL de blob). */
export function saveBlobUrl(url: string, name: string, doc: Document = document): void {
  const link = doc.createElement('a');
  link.href = url;
  link.download = name;
  link.rel = 'noopener';
  doc.body.appendChild(link);
  link.click();
  link.remove();
}
