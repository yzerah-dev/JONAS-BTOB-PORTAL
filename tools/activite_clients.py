"""Date de dernière commande de chaque client, d'après l'historique complet de l'ERP (exports XML).

Sert à (ré)initialiser la table Supabase site_activite_clients, utilisée pour archiver
les clients sans commande depuis 36 mois. Les devis sont ignorés.
Le mot de passe web du fichier Client n'est jamais lu.

Usage : python3 -I tools/activite_clients.py Commande_001.xml Client_001.xml activite.csv
"""
import csv, sys
import xml.etree.ElementTree as ET

def main(commandes, clients, sortie):
    der, prem, nb = {}, {}, {}
    for _, el in ET.iterparse(commandes):
        if el.tag != 'Commande':
            continue
        nc, dt, devis = el.findtext('NumClient'), el.findtext('DateCommande'), el.findtext('EstUnDevis')
        el.clear()
        if devis == '1' or not nc or not dt or len(dt) != 8:
            continue
        der[nc] = max(der.get(nc, ''), dt); prem[nc] = min(prem.get(nc, '99999999'), dt); nb[nc] = nb.get(nc, 0) + 1
    cree = {}
    for _, el in ET.iterparse(clients):
        if el.tag == 'Client':
            nc = (el.findtext('NumClient') or '').strip()
            if nc:
                cree[nc] = (el.findtext('SaisiLe') or '').strip()
            el.clear()
    iso = lambda s: f'{s[:4]}-{s[4:6]}-{s[6:]}' if s and len(s) == 8 else ''
    with open(sortie, 'w', newline='', encoding='utf-8') as f:
        w = csv.writer(f)
        w.writerow(['num_client', 'derniere_commande', 'premiere_commande', 'nb_commandes', 'cree_le_erp'])
        for nc in sorted(set(cree) | set(der)):
            w.writerow([nc, iso(der.get(nc)), iso(prem.get(nc)), nb.get(nc, 0), iso(cree.get(nc))])
    print(f'{len(set(cree) | set(der))} clients → {sortie}')

if __name__ == '__main__':
    main(*sys.argv[1:4])
