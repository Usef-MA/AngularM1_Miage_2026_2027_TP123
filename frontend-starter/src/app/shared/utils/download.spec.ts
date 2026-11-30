import { downloadName, saveBlobUrl } from './download';

describe('downloadName (nom du fichier téléchargé)', () => {
  it.each([
    ['Nuit à Fès', 'audio/mpeg', 'Nuit à Fès.mp3'],
    ['Ma prise', 'audio/webm;codecs=opus', 'Ma prise.webm'],
    ['Boucle', 'audio/wav', 'Boucle.wav'],
    ['Boucle', 'audio/x-m4a', 'Boucle.m4a'],
  ])('« %s » en %s donne « %s »', (title, mime, expected) => {
    expect(downloadName(title, mime)).toBe(expected);
  });

  it('retire les caractères interdits dans un nom de fichier', () => {
    expect(downloadName('AC/DC: "live" <1979>?', 'audio/mpeg')).toBe('AC DC live 1979.mp3');
  });

  it('donne « piste » quand le titre est vide ou ne contient que des caractères interdits', () => {
    expect(downloadName('  ', 'audio/ogg')).toBe('piste.ogg');
    expect(downloadName('///', 'audio/ogg')).toBe('piste.ogg');
  });

  it("n'ajoute pas d'extension pour un type inconnu", () => {
    expect(downloadName('Piste', 'application/octet-stream')).toBe('Piste');
  });

  it('ne commence pas par un point (fichier caché) et coupe les titres trop longs', () => {
    expect(downloadName('..secret', 'audio/mpeg')).toBe('secret.mp3');
    expect(downloadName('a'.repeat(300), 'audio/mpeg')).toBe('a'.repeat(100) + '.mp3');
  });
});

describe('saveBlobUrl', () => {
  it('clique sur un lien de téléchargement puis le retire de la page', () => {
    const clicked: { href: string; download: string }[] = [];
    const spy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      clicked.push({ href: this.href, download: this.download });
    });
    saveBlobUrl('blob:http://localhost/123', 'Nuit à Fès.mp3');
    expect(clicked).toEqual([{ href: 'blob:http://localhost/123', download: 'Nuit à Fès.mp3' }]);
    expect(document.querySelector('a[download]')).toBeNull();
    spy.mockRestore();
  });
});
