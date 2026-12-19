#!/usr/bin/env python3
"""
Jonas International — Connecteur ERP (exports XML) → catalogue du site.

Lit les archives XML de l'ERP (dossier ERP_MOBILE du Drive : <Table>_NNN.zip,
chacune contenant un XML complet <HF_DOCUMENT><Table>…</Table>…, encodé ISO-8859-1)
et écrit le catalogue du site au format attendu par js/app.js (CONFIG.sourceCatalogue).

    python3 tools/sync_erp.py --erp /chemin/ERP_MOBILE --sortie data/catalogue-erp.json \
        [--categorie MAA26] [--photos photos.csv]

- --erp : dossier contenant les archives (cherchées dans tous les sous-dossiers) ;
  les .zip peuvent aussi être déjà décompressés en .xml.
- --categorie : catégorie tarifaire à appliquer (grille Grille_tarifaire_suivant_categorie) ;
  sans catégorie, prix = PrixVente de l'article.
- --photos : CSV facultatif « reference;rang;url » (ex. export de la table lea_photos).

Lecture en flux (iterparse) : les exports de plusieurs centaines de Mo passent en mémoire.
Seules les colonnes de la liste blanche sont lues : jamais de prix d'achat, PRMP, marges.
"""
import argparse
import csv
import datetime as dt
import io
import json
import os
import re
import sys
import zipfile
import xml.etree.ElementTree as ET

# Colonnes reprises (liste blanche) — rien d'autre ne sort de l'ERP
SANS_PRIX = False  # --sans-prix

COLONNES = {
    'NomenclatureArticle': [
        'Reference', 'Designation', 'DesignationCourte', 'CODEBARRES', 'IDFamilleProduit',
        'PrixVente', 'PrixTTCConseille', 'NBPIECEParCarton', 'NBPIECEParPalette',
        'NbCartonParCouchePalette', 'NBCoucheParPalette', 'Largeur', 'Hauteur', 'Profondeur',
        'VolumeArticle', 'ArticlePoidsBrut', 'Description', 'EtatCommArticle', 'ArticleArchivé',
        'PubliéWeb', 'WebFlagNouveauté', 'WebFlagPromo', 'WebFlagDestockage', 'WebFlagDernieresPieces',
        'EstUnBestSeller', 'TopTenArticle', 'DateLivraisonEscomptée', 'QT_ATTENDUE',
    ],
    'Stock': ['Reference', 'StockReel', 'StockDispo', 'QT_CDE_FOUR', 'DateDuStock', 'ArticleArchivé'],
    'FamilleProduit': ['IDFamilleProduit', 'CodeFamille', 'IntituléFamille'],
    'Grille_tarifaire_suivant_categorie': ['AbrevCatégorie', 'Reference', 'PVSuivantGrilleHT',
                                           'DateDeDébutDuTarif', 'DateDePeremption'],
    'PVTTCConseignésSelonClients': ['Reference', 'PrixTTCConseille', 'NumClient'],
}


def fragments(dossier, table):
    """Fichiers <table>_NNN.zip (ou .xml) sous le dossier, dans l'ordre."""
    motif = re.compile(r'^' + re.escape(table) + r'_(\d+)\.(zip|xml)$', re.I)
    trouves = []
    for racine, _, fichiers in os.walk(dossier):
        for f in fichiers:
            m = motif.match(f)
            if m:
                trouves.append((int(m.group(1)), m.group(2).lower(), os.path.join(racine, f)))
    # un .xml décompressé remplace le .zip du même numéro
    par_num = {}
    for num, ext, chemin in sorted(trouves):
        if num not in par_num or ext == 'xml':
            par_num[num] = chemin
    return [par_num[n] for n in sorted(par_num)]


def lire_table(dossier, table):
    """Enregistrements d'une table (dict colonne → texte), en flux."""
    garder = set(COLONNES[table])
    chemins = fragments(dossier, table)
    if not chemins:
        raise SystemExit(f'Export introuvable : {table} (dans {dossier})')
    for chemin in chemins:
        if chemin.lower().endswith('.zip'):
            z = zipfile.ZipFile(chemin)
            noms = [n for n in z.namelist() if n.lower().endswith('.xml')]
            sources = [z.open(n) for n in noms]
        else:
            sources = [open(chemin, 'rb')]
        for src in sources:
            rec = None
            for evt, el in ET.iterparse(src, events=('start', 'end')):
                if evt == 'start' and el.tag == table:
                    rec = {}
                elif evt == 'end':
                    if el.tag == table and rec is not None:
                        yield rec
                        rec = None
                        el.clear()
                    elif rec is not None and el.tag in garder:
                        rec[el.tag] = (el.text or '').strip()
            src.close()


def nombre(v):
    if v is None or str(v).strip() == '':
        return None
    try:
        return float(str(v).replace(',', '.').replace(' ', ''))
    except ValueError:
        return None


def entier(v):
    n = nombre(v)
    return None if n is None else int(round(n))


def vrai(v):
    return str(v or '').strip().lower() not in ('', '0', 'faux', 'false')


def date_erp(v):
    """AAAAMMJJ… (00000000… = vide)."""
    s = str(v or '').strip()
    if len(s) >= 8 and s[:8].isdigit() and s[:8] != '00000000':
        try:
            return dt.date(int(s[:4]), int(s[4:6]), int(s[6:8]))
        except ValueError:
            return None
    return None


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--erp', required=True)
    ap.add_argument('--sortie', default='data/catalogue-erp.json')
    ap.add_argument('--categorie', default='')
    ap.add_argument('--photos', default='')
    ap.add_argument('--sans-prix', action='store_true', help='catalogue publié sans aucun prix (le client connecté reçoit ceux de son groupe par Supabase)')
    ap.add_argument('--grilles', default='', help='fichier JSON des prix de toutes les grilles tarifaires (pour le back-office)')
    a = ap.parse_args()
    global SANS_PRIX
    SANS_PRIX = a.sans_prix
    aujourdhui = dt.date.today()

    familles = []
    for f in lire_table(a.erp, 'FamilleProduit'):
        if f.get('IDFamilleProduit') not in (None, '', '0') and f.get('IntituléFamille'):
            familles.append({'id': f['IDFamilleProduit'], 'code': f.get('CodeFamille', ''), 'nom': f['IntituléFamille'].strip()})
    print(f'Familles : {len(familles)}', file=sys.stderr)

    stock, date_stock = {}, None
    for s in lire_table(a.erp, 'Stock'):
        stock[s.get('Reference', '')] = s
        d = date_erp(s.get('DateDuStock'))
        if d and (not date_stock or d > date_stock):
            date_stock = d
    print(f'Stock : {len(stock)} lignes, au {date_stock}', file=sys.stderr)

    # Prix de toutes les grilles tarifaires (tarif en vigueur, le plus récent) : {catégorie: {ref: prix HT}}
    grilles, depuis = {}, {}
    if a.categorie or a.grilles:
        for g in lire_table(a.erp, 'Grille_tarifaire_suivant_categorie'):
            cat = g.get('AbrevCatégorie') or ''
            if not cat:
                continue
            debut, fin = date_erp(g.get('DateDeDébutDuTarif')), date_erp(g.get('DateDePeremption'))
            if (debut and debut > aujourdhui) or (fin and fin < aujourdhui):
                continue
            ref, prix = g.get('Reference', ''), nombre(g.get('PVSuivantGrilleHT'))
            if prix is None:
                continue
            t = debut.toordinal() if debut else 0
            if depuis.get((cat, ref), -1) > t:
                continue
            depuis[(cat, ref)] = t
            grilles.setdefault(cat, {})[ref] = prix
        print(f'Grilles : {len(grilles)} catégories', file=sys.stderr)
    grille = grilles.get(a.categorie, {})
    if a.categorie:
        print(f'Grille {a.categorie} : {len(grille)} prix', file=sys.stderr)

    # PVC conseillé général (lignes sans n° client)
    pvc = {}
    for p in lire_table(a.erp, 'PVTTCConseignésSelonClients'):
        if not p.get('NumClient'):
            v = nombre(p.get('PrixTTCConseille'))
            if v:
                pvc[p.get('Reference', '')] = v

    photos = {}
    if a.photos and os.path.exists(a.photos):
        with open(a.photos, newline='', encoding='utf-8') as f:
            for r in csv.reader(f, delimiter=';'):
                if len(r) >= 3 and r[0] != 'reference':
                    photos.setdefault(r[0], []).append((int(r[1] or 0), r[2]))

    articles, total = [], 0
    for x in lire_table(a.erp, 'NomenclatureArticle'):
        total += 1
        ref = x.get('Reference', '').strip()
        if not ref:
            continue
        s = stock.get(ref, {})
        reel, dispo, four = entier(s.get('StockReel')) or 0, entier(s.get('StockDispo')) or 0, entier(s.get('QT_CDE_FOUR')) or 0
        if vrai(x.get('ArticleArchivé')) or vrai(s.get('ArticleArchivé')):
            continue
        if not (vrai(x.get('PubliéWeb')) or reel > 0 or dispo > 0 or four > 0 or ref.upper().startswith('FOB_')):
            continue
        articles.append({
            'ref': ref,
            'designation': (x.get('Designation') or x.get('DesignationCourte') or '').strip(),
            'ean': x.get('CODEBARRES') or None,
            'famille': x.get('IDFamilleProduit', ''),
            # Références FOB_ : le prix de vente de l'ERP est fictif (888) ; l'offre FOB a ses propres prix
            'prixVente': None if SANS_PRIX or ref.upper().startswith('FOB_') else grille.get(ref, nombre(x.get('PrixVente'))),
            'pvcTTC': pvc.get(ref) or nombre(x.get('PrixTTCConseille')) or None,
            'piecesColis': entier(x.get('NBPIECEParCarton')) or None,
            'piecesPalette': entier(x.get('NBPIECEParPalette')) or None,
            'cartonsParCouche': entier(x.get('NbCartonParCouchePalette')) or None,
            'couches': entier(x.get('NBCoucheParPalette')) or None,
            # Largeur / Hauteur / Profondeur : dimensions du carton en mètres ; VolumeArticle : CBM du carton (m³)
            'dimensions': {'l': nombre(x.get('Largeur')) or None, 'h': nombre(x.get('Hauteur')) or None, 'p': nombre(x.get('Profondeur')) or None},
            'volume': nombre(x.get('VolumeArticle')) or None,
            'poidsBrut': nombre(x.get('ArticlePoidsBrut')) or None,
            'description': (x.get('Description') or '').strip() or None,
            'etatCommercial': x.get('EtatCommArticle', ''),
            # Dispo jamais au-dessus du stock physique (le dispo ERP peut inclure la marchandise en route)
            'stockReel': reel, 'stockDispo': min(dispo, reel),
            'qteAttendue': entier(x.get('QT_ATTENDUE')) or None,
            'dateArrivee': (date_erp(x.get('DateLivraisonEscomptée')) or '') and date_erp(x.get('DateLivraisonEscomptée')).strftime('%d/%m/%Y'),
            'flags': {
                'nouveaute': vrai(x.get('WebFlagNouveauté')), 'promo': vrai(x.get('WebFlagPromo')),
                'destockage': vrai(x.get('WebFlagDestockage')), 'dernieresPieces': vrai(x.get('WebFlagDernieresPieces')),
                'bestSeller': vrai(x.get('EstUnBestSeller')), 'top': vrai(x.get('TopTenArticle')),
            },
            'photos': [u for _, u in sorted(photos.get(ref, []))],
        })
        if articles[-1]['dateArrivee'] == '':
            articles[-1]['dateArrivee'] = None

    catalogue = {
        'source': 'ERP Jonas France (exports XML)',
        'genereLe': dt.datetime.now().strftime('%d/%m/%Y %H:%M'),
        'stockArreteAu': date_stock.strftime('%d/%m/%Y') if date_stock else '',
        'categorie': a.categorie or None,
        'familles': familles,
        'articles': articles,
    }
    os.makedirs(os.path.dirname(os.path.abspath(a.sortie)), exist_ok=True)
    with open(a.sortie, 'w', encoding='utf-8') as f:
        json.dump(catalogue, f, ensure_ascii=False, separators=(',', ':'))
    print(f'{len(articles)} articles retenus sur {total} → {a.sortie}', file=sys.stderr)

    # Prix par grille, pour le contrôle dans le back-office (fichier séparé, jamais publié tel quel aux clients)
    if a.grilles:
        retenus = {x['ref'] for x in articles}
        prix = {}
        for cat, table in grilles.items():
            for ref, v in table.items():
                if ref in retenus and not ref.upper().startswith('FOB_'):
                    prix.setdefault(ref, {})[cat] = v
        sortie = {'genereLe': catalogue['genereLe'], 'categories': sorted(grilles), 'prix': prix}
        with open(a.grilles, 'w', encoding='utf-8') as f:
            json.dump(sortie, f, ensure_ascii=False, separators=(',', ':'))
        print(f'Grilles tarifaires : {len(prix)} articles, {len(grilles)} catégories → {a.grilles}', file=sys.stderr)


if __name__ == '__main__':
    main()
