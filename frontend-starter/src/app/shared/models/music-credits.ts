/*
 * Crédits des musiques libres publiées par le compte « Musique libre »
 * (backend/scripts/free-music.json). Les licences Creative Commons BY et
 * BY-SA demandent de citer l'auteur, la source et la licence de façon visible.
 */
export interface MusicCredit {
  title: string;
  artist: string;
  style: string;
  license: string;
  licenseUrl: string;
  source: string;
}

export const MUSIC_CREDITS: MusicCredit[] = [
  { title: "Aïta « Baidaouiya » (Casablanca, 1929)", artist: "Chikha Aïcha El Hertitia", style: "Aïta", license: "Domaine public", licenseUrl: "https://creativecommons.org/publicdomain/mark/1.0/", source: "https://commons.wikimedia.org/wiki/File:%C3%82aita_Baidaouiya_(1929).ogg" },
  { title: "Matensah", artist: "Estrellas (Rachid Kesraoui)", style: "Chanson marocaine", license: "CC BY-SA 4.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/", source: "https://commons.wikimedia.org/wiki/File:%D9%85%D8%AC%D9%85%D9%88%D8%B9%D8%A9_%D8%A7%D8%B3%D8%AA%D8%B1%D9%8A%D8%A7%D8%B3_-%D9%85%D8%A7%D8%AA%D9%86%D8%B3%D8%A7%D9%87.wav" },
  { title: "Desert City", artist: "Kevin MacLeod", style: "Oriental", license: "CC BY 4.0", licenseUrl: "https://creativecommons.org/licenses/by/4.0/", source: "https://incompetech.com" },
  { title: "Ibn Al-Noor", artist: "Kevin MacLeod", style: "Oriental", license: "CC BY 4.0", licenseUrl: "https://creativecommons.org/licenses/by/4.0/", source: "https://incompetech.com" },
  { title: "Return of the Mummy", artist: "Kevin MacLeod", style: "Oriental (qanun, tar)", license: "CC BY 4.0", licenseUrl: "https://creativecommons.org/licenses/by/4.0/", source: "https://incompetech.com" },
  { title: "Tabuk", artist: "Kevin MacLeod", style: "Oriental", license: "CC BY 4.0", licenseUrl: "https://creativecommons.org/licenses/by/4.0/", source: "https://incompetech.com" },
  { title: "Old Road", artist: "Kevin MacLeod", style: "Oriental (anche double)", license: "CC BY 4.0", licenseUrl: "https://creativecommons.org/licenses/by/4.0/", source: "https://incompetech.com" },
  { title: "Lord of the Land", artist: "Kevin MacLeod", style: "Oriental (luth, flûte)", license: "CC BY 4.0", licenseUrl: "https://creativecommons.org/licenses/by/4.0/", source: "https://incompetech.com" },
  { title: "Kumasi Groove", artist: "Kevin MacLeod", style: "Afro", license: "CC BY 4.0", licenseUrl: "https://creativecommons.org/licenses/by/4.0/", source: "https://incompetech.com" },
  { title: "Tafi Maradi (instru)", artist: "Kevin MacLeod", style: "Afro", license: "CC BY 4.0", licenseUrl: "https://creativecommons.org/licenses/by/4.0/", source: "https://incompetech.com" },
  { title: "Allada", artist: "Kevin MacLeod", style: "Afro", license: "CC BY 4.0", licenseUrl: "https://creativecommons.org/licenses/by/4.0/", source: "https://incompetech.com" },
  { title: "Accralate", artist: "Kevin MacLeod", style: "Afro", license: "CC BY 4.0", licenseUrl: "https://creativecommons.org/licenses/by/4.0/", source: "https://incompetech.com" },
];
