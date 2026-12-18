"""Toutes les photos en HD pour l'aperçu claude.ai (qui bloque les images externes).

L'aperçu ne peut pas afficher les photos Supabase : on les embarque, réduites en WebP,
dans des paquets JSON chargés à la demande (14 articles par paquet, dans l'ordre des rayons) :
  data/hd/index.json        {ref: n° de paquet}
  data/hd/<n>-1.json        {ref: photo principale, 720 px}
  data/hd/<n>-g.json        {ref: [photos 2, 3… en 600 px]}
Le vrai site n'en a pas besoin : il affiche directement les photos Supabase.

Usage : python3 -I tools/photos_apercu.py data/catalogue-erp.json data/hd
"""
import base64, io, json, re, sys, urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from PIL import Image

PREFIXES = {'2502': 'menage', '2501': 'maison', '2503': 'cuisine', '2504': 'beaute', '2505': 'textile',
            '2506': 'epicerie', '2507': 'bagagerie', '2508': 'bazar', '2509': 'loisirs'}
PAR_PAQUET = 14

def rayon(f):
    for k, v in PREFIXES.items():
        if f['code'].startswith(k): return v
    return 'textile' if re.search('FEMME|HOMME|ENFANT|TEXTILE', f['nom']) else 'divers'

def webp(url, cote):
    for _ in range(3):
        try:
            with urllib.request.urlopen(re.sub(r'width=\d+', f'width={cote}', url), timeout=40) as r:
                im = Image.open(io.BytesIO(r.read())).convert('RGBA')
            fond = Image.new('RGB', im.size, 'white'); fond.paste(im, mask=im.split()[3])
            fond.thumbnail((cote, cote), Image.LANCZOS); b = io.BytesIO()
            fond.save(b, 'WEBP', quality=74, method=4)
            return 'data:image/webp;base64,' + base64.b64encode(b.getvalue()).decode()
        except Exception: pass
    return None

def main(cat, sortie):
    d = json.load(open(cat, encoding='utf-8'))
    fam = {f['id']: rayon(f) for f in d['familles']}
    ordre = list(PREFIXES.values()) + ['divers']
    arts = [a for a in d['articles'] if a.get('photos')]
    arts.sort(key=lambda a: ordre.index(fam.get(a['famille'], 'divers')))  # tri stable : ordre du catalogue dans chaque rayon
    taches = [(a['ref'], i, u) for a in arts for i, u in enumerate(a['photos'])]
    with ThreadPoolExecutor(24) as ex:
        res = list(ex.map(lambda t: webp(t[2], 720 if t[1] == 0 else 600), taches))
    photos = {}
    for (ref, i, u), v in zip(taches, res):
        photos.setdefault(ref, {})[i] = v
    Path(sortie).mkdir(parents=True, exist_ok=True)
    index = {}
    for n in range(0, len(arts), PAR_PAQUET):
        k = n // PAR_PAQUET; p1, pg = {}, {}
        for a in arts[n:n + PAR_PAQUET]:
            ph = photos.get(a['ref'], {}); index[a['ref']] = k
            if ph.get(0): p1[a['ref']] = ph[0]
            autres = [ph.get(i) for i in range(1, len(a['photos']))]
            if any(autres): pg[a['ref']] = autres
        Path(sortie, f'{k}-1.json').write_text(json.dumps(p1, separators=(',', ':')))
        if pg: Path(sortie, f'{k}-g.json').write_text(json.dumps(pg, separators=(',', ':')))
    Path(sortie, 'index.json').write_text(json.dumps(index, separators=(',', ':')))
    ok = sum(v is not None for v in res)
    taille = sum(f.stat().st_size for f in Path(sortie).glob('*.json'))
    print(f'{ok} photos sur {len(taches)}, {len(list(Path(sortie).glob("*.json")))} fichiers, {taille / 1e6:.0f} Mo')

if __name__ == '__main__':
    main(*sys.argv[1:3])
