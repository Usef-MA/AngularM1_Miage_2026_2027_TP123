/*
 * Importe la bibliothèque de musiques libres (scripts/free-music.json) dans
 * l'application, en passant par l'API normale (mêmes validations qu'un
 * utilisateur) : compte « Musique libre », upload, puis piste rendue publique.
 *
 * Usage (API lancée) :
 *   SEED_EMAIL=... SEED_PASSWORD=... node scripts/seed-free-music.mjs <dossier des fichiers>
 *
 * Rejouable : une piste dont le titre existe déjà n'est pas renvoyée.
 * Le mot de passe vient de l'environnement, jamais du code.
 */
import fs from "node:fs/promises";
import path from "node:path";

const API = process.env.API_URL || "http://localhost:3000/api";
const EMAIL = process.env.SEED_EMAIL || "musique-libre@guitar-practice.local";
const PASSWORD = process.env.SEED_PASSWORD;
const NAME = "Musique libre";
const folder = process.argv[2];
const TYPES = { ".mp3": "audio/mpeg", ".ogg": "audio/ogg", ".m4a": "audio/mp4" };

if (!PASSWORD || !folder) {
  console.error("Usage : SEED_PASSWORD=... node scripts/seed-free-music.mjs <dossier>");
  process.exit(1);
}

async function json(response, what) {
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(`${what} : ${response.status} ${body.message ?? ""}`);
  return body;
}

/** Se connecte, ou crée le compte la première fois. */
async function session() {
  const login = await fetch(`${API}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: EMAIL, password: PASSWORD }),
  });
  if (login.ok) return (await login.json()).token;
  const register = await fetch(`${API}/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: NAME, email: EMAIL, password: PASSWORD }),
  });
  console.log(`[seed] Compte « ${NAME} » créé`);
  return (await json(register, "Inscription")).token;
}

async function existingTitles(token) {
  const titles = new Set();
  for (let page = 1; ; page++) {
    const body = await json(await fetch(`${API}/tracks?page=${page}&limit=20`, { headers: { Authorization: `Bearer ${token}` } }), "Liste");
    body.items.forEach((t) => titles.add(t.title));
    if (page >= body.pages) return titles;
  }
}

const library = JSON.parse(await fs.readFile(new URL("./free-music.json", import.meta.url), "utf8"));
const token = await session();
const titles = await existingTitles(token);
let added = 0;

for (const entry of library) {
  const title = `${entry.title} — ${entry.artist}`;
  if (titles.has(title)) {
    console.log(`[seed] Déjà présente : ${title}`);
    continue;
  }
  const bytes = await fs.readFile(path.join(folder, entry.file));
  const form = new FormData();
  form.append("audio", new Blob([bytes], { type: TYPES[path.extname(entry.file)] }), entry.file);
  form.append("title", title);
  const track = await json(
    await fetch(`${API}/tracks`, { method: "POST", headers: { Authorization: `Bearer ${token}` }, body: form }),
    `Upload ${entry.file}`,
  );
  await json(
    await fetch(`${API}/tracks/${track.id}/visibility`, {
      method: "PATCH",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ isPublic: true }),
    }),
    `Visibilité ${title}`,
  );
  added++;
  console.log(`[seed] Publiée : ${title} (${entry.license})`);
}
console.log(`[seed] Terminé : ${added} piste(s) ajoutée(s), ${library.length - added} déjà présente(s).`);
