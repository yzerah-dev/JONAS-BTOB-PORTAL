// Copie le site dans mobile/www pour l'appli (sans le dossier data/ : prix et stock viennent de Supabase).
import { cpSync, rmSync, mkdirSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const racine = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const www = join(racine, 'mobile', 'www');
rmSync(www, { recursive: true, force: true }); mkdirSync(www, { recursive: true });
for (const f of ['index.html', 'manifest.webmanifest', 'presentation.json', 'produits.json', 'historique.json', 'css', 'js', 'images', 'videos'])
  if (existsSync(join(racine, f))) cpSync(join(racine, f), join(www, f), { recursive: true });
console.log('Site copié dans mobile/www');
