/**
 * Sorties de caisse reçues par e-mail → Supabase (table site_sorties_caisse).
 *
 * Installation (une fois) dans Google Apps Script, avec le compte qui reçoit caisse@jonas-france.com :
 *  1. Coller ce fichier, activer le service avancé « Drive API » (pour lire les .xlsx).
 *  2. Propriétés du script : SUPABASE_URL = https://rozamuriipitypwykvxv.supabase.co
 *                            SUPABASE_CLE  = clé « service_role » (secrète, jamais dans le site)
 *  3. Déclencheur : traiterSortiesCaisse, toutes les heures.
 *
 * Chaque e-mail doit venir de l'adresse enregistrée pour le client (site_comptes.email)
 * et contenir un fichier CSV ou Excel : date, code-barres (ou référence), quantité, montant (facultatif).
 */
var LIBELLE = 'caisse-traite';

function traiterSortiesCaisse() {
  var p = PropertiesService.getScriptProperties();
  var url = p.getProperty('SUPABASE_URL'), cle = p.getProperty('SUPABASE_CLE');
  var libelle = GmailApp.getUserLabelByName(LIBELLE) || GmailApp.createLabel(LIBELLE);
  var fils = GmailApp.search('to:caisse@jonas-france.com has:attachment -label:' + LIBELLE + ' newer_than:14d', 0, 50);
  fils.forEach(function (fil) {
    fil.getMessages().forEach(function (m) {
      var expediteur = (m.getFrom().match(/<([^>]+)>/) || [null, m.getFrom()])[1].trim().toLowerCase();
      var client = clientDe(url, cle, expediteur);
      if (!client) { Logger.log('Expéditeur inconnu : ' + expediteur); return; }
      m.getAttachments().forEach(function (pj) {
        var lignes = lire(pj);
        if (!lignes) return;
        var ventes = convertir(lignes, client, pj.getName());
        for (var i = 0; i < ventes.length; i += 500) envoyer(url, cle, ventes.slice(i, i + 500));
        Logger.log(client + ' : ' + ventes.length + ' lignes (' + pj.getName() + ')');
      });
    });
    fil.addLabel(libelle);
  });
}

function clientDe(url, cle, email) {
  var r = UrlFetchApp.fetch(url + '/rest/v1/site_comptes?select=num_client&email=ilike.' + encodeURIComponent(email),
    { headers: { apikey: cle, Authorization: 'Bearer ' + cle }, muteHttpExceptions: true });
  var j = JSON.parse(r.getContentText() || '[]');
  return j.length ? j[0].num_client : null;
}

function lire(pj) {
  var nom = pj.getName().toLowerCase();
  if (/\.(csv|txt)$/.test(nom)) {
    var t = pj.getDataAsString('UTF-8');
    var sep = (t.split('\n')[0].match(/;/g) || []).length ? ';' : (t.indexOf('\t') >= 0 ? '\t' : ',');
    return Utilities.parseCsv(t, sep);
  }
  if (/\.xlsx?$/.test(nom)) {
    var f = Drive.Files.insert({ title: 'tmp-caisse', mimeType: MimeType.GOOGLE_SHEETS }, pj.copyBlob(), { convert: true });
    var v = SpreadsheetApp.openById(f.id).getSheets()[0].getDataRange().getValues();
    DriveApp.getFileById(f.id).setTrashed(true);
    return v;
  }
  return null;
}

function convertir(lignes, client, fichier) {
  var norm = function (s) { return String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); };
  var tete = lignes[0].map(norm);
  var col = function (mots) { for (var i = 0; i < tete.length; i++) for (var k = 0; k < mots.length; k++) if (tete[i].indexOf(mots[k]) >= 0) return i; return -1; };
  var iCode = col(['ean', 'gencod', 'code barre']), iRef = col(['reference', 'ref', 'article', 'sku']);
  var iQte = col(['quantite', 'qte', 'qty', 'vendu']), iDate = col(['date', 'jour']), iCa = col(['montant', 'ttc', 'total', 'chiffre']);
  var entete = iQte >= 0 && (iCode >= 0 || iRef >= 0);
  var corps = entete ? lignes.slice(1) : lignes;
  return corps.map(function (l) {
    var code = String(entete ? (iCode >= 0 && l[iCode] !== '' ? l[iCode] : l[iRef]) : l[0]).trim();
    var qte = parseFloat(String(entete ? l[iQte] : l[1]).replace(',', '.'));
    var d = entete ? (iDate >= 0 ? l[iDate] : '') : l[2];
    return { num_client: client, jour: jourIso(d), code: code, quantite: qte,
             montant_ttc: entete && iCa >= 0 ? parseFloat(String(l[iCa]).replace(',', '.')) || null : null,
             source: 'email', fichier: fichier };
  }).filter(function (v) { return v.code && v.quantite; });
}

function jourIso(d) {
  if (d instanceof Date) return Utilities.formatDate(d, 'Europe/Paris', 'yyyy-MM-dd');
  var t = String(d || ''), m = /^(\d{4})-(\d{2})-(\d{2})/.exec(t);
  if (m) return m[1] + '-' + m[2] + '-' + m[3];
  m = /^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{2,4})/.exec(t);
  if (m) return (m[3].length === 2 ? '20' + m[3] : m[3]) + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2);
  return Utilities.formatDate(new Date(), 'Europe/Paris', 'yyyy-MM-dd');
}

function envoyer(url, cle, ventes) {
  UrlFetchApp.fetch(url + '/rest/v1/site_sorties_caisse', {
    method: 'post', contentType: 'application/json', payload: JSON.stringify(ventes),
    headers: { apikey: cle, Authorization: 'Bearer ' + cle, Prefer: 'return=minimal' }
  });
}
