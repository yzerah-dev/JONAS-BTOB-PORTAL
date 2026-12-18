"""Bannières pleine largeur des rayons, composées de photos d'ambiance des produits.

Choisit, parmi les articles en stock les plus importants de chaque rayon, les photos
sans fond blanc (photos « en situation ») et les assemble bord à bord :
images/rayons/<rayon>-ordinateur.jpg (1600×340, 5 photos) et -telephone.jpg (780×360, 2 photos).

Usage : python3 -I tools/bannieres_rayons.py data/catalogue-erp.json images/rayons
"""
import io, json, re, sys, urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from PIL import Image, ImageOps

PREFIXES = {'2502': 'menage', '2501': 'maison', '2503': 'cuisine', '2504': 'beaute', '2505': 'textile',
            '2506': 'epicerie', '2507': 'bagagerie', '2508': 'bazar', '2509': 'loisirs'}

def rayon(f):
    for k, v in PREFIXES.items():
        if f['code'].startswith(k): return v
    return 'textile' if re.search('FEMME|HOMME|ENFANT|TEXTILE', f['nom']) else 'divers'

def charger(url, w):
    try:
        with urllib.request.urlopen(re.sub(r'width=\d+', f'width={w}', url), timeout=30) as r:
            im = Image.open(io.BytesIO(r.read())).convert('RGBA')
        fond = Image.new('RGB', im.size, 'white'); fond.paste(im, mask=im.split()[3]); return fond
    except Exception:
        return None

def blancheur(im):
    """Part de pixels clairs sur tout le cadre de l'image (0 = photo d'ambiance, 1 = détourée)."""
    g = im.convert('L').resize((60, 60)); px = g.load(); bord = []
    for i in range(60):
        for j in (0, 1, 2, 57, 58, 59): bord += [px[i, j], px[j, i]]
    return sum(v > 225 for v in bord) / len(bord)

def main(cat, sortie):
    d = json.load(open(cat, encoding='utf-8'))
    fam = {f['id']: rayon(f) for f in d['familles']}
    par_rayon = {}
    for a in d['articles']:
        nomf = next((f['nom'] for f in d['familles'] if f['id'] == a['famille']), '')
        if a.get('photos') and (a.get('stockDispo') or 0) > 0 and not re.search('SOUS VETEMENT|LEEGING|BAS FEMME', nomf):
            par_rayon.setdefault(fam.get(a['famille'], 'divers'), []).append(a)
    Path(sortie).mkdir(parents=True, exist_ok=True)
    meilleures = {}
    for r, arts in sorted(par_rayon.items(), key=lambda x: x[0] == 'divers'):  # « divers » en dernier
        if r == 'divers':  # rayon fourre-tout : une photo de chaque autre rayon
            grandes = [charger(u, 700) for u in list(meilleures.values())[:5]]
            composer(r, [g for g in grandes if g], sortie); print(r, 'mélange des rayons'); continue
        arts.sort(key=lambda a: -(a.get('stockDispo') or 0))
        urls = [(a['famille'], u) for a in arts[:400] for u in a['photos'][:6]]
        with ThreadPoolExecutor(24) as ex:
            ims = list(ex.map(lambda x: charger(x[1], 220), urls))
        notes = sorted([(blancheur(im), f, u) for (f, u), im in zip(urls, ims) if im], key=lambda x: x[0])
        empreinte = {u: im.convert('L').resize((8, 8)).tobytes() for (f, u), im in zip(urls, ims) if im}
        choix, familles, vues = [], set(), []
        def proche(e): return any(sum(abs(x - y) for x, y in zip(e, v)) < 900 for v in vues)
        for passe, seuil in ((0, .3), (1, .3), (1, .65)):  # 1 photo par famille, puis on complète, puis photos moins « ambiance »
            if passe and len(choix) >= 3 and seuil > .3: break
            for b, f, u in notes:
                if len(choix) == 5 or b > seuil: break
                if u in choix or (passe == 0 and f in familles) or proche(empreinte[u]): continue
                choix.append(u); familles.add(f); vues.append(empreinte[u])
        if len(choix) < 3:
            print(r, ': pas assez de photos d\'ambiance, bannière non créée'); continue
        grandes = [charger(u, 700) for u in choix]
        grandes = [g for g in grandes if g]
        meilleures[r] = choix[0]
        composer(r, grandes, sortie)
        print(r, len(grandes), 'photos, blancheur max', round(max(b for b, f, u in notes if u in choix), 2))

def composer(r, grandes, sortie):
        for nom, (W, H), n in (('ordinateur', (1600, 340), 5), ('telephone', (780, 360), 2)):
            sel = grandes[:n]; out = Image.new('RGB', (W, H)); x = 0
            for k, im in enumerate(sel):
                w = W // len(sel) + (W % len(sel) if k == len(sel) - 1 else 0)
                out.paste(ImageOps.fit(im, (w, H), Image.LANCZOS), (x, 0)); x += w
            out.save(Path(sortie, f'{r}-{nom}.jpg'), quality=80, optimize=True, progressive=True)

if __name__ == '__main__':
    main(*sys.argv[1:3])
