"""Vignettes pour l'aperçu claude.ai (qui bloque les images externes).

Télécharge la 1re photo Supabase de chaque article, la réduit (300 px, WebP) et
range les vignettes par rayon dans data/vignettes/<rayon>.json  {ref: "data:image/webp;base64,..."}.
Le vrai site n'en a pas besoin : il affiche directement les photos Supabase.

Usage : python3 -I tools/vignettes_apercu.py data/catalogue-erp.json data/vignettes
"""
import base64, io, json, re, sys, urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from PIL import Image

PREFIXES = {'2502': 'menage', '2501': 'maison', '2503': 'cuisine', '2504': 'beaute', '2505': 'textile',
            '2506': 'epicerie', '2507': 'bagagerie', '2508': 'bazar', '2509': 'loisirs'}

def rayon(f):
    for k, v in PREFIXES.items():
        if f['code'].startswith(k): return v
    return 'textile' if re.search('FEMME|HOMME|ENFANT|TEXTILE', f['nom']) else 'divers'

def vignette(url):
    url = re.sub(r'width=\d+', 'width=300', url)
    for _ in range(3):
        try:
            with urllib.request.urlopen(url, timeout=30) as r: im = Image.open(io.BytesIO(r.read()))
            im = im.convert('RGBA'); fond = Image.new('RGB', im.size, 'white'); fond.paste(im, mask=im.split()[3])
            fond.thumbnail((300, 300)); b = io.BytesIO(); fond.save(b, 'WEBP', quality=62, method=4)
            return 'data:image/webp;base64,' + base64.b64encode(b.getvalue()).decode()
        except Exception: pass
    return None

def main(cat, sortie):
    d = json.load(open(cat, encoding='utf-8'))
    fam = {f['id']: rayon(f) for f in d['familles']}
    arts = [a for a in d['articles'] if a.get('photos')]
    with ThreadPoolExecutor(24) as ex:
        res = list(ex.map(lambda a: vignette(a['photos'][0]), arts))
    packs = {}
    for a, v in zip(arts, res):
        if v: packs.setdefault(fam.get(a['famille'], 'divers'), {})[a['ref']] = v
    Path(sortie).mkdir(parents=True, exist_ok=True)
    for r, p in packs.items():
        Path(sortie, f'{r}.json').write_text(json.dumps(p, separators=(',', ':')))
        print(r, len(p), round(Path(sortie, f'{r}.json').stat().st_size / 1e6, 1), 'Mo')
    print(sum(map(len, packs.values())), 'vignettes sur', len(arts))

if __name__ == '__main__':
    main(*sys.argv[1:3])
