"""Recense les photos du stockage Supabase (lea-photos/<réf>/<n>.jpg) pour les articles du catalogue."""
import json, sys, csv, urllib.request, urllib.parse, concurrent.futures as cf
cat = json.load(open(sys.argv[1])); sortie = sys.argv[2]
BASE = 'https://rozamuriipitypwykvxv.supabase.co/storage/v1/object/public/lea-photos/'
RENDU = 'https://rozamuriipitypwykvxv.supabase.co/storage/v1/render/image/public/lea-photos/'
def existe(chemin):
    req = urllib.request.Request(BASE + chemin, headers={'Range': 'bytes=0-0'})
    try:
        with urllib.request.urlopen(req, timeout=20) as r: return r.status in (200, 206)
    except Exception: return False
def photos(ref):
    res = []
    for n in range(1, 9):
        chemin = urllib.parse.quote(ref, safe='') + f'/{n}.jpg'
        if not existe(chemin): break
        res.append((n, RENDU + chemin + '?width=1000&resize=contain'))
    return ref, res
refs = [a['ref'] for a in cat['articles']]
with cf.ThreadPoolExecutor(32) as ex, open(sortie, 'w', newline='') as f:
    w = csv.writer(f, delimiter=';'); w.writerow(['reference', 'rang', 'url']); n = 0
    for ref, res in ex.map(photos, refs):
        for rang, url in res: w.writerow([ref, rang, url])
        n += bool(res)
print(f'{n} articles avec photo sur {len(refs)}')
