/* =========================================================
   Jonas International — Traductions de l'interface client
   Langues : français (source), anglais, espagnol, italien, portugais, roumain, croate, arabe, hébreu.
   Le site est écrit en français ; ce module traduit l'affichage à la volée (textes, placeholder,
   aria-label, title) à partir de ce dictionnaire. Les données produits (désignations, descriptions
   de l'ERP) et l'espace administrateur restent en français.
   Ordre des traductions : [en, es, it, pt, ro, hr, ar, he]
   Repères : {n} nombre, {x} texte libre (nom de produit…), {mois} mois, {r} référence, {e} EAN.
   ========================================================= */
(function () {
  'use strict';

  const LANGUES = [
    { code: 'fr', nom: 'Français', drapeau: '🇫🇷' },
    { code: 'en', nom: 'English', drapeau: '🇬🇧' },
    { code: 'es', nom: 'Español', drapeau: '🇪🇸' },
    { code: 'it', nom: 'Italiano', drapeau: '🇮🇹' },
    { code: 'pt', nom: 'Português', drapeau: '🇵🇹' },
    { code: 'ro', nom: 'Română', drapeau: '🇷🇴' },
    { code: 'hr', nom: 'Hrvatski', drapeau: '🇭🇷' },
    { code: 'ar', nom: 'العربية', drapeau: '🇸🇦', rtl: true },
    { code: 'he', nom: 'עברית', drapeau: '🇮🇱', rtl: true }
  ];
  const ORDRE = ['en', 'es', 'it', 'pt', 'ro', 'hr', 'ar', 'he'];

  /* ---------- Dictionnaire ---------- */
  const D = {
    // Modes d'achat : Réassort / Truck Pal / Palette Import / Direct Usine
    'Camion mixte · stock France · J+5': ['Mixed truck · French stock · D+5', 'Camión mixto · stock Francia · D+5', 'Camion misto · stock Francia · G+5', 'Camião misto · stock França · D+5', 'Camion mixt · stoc Franța · Z+5', 'Mješoviti kamion · zaliha Francuska · D+5', 'شاحنة مختلطة · مخزون فرنسا · ي+5', 'משאית משולבת · מלאי צרפת · י+5'],
    'Camion mixte': ['Mixed truck', 'Camión mixto', 'Camion misto', 'Camião misto', 'Camion mixt', 'Mješoviti kamion', 'شاحنة مختلطة', 'משאית משולבת'],
    'Mélangez': ['Mix', 'Mezcle', 'Mescolate', 'Misture', 'Combinați', 'Miješajte', 'اخلط', 'שלבו'],
    'les références': ['your items', 'las referencias', 'le referenze', 'as referências', 'referințele', 'artikle', 'المنتجات', 'את הפריטים'],
    '{n} pal.': ['{n} plt', '{n} pal.', '{n} pal.', '{n} pal.', '{n} pal.', '{n} pal.', '{n} منصة', '{n} משטחים'],
    'Camion mixte en cours': ['Mixed truck in progress', 'Camión mixto en curso', 'Camion misto in corso', 'Camião misto em curso', 'Camion mixt în curs', 'Mješoviti kamion u tijeku', 'شاحنة مختلطة قيد التعبئة', 'משאית משולבת בתהליך'],
    'Camion mixte complet.': ['Mixed truck full.', 'Camión mixto completo.', 'Camion misto completo.', 'Camião misto completo.', 'Camion mixt complet.', 'Mješoviti kamion pun.', 'الشاحنة المختلطة ممتلئة.', 'המשאית המשולבת מלאה.'],
    'Encore {n} palettes pour compléter le camion mixte (références au choix).': ['{n} more pallets to fill the mixed truck (any items).', 'Faltan {n} palés para completar el camión mixto (referencias a elegir).', 'Mancano {n} pallet per completare il camion misto (referenze a scelta).', 'Faltam {n} paletes para completar o camião misto (referências à escolha).', 'Mai sunt {n} paleți pentru a completa camionul mixt (referințe la alegere).', 'Još {n} paleta za popunu mješovitog kamiona (artikli po izboru).', 'يتبقى {n} منصات لإكمال الشاحنة المختلطة (منتجات حسب اختيارك).', 'עוד {n} משטחים למילוי המשאית המשולבת (פריטים לבחירתכם).'],
    'Encore {n} palette pour compléter le camion mixte (références au choix).': ['1 more pallet to fill the mixed truck (any items).', 'Falta 1 palé para completar el camión mixto.', 'Manca 1 pallet per completare il camion misto.', 'Falta 1 palete para completar o camião misto.', 'Mai este 1 palet pentru a completa camionul mixt.', 'Još 1 paleta za popunu mješovitog kamiona.', 'يتبقى منصة واحدة لإكمال الشاحنة المختلطة.', 'עוד משטח אחד למילוי המשאית המשולבת.'],
    'Truck Pal : achat à la palette sur le stock France, en camion mixte : mélangez les références pour remplir un camion de {n} palettes. Produits en rupture palette masqués.': ['Truck Pal: pallet purchases from our French stock in a mixed truck: mix items to fill a {n}-pallet truck. Products out of stock by the pallet are hidden.', 'Truck Pal: compra por palé del stock de Francia en camión mixto: mezcle referencias para llenar un camión de {n} palés. Productos sin palé ocultos.', 'Truck Pal: acquisto a pallet dallo stock Francia in camion misto: mescolate le referenze per riempire un camion da {n} pallet. Prodotti esauriti a pallet nascosti.', 'Truck Pal: compra à palete do stock em França em camião misto: misture referências para encher um camião de {n} paletes. Produtos sem palete ocultos.', 'Truck Pal: cumpărare la palet din stocul din Franța, în camion mixt: combinați referințele pentru un camion de {n} paleți. Produsele fără palet sunt ascunse.', 'Truck Pal: kupnja po paleti sa zalihe u Francuskoj u mješovitom kamionu: miješajte artikle za kamion od {n} paleta. Proizvodi bez palete skriveni.', 'Truck Pal: الشراء بالمنصة من مخزون فرنسا في شاحنة مختلطة: اخلط المنتجات لملء شاحنة من {n} منصة. المنتجات غير المتوفرة بالمنصة مخفية.', 'Truck Pal: רכישה במשטח ממלאי צרפת במשאית משולבת: שלבו פריטים למילוי משאית של {n} משטחים. מוצרים שאזלו במשטח מוסתרים.'],
    'Réassort': ['Restock', 'Reposición', 'Riassortimento', 'Reposição', 'Reaprovizionare', 'Dopuna', 'إعادة التزويد', 'השלמת מלאי'],
    'Colis & palette · J+5': ['Carton & pallet · D+5', 'Caja y palé · D+5', 'Collo e pallet · G+5', 'Caixa e palete · D+5', 'Bax și palet · Z+5', 'Kutija i paleta · D+5', 'كرتون ومنصة · ي+5', 'קרטון ומשטח · י+5'],
    'Palette · stock France · J+5': ['Pallet · French stock · D+5', 'Palé · stock Francia · D+5', 'Pallet · stock Francia · G+5', 'Palete · stock França · D+5', 'Palet · stoc Franța · Z+5', 'Paleta · zaliha Francuska · D+5', 'منصة · مخزون فرنسا · ي+5', 'משטח · מלאי צרפת · י+5'],
    'Palette Import': ['Import Pallet', 'Palé Importación', 'Pallet Import', 'Palete Importação', 'Palet Import', 'Uvozna paleta', 'منصة استيراد', 'משטח יבוא'],
    'Asie · 3 à 6 mois · CIF': ['Asia · 3–6 months · CIF', 'Asia · 3 a 6 meses · CIF', 'Asia · 3-6 mesi · CIF', 'Ásia · 3 a 6 meses · CIF', 'Asia · 3–6 luni · CIF', 'Azija · 3–6 mjeseci · CIF', 'آسيا · 3 إلى 6 أشهر · CIF', 'אסיה · 3–6 חודשים · CIF'],
    'Direct Usine': ['Factory Direct', 'Directo de fábrica', 'Diretto fabbrica', 'Direto da fábrica', 'Direct de la fabrică', 'Izravno iz tvornice', 'مباشرة من المصنع', 'ישירות מהמפעל'],
    'Conteneur · FOB Asie': ['Container · FOB Asia', 'Contenedor · FOB Asia', 'Container · FOB Asia', 'Contentor · FOB Ásia', 'Container · FOB Asia', 'Kontejner · FOB Azija', 'حاوية · FOB آسيا', 'מכולה · FOB אסיה'],
    'IMPORT · ASIE': ['IMPORT · ASIA', 'IMPORTACIÓN · ASIA', 'IMPORT · ASIA', 'IMPORTAÇÃO · ÁSIA', 'IMPORT · ASIA', 'UVOZ · AZIJA', 'استيراد · آسيا', 'יבוא · אסיה'],
    'Import · livraison entre {mois} {n} et {mois} {n}': ['Import · delivery between {mois} {n} and {mois} {n}', 'Importación · entrega entre {mois} {n} y {mois} {n}', 'Import · consegna tra {mois} {n} e {mois} {n}', 'Importação · entrega entre {mois} {n} e {mois} {n}', 'Import · livrare între {mois} {n} și {mois} {n}', 'Uvoz · isporuka između {mois} {n} i {mois} {n}', 'استيراد · التسليم بين {mois} {n} و{mois} {n}', 'יבוא · אספקה בין {mois} {n} ל-{mois} {n}'],
    'Panier Import · {x}': ['Import cart · {x}', 'Cesta importación · {x}', 'Carrello import · {x}', 'Carrinho importação · {x}', 'Coș import · {x}', 'Košarica uvoza · {x}', 'سلة الاستيراد · {x}', 'עגלת יבוא · {x}'],
    'Valider le panier Import · {x}': ['Confirm import cart · {x}', 'Confirmar la cesta importación · {x}', 'Conferma il carrello import · {x}', 'Confirmar o carrinho importação · {x}', 'Confirmă coșul import · {x}', 'Potvrdi košaricu uvoza · {x}', 'تأكيد سلة الاستيراد · {x}', 'אישור עגלת יבוא · {x}'],
    'Palette Import : fabrication en Asie, livraison chez vous sur palettes': ['Import Pallet: made in Asia, delivered to you on pallets', 'Palé Importación: fabricado en Asia, entregado en palés', 'Pallet Import: prodotto in Asia, consegnato su pallet', 'Palete Importação: fabricado na Ásia, entregue em paletes', 'Palet Import: fabricat în Asia, livrat pe paleți', 'Uvozna paleta: proizvedeno u Aziji, isporuka na paletama', 'منصة استيراد: تصنيع في آسيا وتسليم على منصات', 'משטח יבוא: ייצור באסיה, אספקה על משטחים'],
    '{n} palettes Import × {n} pcs × {x}': ['{n} import pallets × {n} pcs × {x}', '{n} palés importación × {n} uds × {x}', '{n} pallet import × {n} pz × {x}', '{n} paletes importação × {n} pçs × {x}', '{n} paleți import × {n} buc × {x}', '{n} uvoznih paleta × {n} kom × {x}', '{n} منصات استيراد × {n} قطعة × {x}', '{n} משטחי יבוא × {n} יח׳ × {x}'],
    'Truck Pal : achat à la palette sur le stock France uniquement. Produits en rupture palette masqués.': ['Truck Pal: pallet purchases from our French stock only. Products out of stock by the pallet are hidden.', 'Truck Pal: compra por palé del stock de Francia únicamente. Productos sin palé ocultos.', 'Truck Pal: acquisto a pallet solo dallo stock Francia. Prodotti esauriti a pallet nascosti.', 'Truck Pal: compra à palete apenas do stock em França. Produtos sem palete ocultos.', 'Truck Pal: cumpărare la palet doar din stocul din Franța. Produsele fără palet sunt ascunse.', 'Truck Pal: kupnja po paleti samo sa zalihe u Francuskoj. Proizvodi bez palete skriveni.', 'Truck Pal: الشراء بالمنصة من مخزون فرنسا فقط. المنتجات غير المتوفرة بالمنصة مخفية.', 'Truck Pal: רכישה במשטח ממלאי צרפת בלבד. מוצרים שאזלו במשטח מוסתרים.'],
    "Palette Import (CIF) : précommande à la palette, fabrication en Asie, livraison en {n} à {n} mois. Minimum 1 conteneur 40' HC par port de départ.": ["Import Pallet (CIF): pallet pre-order, made in Asia, delivery in {n} to {n} months. Minimum 1 × 40' HC container per port.", "Palé Importación (CIF): prepedido por palé, fabricado en Asia, entrega en {n} a {n} meses. Mínimo 1 contenedor 40' HC por puerto.", "Pallet Import (CIF): preordine a pallet, prodotto in Asia, consegna in {n}-{n} mesi. Minimo 1 container 40' HC per porto.", "Palete Importação (CIF): pré-encomenda à palete, fabrico na Ásia, entrega em {n} a {n} meses. Mínimo 1 contentor 40' HC por porto.", "Palet Import (CIF): precomandă la palet, fabricat în Asia, livrare în {n}–{n} luni. Minim 1 container 40' HC per port.", "Uvozna paleta (CIF): prednarudžba po paleti, proizvodnja u Aziji, isporuka za {n} do {n} mjeseci. Najmanje 1 kontejner 40' HC po luci.", "منصة استيراد (CIF): طلب مسبق بالمنصة، تصنيع في آسيا، التسليم خلال {n} إلى {n} أشهر. حد أدنى حاوية 40' HC لكل ميناء.", "משטח יבוא (CIF): הזמנה מוקדמת במשטח, ייצור באסיה, אספקה תוך {n} עד {n} חודשים. מינימום מכולת 40' HC לכל נמל."],
    'Direct Usine (FOB) : prix en dollars US au départ du port, produits hors stock compris. MOQ : 1 conteneur complet par port de départ.': ['Factory Direct (FOB): US dollar prices from the port of departure, including products not in stock. MOQ: 1 full container per port.', 'Directo de fábrica (FOB): precios en dólares desde el puerto de salida, incluidos productos sin stock. MOQ: 1 contenedor completo por puerto.', 'Diretto fabbrica (FOB): prezzi in dollari dal porto di partenza, prodotti non a stock inclusi. MOQ: 1 container completo per porto.', 'Direto da fábrica (FOB): preços em dólares à saída do porto, incluindo produtos sem stock. MOQ: 1 contentor completo por porto.', 'Direct de la fabrică (FOB): prețuri în dolari de la portul de plecare, inclusiv produse fără stoc. MOQ: 1 container complet per port.', 'Izravno iz tvornice (FOB): cijene u dolarima iz luke polaska, uključujući proizvode kojih nema na zalihi. MOQ: 1 puni kontejner po luci.', 'مباشرة من المصنع (FOB): الأسعار بالدولار من ميناء المغادرة، بما فيها المنتجات غير المتوفرة. الحد الأدنى: حاوية كاملة لكل ميناء.', 'ישירות מהמפעל (FOB): מחירים בדולר מנמל היציאה, כולל מוצרים שאינם במלאי. מינימום: מכולה מלאה לכל נמל.'],
    'Offre {x} sur autorisation : contactez votre commercial': ['{x} offer by authorisation: contact your sales rep', 'Oferta {x} con autorización: contacte a su comercial', 'Offerta {x} su autorizzazione: contattate il vostro commerciale', 'Oferta {x} mediante autorização: contacte o seu comercial', 'Ofertă {x} pe bază de autorizare: contactați agentul', 'Ponuda {x} uz odobrenje: obratite se komercijalistu', 'عرض {x} بموافقة مسبقة: تواصل مع مندوبك', 'הצעת {x} באישור בלבד: פנו לנציג'],
    'Mode {x}': ['{x} mode', 'Modo {x}', 'Modalità {x}', 'Modo {x}', 'Mod {x}', 'Način {x}', 'وضع {x}', 'מצב {x}'],
    'Ce produit se commande en Direct Usine (conteneur FOB).': ['This product is ordered Factory Direct (FOB container).', 'Este producto se pide en Directo de fábrica (contenedor FOB).', 'Questo prodotto si ordina in Diretto fabbrica (container FOB).', 'Este produto encomenda-se em Direto da fábrica (contentor FOB).', 'Acest produs se comandă Direct de la fabrică (container FOB).', 'Ovaj se proizvod naručuje izravno iz tvornice (FOB kontejner).', 'يُطلب هذا المنتج مباشرة من المصنع (حاوية FOB).', 'מוצר זה מוזמן ישירות מהמפעל (מכולת FOB).'],
    'Passer en Direct Usine': ['Switch to Factory Direct', 'Pasar a Directo de fábrica', 'Passa a Diretto fabbrica', 'Mudar para Direto da fábrica', 'Treceți la Direct de la fabrică', 'Prijeđi na izravno iz tvornice', 'الانتقال إلى مباشرة من المصنع', 'מעבר לישירות מהמפעל'],
    // CIF Trade Pal
    "{n} conteneur 40' HC plein": ["{n} full 40' HC container", "{n} contenedor 40' HC lleno", "{n} container 40' HC pieno", "{n} contentor 40' HC cheio", "{n} container 40' HC plin", "{n} pun kontejner 40' HC", "{n} حاوية 40' HC ممتلئة", "{n} מכולת 40' HC מלאה"],
    'Palette CIF de {n} pièces': ['CIF pallet of {n} pieces', 'Palé CIF de {n} unidades', 'Pallet CIF da {n} pezzi', 'Palete CIF de {n} peças', 'Palet CIF de {n} bucăți', 'CIF paleta od {n} komada', 'منصة CIF من {n} قطعة', 'משטח CIF של {n} יחידות'],
    'Palette · 3 à 6 mois': ['Pallet · 3 to 6 months', 'Palé · 3 a 6 meses', 'Pallet · da 3 a 6 mesi', 'Palete · 3 a 6 meses', 'Palet · 3–6 luni', 'Paleta · 3 do 6 mjeseci', 'منصة · من 3 إلى 6 أشهر', 'משטח · 3 עד 6 חודשים'],
    'CIF · ASIE': ['CIF · ASIA', 'CIF · ASIA', 'CIF · ASIA', 'CIF · ÁSIA', 'CIF · ASIA', 'CIF · AZIJA', 'CIF · آسيا', 'CIF · אסיה'],
    'CIF · livraison entre {mois} {n} et {mois} {n}': ['CIF · delivery between {mois} {n} and {mois} {n}', 'CIF · entrega entre {mois} {n} y {mois} {n}', 'CIF · consegna tra {mois} {n} e {mois} {n}', 'CIF · entrega entre {mois} {n} e {mois} {n}', 'CIF · livrare între {mois} {n} și {mois} {n}', 'CIF · isporuka između {mois} {n} i {mois} {n}', 'CIF · التسليم بين {mois} {n} و{mois} {n}', 'CIF · אספקה בין {mois} {n} ל-{mois} {n}'],
    'entre {mois} {n} et {mois} {n}': ['between {mois} {n} and {mois} {n}', 'entre {mois} {n} y {mois} {n}', 'tra {mois} {n} e {mois} {n}', 'entre {mois} {n} e {mois} {n}', 'între {mois} {n} și {mois} {n}', 'između {mois} {n} i {mois} {n}', 'بين {mois} {n} و{mois} {n}', 'בין {mois} {n} ל-{mois} {n}'],
    'Départ {x}': ['From {x}', 'Salida {x}', 'Partenza {x}', 'Partida {x}', 'Plecare {x}', 'Polazak {x}', 'المغادرة من {x}', 'יציאה מ-{x}'],
    'Port à confirmer': ['Port to be confirmed', 'Puerto por confirmar', 'Porto da confermare', 'Porto a confirmar', 'Port de confirmat', 'Luka treba potvrditi', 'الميناء قيد التأكيد', 'נמל יאושר'],
    "1 conteneur 40' HC min.": ["Min. 1 × 40' HC container", "Mín. 1 contenedor 40' HC", "Min. 1 container 40' HC", "Mín. 1 contentor 40' HC", "Min. 1 container 40' HC", "Min. 1 kontejner 40' HC", "حد أدنى حاوية 40' HC", "מינ׳ מכולה 40' HC"],
    'Panier CIF · {x}': ['CIF cart · {x}', 'Cesta CIF · {x}', 'Carrello CIF · {x}', 'Carrinho CIF · {x}', 'Coș CIF · {x}', 'Košarica CIF · {x}', 'سلة CIF · {x}', 'עגלת CIF · {x}'],
    'Valider le panier CIF · {x}': ['Confirm CIF cart · {x}', 'Confirmar la cesta CIF · {x}', 'Conferma il carrello CIF · {x}', 'Confirmar o carrinho CIF · {x}', 'Confirmă coșul CIF · {x}', 'Potvrdi košaricu CIF · {x}', 'تأكيد سلة CIF · {x}', 'אישור עגלת CIF · {x}'],
    "Conteneur 40' HC en cours": ["40' HC container in progress", "Contenedor 40' HC en curso", "Container 40' HC in corso", "Contentor 40' HC em curso", "Container 40' HC în curs", "Kontejner 40' HC u tijeku", "حاوية 40' HC قيد التعبئة", "מכולת 40' HC בתהליך"],
    '{n} / {n} palettes': ['{n} / {n} pallets', '{n} / {n} palés', '{n} / {n} pallet', '{n} / {n} paletes', '{n} / {n} paleți', '{n} / {n} paleta', '{n} / {n} منصات', '{n} / {n} משטחים'],
    'Encore {n} palettes pour atteindre le minimum (1 conteneur).': ['{n} more pallets to reach the minimum (1 container).', 'Faltan {n} palés para el mínimo (1 contenedor).', 'Mancano {n} pallet per il minimo (1 container).', 'Faltam {n} paletes para o mínimo (1 contentor).', 'Mai sunt {n} paleți până la minim (1 container).', 'Još {n} paleta do minimuma (1 kontejner).', 'يتبقى {n} منصات للوصول إلى الحد الأدنى (حاوية واحدة).', 'עוד {n} משטחים למינימום (מכולה אחת).'],
    'Conteneur complet.': ['Container full.', 'Contenedor completo.', 'Container completo.', 'Contentor completo.', 'Container complet.', 'Kontejner pun.', 'الحاوية ممتلئة.', 'המכולה מלאה.'],
    "Minimum 1 conteneur 40' HC complet : encore {n} palettes à ajouter ({n} / {n}).": ["Minimum 1 full 40' HC container: {n} more pallets to add ({n} / {n}).", "Mínimo 1 contenedor 40' HC completo: faltan {n} palés ({n} / {n}).", "Minimo 1 container 40' HC completo: mancano {n} pallet ({n} / {n}).", "Mínimo 1 contentor 40' HC completo: faltam {n} paletes ({n} / {n}).", "Minim 1 container 40' HC complet: mai adăugați {n} paleți ({n} / {n}).", "Najmanje 1 puni kontejner 40' HC: dodajte još {n} paleta ({n} / {n}).", "الحد الأدنى حاوية 40' HC كاملة: أضف {n} منصات ({n} / {n}).", "מינימום מכולת 40' HC מלאה: הוסיפו עוד {n} משטחים ({n} / {n})."],
    'Précommande CIF : fabrication en Asie, livraison chez vous sur palettes': ['CIF pre-order: made in Asia, delivered to you on pallets', 'Prepedido CIF: fabricado en Asia, entregado en palés', 'Preordine CIF: prodotto in Asia, consegnato su pallet', 'Pré-encomenda CIF: fabricado na Ásia, entregue em paletes', 'Precomandă CIF: fabricat în Asia, livrat pe paleți', 'Prednarudžba CIF: proizvedeno u Aziji, isporuka na paletama', 'طلب مسبق CIF: تصنيع في آسيا وتسليم على منصات', 'הזמנה מוקדמת CIF: ייצור באסיה, אספקה על משטחים'],
    "(3 à 6 mois). Prix CIF en € HT par pièce, transport jusqu'en France compris.": ['(3 to 6 months). CIF price in € excl. VAT per piece, freight to France included.', '(3 a 6 meses). Precio CIF en € sin IVA por unidad, transporte hasta Francia incluido.', '(da 3 a 6 mesi). Prezzo CIF in € IVA escl. al pezzo, trasporto fino in Francia incluso.', '(3 a 6 meses). Preço CIF em € s/ IVA por peça, transporte até França incluído.', '(3–6 luni). Preț CIF în € fără TVA pe bucată, transport până în Franța inclus.', '(3 do 6 mjeseci). CIF cijena u € bez PDV-a po komadu, prijevoz do Francuske uključen.', '(3 إلى 6 أشهر). سعر CIF باليورو قبل الضريبة للقطعة، الشحن حتى فرنسا مشمول.', '(3 עד 6 חודשים). מחיר CIF ב-€ לפני מע"מ ליחידה, הובלה עד צרפת כלולה.'],
    "Minimum de commande : 1 conteneur 40' HC ({n} palettes), produits d'un même port de départ, mélange de références libre. Hors franco.": ["Minimum order: 1 × 40' HC container ({n} pallets), products from the same port, any mix of items. Not subject to the free-delivery threshold.", "Pedido mínimo: 1 contenedor 40' HC ({n} palés), productos del mismo puerto, mezcla libre. Fuera de franco.", "Ordine minimo: 1 container 40' HC ({n} pallet), prodotti dello stesso porto, mix libero. Fuori franco.", "Encomenda mínima: 1 contentor 40' HC ({n} paletes), produtos do mesmo porto, mistura livre. Fora do franco.", "Comandă minimă: 1 container 40' HC ({n} paleți), produse din același port, mix liber. În afara pragului franco.", "Minimalna narudžba: 1 kontejner 40' HC ({n} paleta), proizvodi iz iste luke, slobodno miješanje. Izvan franka.", "الحد الأدنى للطلب: حاوية 40' HC ({n} منصة) من نفس الميناء، خلط حر. خارج حد التسليم المجاني.", "הזמנת מינימום: מכולת 40' HC ({n} משטחים) מאותו נמל, שילוב חופשי. מחוץ לסף המשלוח החינמי."],
    '{n} palettes CIF × {n} pcs × {x}': ['{n} CIF pallets × {n} pcs × {x}', '{n} palés CIF × {n} uds × {x}', '{n} pallet CIF × {n} pz × {x}', '{n} paletes CIF × {n} pçs × {x}', '{n} paleți CIF × {n} buc × {x}', '{n} CIF paleta × {n} kom × {x}', '{n} منصات CIF × {n} قطعة × {x}', '{n} משטחי CIF × {n} יח׳ × {x}'],
    // Connexion par e-mail, n° client ou identifiant
    '✉️ Lien envoyé à': ['✉️ Link sent to', '✉️ Enlace enviado a', '✉️ Link inviato a', '✉️ Link enviado para', '✉️ Link trimis la', '✉️ Poveznica poslana na', '✉️ تم إرسال الرابط إلى', '✉️ הקישור נשלח אל'],
    ". Ouvrez l'e-mail et cliquez sur le lien pour vous connecter.": ['. Open the e-mail and click the link to sign in.', '. Abra el e-mail y haga clic en el enlace para conectarse.', ". Aprite l'e-mail e cliccate sul link per accedere.", '. Abra o e-mail e clique no link para entrar.', '. Deschideți e-mailul și dați clic pe link pentru a vă conecta.', '. Otvorite e-mail i kliknite poveznicu za prijavu.', '. افتح البريد وانقر على الرابط لتسجيل الدخول.', '. פתחו את הדוא״ל ולחצו על הקישור כדי להתחבר.'],
    'E-mail, n° client ou identifiant': ['E-mail, customer no. or username', 'E-mail, n.º de cliente o usuario', 'E-mail, n. cliente o nome utente', 'E-mail, n.º de cliente ou utilizador', 'E-mail, nr. client sau utilizator', 'E-mail, br. kupca ili korisničko ime', 'البريد الإلكتروني أو رقم العميل أو اسم المستخدم', 'דוא״ל, מס׳ לקוח או שם משתמש'],
    'vous@magasin.fr ou n° client': ['you@store.com or customer no.', 'usted@tienda.es o n.º de cliente', 'voi@negozio.it o n. cliente', 'voce@loja.pt ou n.º de cliente', 'dvs@magazin.ro sau nr. client', 'vi@trgovina.hr ili br. kupca', 'you@store.com أو رقم العميل', 'you@store.com או מס׳ לקוח'],
    "Le lien est envoyé à l'adresse e-mail enregistrée chez Jonas pour votre compte. Pas de mot de passe à retenir.": ['The link is sent to the e-mail address Jonas has on file for your account. No password to remember.', 'El enlace se envía al e-mail registrado en Jonas para su cuenta. Sin contraseña que recordar.', "Il link viene inviato all'indirizzo e-mail registrato da Jonas per il vostro account. Nessuna password da ricordare.", 'O link é enviado para o e-mail registado na Jonas para a sua conta. Sem palavra-passe para lembrar.', 'Linkul este trimis la adresa de e-mail înregistrată la Jonas pentru contul dvs. Fără parolă de reținut.', 'Poveznica se šalje na e-mail adresu koju Jonas ima za vaš račun. Bez lozinke za pamćenje.', 'يُرسل الرابط إلى البريد الإلكتروني المسجل لدى Jonas لحسابك. لا كلمة مرور لتذكرها.', 'הקישור נשלח לכתובת הדוא״ל הרשומה אצל Jonas לחשבונכם. אין סיסמה לזכור.'],
    "N° client ou identifiant inconnu, ou sans e-mail enregistré : contactez votre commercial Jonas": ['Unknown customer no. or username, or no e-mail on file: contact your Jonas sales rep', 'N.º de cliente o usuario desconocido, o sin e-mail registrado: contacte a su comercial Jonas', 'N. cliente o nome utente sconosciuto, o senza e-mail registrata: contattate il vostro commerciale Jonas', 'N.º de cliente ou utilizador desconhecido, ou sem e-mail registado: contacte o seu comercial Jonas', 'Nr. client sau utilizator necunoscut, ori fără e-mail înregistrat: contactați agentul Jonas', 'Nepoznat br. kupca ili korisničko ime, ili nema e-maila: obratite se komercijalistu Jonas', 'رقم العميل أو اسم المستخدم غير معروف أو بلا بريد مسجل: تواصل مع مندوب Jonas', 'מס׳ לקוח או שם משתמש לא מוכר, או ללא דוא״ל רשום: פנו לנציג Jonas'],
    // Quantités en pièces (pcs)
    'Piloter': ['Manage', 'Gestionar', 'Gestisci', 'Gerir', 'Gestionează', 'Upravljaj', 'إدارة', 'ניהול'],
    'pal': ['plt', 'pal', 'pal', 'pal', 'pal', 'pal', 'منصة', 'משטח'],
    'pcs': ['pcs', 'uds', 'pz', 'pçs', 'buc', 'kom', 'قطعة', 'יח׳'],
    '✓ {n} pcs · {x}': ['✓ {n} pcs · {x}', '✓ {n} uds · {x}', '✓ {n} pz · {x}', '✓ {n} pçs · {x}', '✓ {n} buc · {x}', '✓ {n} kom · {x}', '✓ {n} قطعة · {x}', '✓ {n} יח׳ · {x}'],
    '{n} pcs': ['{n} pcs', '{n} uds', '{n} pz', '{n} pçs', '{n} buc', '{n} kom', '{n} قطعة', '{n} יח׳'],
    '+ {n} pcs': ['+ {n} pcs', '+ {n} uds', '+ {n} pz', '+ {n} pçs', '+ {n} buc', '+ {n} kom', '+ {n} قطعة', '+ {n} יח׳'],
    '{n} pcs · {x}': ['{n} pcs · {x}', '{n} uds · {x}', '{n} pz · {x}', '{n} pçs · {x}', '{n} buc · {x}', '{n} kom · {x}', '{n} قطعة · {x}', '{n} יח׳ · {x}'],
    'Ajouter {n} pcs — {x}': ['Add {n} pcs — {x}', 'Añadir {n} uds — {x}', 'Aggiungi {n} pz — {x}', 'Adicionar {n} pçs — {x}', 'Adaugă {n} buc — {x}', 'Dodaj {n} kom — {x}', 'إضافة {n} قطعة — {x}', 'הוספת {n} יח׳ — {x}'],
    'Retirer {n} pcs — {x}': ['Remove {n} pcs — {x}', 'Quitar {n} uds — {x}', 'Togli {n} pz — {x}', 'Retirar {n} pçs — {x}', 'Scoate {n} buc — {x}', 'Ukloni {n} kom — {x}', 'إزالة {n} قطعة — {x}', 'הסרת {n} יח׳ — {x}'],
    '{n} pcs × {x}': ['{n} pcs × {x}', '{n} uds × {x}', '{n} pz × {x}', '{n} pçs × {x}', '{n} buc × {x}', '{n} kom × {x}', '{n} قطعة × {x}', '{n} יח׳ × {x}'],
    '{n} pcs par commande': ['{n} pcs per order', '{n} uds por pedido', '{n} pz per ordine', '{n} pçs por encomenda', '{n} buc pe comandă', '{n} kom po narudžbi', '{n} قطعة لكل طلب', '{n} יח׳ להזמנה'],
    'Min. {n} pcs · par {n}': ['Min. {n} pcs · by {n}', 'Mín. {n} uds · de {n} en {n}', 'Min. {n} pz · a multipli di {n}', 'Mín. {n} un. · de {n} em {n}', 'Min. {n} buc · câte {n}', 'Min. {n} kom · po {n}', 'الحد الأدنى {n} قطعة · بمضاعفات {n}', 'מינ׳ {n} יח׳ · בכפולות {n}'],
    'Colis de {n} pcs, vendu par {n} colis (minimum {n} colis)': ['Carton of {n} pcs, sold by {n} cartons (minimum {n} cartons)', 'Caja de {n} uds, se vende por {n} cajas (mínimo {n} cajas)', 'Collo da {n} pz, venduto a {n} colli (minimo {n} colli)', 'Caixa de {n} un., vendida por {n} caixas (mínimo {n} caixas)', 'Bax de {n} buc, vândut câte {n} baxuri (minim {n} baxuri)', 'Kutija od {n} kom, prodaje se po {n} kutija (najmanje {n} kutija)', 'كرتون من {n} قطع، يباع بـ {n} كراتين (الحد الأدنى {n} كراتين)', 'קרטון של {n} יח׳, נמכר ב-{n} קרטונים (מינימום {n} קרטונים)'],
    'Vos horaires de réception': ['Your receiving hours', 'Su horario de recepción', 'I vostri orari di ricevimento', 'O seu horário de receção', 'Programul dvs. de recepție', 'Vaše vrijeme prijema', 'ساعات الاستلام لديك', 'שעות הקבלה שלכם'],
    'Indiquez la plage pendant laquelle vous pouvez être livré. Le transporteur passe dans cette plage : nous ne pouvons pas garantir une heure précise.': ['Enter the time range in which you can receive the delivery. The carrier comes within this range: we cannot guarantee an exact time.', 'Indique la franja en la que puede recibir la entrega. El transportista pasa dentro de esa franja: no podemos garantizar una hora exacta.', 'Indica la fascia in cui potete ricevere la consegna. Il corriere passa in questa fascia: non possiamo garantire un orario preciso.', 'Indique o intervalo em que pode receber a entrega. O transportador passa nesse intervalo: não podemos garantir uma hora exata.', 'Indicați intervalul în care puteți primi livrarea. Transportatorul vine în acest interval: nu putem garanta o oră exactă.', 'Navedite razdoblje u kojem možete primiti isporuku. Prijevoznik dolazi u tom razdoblju: ne možemo jamčiti točno vrijeme.', 'حدد الفترة التي يمكنك فيها استلام الطلب. يمر الناقل خلال هذه الفترة: لا يمكننا ضمان ساعة محددة.', 'ציינו את טווח השעות שבו תוכלו לקבל את המשלוח. המוביל מגיע בטווח זה: איננו יכולים להבטיח שעה מדויקת.'],
    // Créneau de livraison et hayon
    'Validez votre livraison': ['Confirm your delivery', 'Confirme su entrega', 'Conferma la consegna', 'Confirme a sua entrega', 'Confirmați livrarea', 'Potvrdite isporuku', 'أكّد التسليم', 'אשרו את האספקה'],
    '✓ Livraison validée': ['✓ Delivery confirmed', '✓ Entrega confirmada', '✓ Consegna confermata', '✓ Entrega confirmada', '✓ Livrare confirmată', '✓ Isporuka potvrđena', '✓ تم تأكيد التسليم', '✓ האספקה אושרה'],
    'Tous les champs sont obligatoires.': ['All fields are required.', 'Todos los campos son obligatorios.', 'Tutti i campi sono obbligatori.', 'Todos os campos são obrigatórios.', 'Toate câmpurile sunt obligatorii.', 'Sva polja su obavezna.', 'جميع الحقول إلزامية.', 'כל השדות הם חובה.'],
    'Date de livraison': ['Delivery date', 'Fecha de entrega', 'Data di consegna', 'Data de entrega', 'Data livrării', 'Datum isporuke', 'تاريخ التسليم', 'תאריך אספקה'],
    'Heures de livraison': ['Delivery hours', 'Horario de entrega', 'Orari di consegna', 'Horário de entrega', 'Ore de livrare', 'Vrijeme isporuke', 'ساعات التسليم', 'שעות אספקה'],
    'Heure minimale': ['Earliest time', 'Hora mínima', 'Ora minima', 'Hora mínima', 'Ora minimă', 'Najranije', 'أبكر ساعة', 'שעה מוקדמת'],
    'Heure maximale': ['Latest time', 'Hora máxima', 'Ora massima', 'Hora máxima', 'Ora maximă', 'Najkasnije', 'آخر ساعة', 'שעה מאוחרת'],
    'Heure minimale de livraison': ['Earliest delivery time', 'Hora mínima de entrega', 'Ora minima di consegna', 'Hora mínima de entrega', 'Ora minimă de livrare', 'Najranije vrijeme isporuke', 'أبكر ساعة للتسليم', 'שעת אספקה מוקדמת'],
    'Heure maximale de livraison': ['Latest delivery time', 'Hora máxima de entrega', 'Ora massima di consegna', 'Hora máxima de entrega', 'Ora maximă de livrare', 'Najkasnije vrijeme isporuke', 'آخر ساعة للتسليم', 'שעת אספקה מאוחרת'],
    "L'heure maximale doit être après l'heure minimale.": ['The latest time must be after the earliest time.', 'La hora máxima debe ser posterior a la mínima.', "L'ora massima deve essere successiva all'ora minima.", 'A hora máxima deve ser posterior à mínima.', 'Ora maximă trebuie să fie după ora minimă.', 'Najkasnije vrijeme mora biti nakon najranijeg.', 'يجب أن تكون آخر ساعة بعد أبكر ساعة.', 'השעה המאוחרת חייבת להיות אחרי המוקדמת.'],
    'Hayon nécessaire ?': ['Tail lift needed?', '¿Necesita trampilla elevadora?', 'Serve la sponda idraulica?', 'Precisa de plataforma elevatória?', 'Este necesar lift hidraulic?', 'Treba li hidraulična rampa?', 'هل تحتاج إلى رافعة خلفية؟', 'נדרשת רמפה הידראולית?'],
    'Hayon nécessaire': ['Tail lift needed', 'Trampilla elevadora necesaria', 'Sponda idraulica necessaria', 'Plataforma elevatória necessária', 'Lift hidraulic necesar', 'Potrebna hidraulična rampa', 'رافعة خلفية مطلوبة', 'נדרשת רמפה הידראולית'],
    'Oui, avec hayon': ['Yes, with tail lift', 'Sí, con trampilla', 'Sì, con sponda', 'Sim, com plataforma', 'Da, cu lift', 'Da, s rampom', 'نعم، مع رافعة', 'כן, עם רמפה'],
    'Non, pas besoin': ['No, not needed', 'No, no hace falta', 'No, non serve', 'Não, não é preciso', 'Nu, nu e nevoie', 'Ne, nije potrebno', 'لا، غير ضروري', 'לא, אין צורך'],
    "Hayon : camion équipé d'un plateau élévateur, si vous n'avez pas de quai de déchargement.": ['Tail lift: truck fitted with a lifting platform, if you have no loading dock.', 'Trampilla: camión con plataforma elevadora, si no dispone de muelle de descarga.', 'Sponda: camion con pedana elevatrice, se non avete una banchina di scarico.', 'Plataforma: camião com plataforma elevatória, se não tiver cais de descarga.', 'Lift: camion cu platformă de ridicare, dacă nu aveți rampă de descărcare.', 'Rampa: kamion s podiznom platformom, ako nemate utovarnu rampu.', 'الرافعة: شاحنة مجهزة بمنصة رفع إذا لم يكن لديك رصيف تفريغ.', 'רמפה: משאית עם משטח הרמה, אם אין לכם רציף פריקה.'],
    "Indiquez l'heure minimale et l'heure maximale de livraison.": ['Enter the earliest and latest delivery times.', 'Indique la hora mínima y máxima de entrega.', "Indica l'ora minima e massima di consegna.", 'Indique a hora mínima e máxima de entrega.', 'Indicați ora minimă și maximă de livrare.', 'Unesite najranije i najkasnije vrijeme isporuke.', 'حدد أبكر وآخر ساعة للتسليم.', 'ציינו שעת אספקה מוקדמת ומאוחרת.'],
    "Indiquez l'heure minimale et l'heure maximale de livraison": ['Enter the earliest and latest delivery times', 'Indique la hora mínima y máxima de entrega', "Indica l'ora minima e massima di consegna", 'Indique a hora mínima e máxima de entrega', 'Indicați ora minimă și maximă de livrare', 'Unesite najranije i najkasnije vrijeme isporuke', 'حدد أبكر وآخر ساعة للتسليم', 'ציינו שעת אספקה מוקדמת ומאוחרת'],
    'Indiquez si un hayon est nécessaire (oui ou non).': ['Say whether a tail lift is needed (yes or no).', 'Indique si necesita trampilla (sí o no).', 'Indica se serve la sponda (sì o no).', 'Indique se precisa de plataforma (sim ou não).', 'Indicați dacă este necesar lift (da sau nu).', 'Navedite treba li rampa (da ili ne).', 'حدد ما إذا كانت الرافعة مطلوبة (نعم أو لا).', 'ציינו אם נדרשת רמפה (כן או לא).'],
    'Indiquez si un hayon est nécessaire': ['Say whether a tail lift is needed', 'Indique si necesita trampilla', 'Indica se serve la sponda', 'Indique se precisa de plataforma', 'Indicați dacă este necesar lift', 'Navedite treba li rampa', 'حدد ما إذا كانت الرافعة مطلوبة', 'ציינו אם נדרשת רמפה'],
    // Multi-panier (stock / arrivage), date de livraison à valider
    'Panier stock': ['Stock cart', 'Cesta stock', 'Carrello stock', 'Carrinho stock', 'Coș stoc', 'Košarica zaliha', 'سلة المخزون', 'עגלת מלאי'],
    'Panier arrivage · {n} {mois} {n}': ['Arrival cart · {n} {mois} {n}', 'Cesta llegada · {n} {mois} {n}', 'Carrello arrivo · {n} {mois} {n}', 'Carrinho chegada · {n} {mois} {n}', 'Coș sosire · {n} {mois} {n}', 'Košarica dolaska · {n} {mois} {n}', 'سلة الوصول · {n} {mois} {n}', 'עגלת משלוח נכנס · {n} {mois} {n}'],
    'Panier arrivage · imminent': ['Arrival cart · arriving shortly', 'Cesta llegada · inminente', 'Carrello arrivo · imminente', 'Carrinho chegada · iminente', 'Coș sosire · iminent', 'Košarica dolaska · uskoro', 'سلة الوصول · قريباً', 'עגלת משלוח נכנס · בקרוב'],
    'Panier arrivage · date à confirmer': ['Arrival cart · date to be confirmed', 'Cesta llegada · fecha por confirmar', 'Carrello arrivo · data da confermare', 'Carrinho chegada · data a confirmar', 'Coș sosire · dată de confirmat', 'Košarica dolaska · datum treba potvrditi', 'سلة الوصول · التاريخ قيد التأكيد', 'עגלת משלוח נכנס · תאריך יאושר'],
    'Valider le panier stock': ['Confirm stock cart', 'Confirmar la cesta stock', 'Conferma il carrello stock', 'Confirmar o carrinho stock', 'Confirmă coșul stoc', 'Potvrdi košaricu zaliha', 'تأكيد سلة المخزون', 'אישור עגלת המלאי'],
    'Valider le panier arrivage · {n} {mois} {n}': ['Confirm arrival cart · {n} {mois} {n}', 'Confirmar la cesta llegada · {n} {mois} {n}', 'Conferma il carrello arrivo · {n} {mois} {n}', 'Confirmar o carrinho chegada · {n} {mois} {n}', 'Confirmă coșul sosire · {n} {mois} {n}', 'Potvrdi košaricu dolaska · {n} {mois} {n}', 'تأكيد سلة الوصول · {n} {mois} {n}', 'אישור עגלת משלוח נכנס · {n} {mois} {n}'],
    'Valider le panier arrivage · imminent': ['Confirm arrival cart · arriving shortly', 'Confirmar la cesta llegada · inminente', 'Conferma il carrello arrivo · imminente', 'Confirmar o carrinho chegada · iminente', 'Confirmă coșul sosire · iminent', 'Potvrdi košaricu dolaska · uskoro', 'تأكيد سلة الوصول · قريباً', 'אישור עגלת משלוח נכנס · בקרוב'],
    'Valider le panier arrivage · date à confirmer': ['Confirm arrival cart · date to be confirmed', 'Confirmar la cesta llegada · fecha por confirmar', 'Conferma il carrello arrivo · data da confermare', 'Confirmar o carrinho chegada · data a confirmar', 'Confirmă coșul sosire · dată de confirmat', 'Potvrdi košaricu dolaska · datum treba potvrditi', 'تأكيد سلة الوصول · التاريخ قيد التأكيد', 'אישור עגלת משלוח נכנס · תאריך יאושר'],
    'Valider le {n} {mois} {n}': ['Confirm {n} {mois} {n}', 'Confirmar el {n} {mois} {n}', 'Conferma il {n} {mois} {n}', 'Confirmar {n} {mois} {n}', 'Confirmă {n} {mois} {n}', 'Potvrdi {n} {mois} {n}', 'تأكيد {n} {mois} {n}', 'אישור {n} {mois} {n}'],
    'Validez votre date de livraison': ['Confirm your delivery date', 'Confirme su fecha de entrega', 'Conferma la data di consegna', 'Confirme a sua data de entrega', 'Confirmați data de livrare', 'Potvrdite datum isporuke', 'أكّد تاريخ التسليم', 'אשרו את תאריך האספקה'],
    'Livraison validée': ['Delivery confirmed', 'Entrega confirmada', 'Consegna confermata', 'Entrega confirmada', 'Livrare confirmată', 'Isporuka potvrđena', 'تم تأكيد التسليم', 'האספקה אושרה'],
    'Au plus tôt le {n} {mois} {n} (J+{n} jours ouvrés), du lundi au vendredi hors jours fériés.': ['Earliest {n} {mois} {n} (D+{n} working days), Monday to Friday except public holidays.', 'Como pronto el {n} {mois} {n} (D+{n} días hábiles), de lunes a viernes salvo festivos.', 'Al più presto il {n} {mois} {n} (G+{n} giorni lavorativi), dal lunedì al venerdì esclusi i festivi.', 'No mínimo a {n} {mois} {n} (D+{n} dias úteis), de segunda a sexta exceto feriados.', 'Cel mai devreme pe {n} {mois} {n} (Z+{n} zile lucrătoare), de luni până vineri, fără sărbători.', 'Najranije {n} {mois} {n} (D+{n} radnih dana), od ponedjeljka do petka osim praznika.', 'في أقرب تقدير {n} {mois} {n} (ي+{n} أيام عمل)، من الاثنين إلى الجمعة باستثناء العطل.', 'לכל המוקדם ב-{n} {mois} {n} (י+{n} ימי עסקים), שני עד שישי למעט חגים.'],
    "Après l'arrivée, au plus tôt le {n} {mois} {n} (J+{n} jours ouvrés), du lundi au vendredi hors jours fériés.": ['After arrival, earliest {n} {mois} {n} (D+{n} working days), Monday to Friday except public holidays.', 'Tras la llegada, como pronto el {n} {mois} {n} (D+{n} días hábiles), de lunes a viernes salvo festivos.', "Dopo l'arrivo, al più presto il {n} {mois} {n} (G+{n} giorni lavorativi), dal lunedì al venerdì esclusi i festivi.", 'Após a chegada, no mínimo a {n} {mois} {n} (D+{n} dias úteis), de segunda a sexta exceto feriados.', 'După sosire, cel mai devreme pe {n} {mois} {n} (Z+{n} zile lucrătoare), de luni până vineri, fără sărbători.', 'Nakon dolaska, najranije {n} {mois} {n} (D+{n} radnih dana), od ponedjeljka do petka osim praznika.', 'بعد الوصول، في أقرب تقدير {n} {mois} {n} (ي+{n} أيام عمل)، من الاثنين إلى الجمعة باستثناء العطل.', 'לאחר ההגעה, לכל המוקדם ב-{n} {mois} {n} (י+{n} ימי עסקים), שני עד שישי למעט חגים.'],
    "Date d'arrivée à confirmer : votre commercial vous confirmera la date de livraison.": ['Arrival date to be confirmed: your sales rep will confirm the delivery date.', 'Fecha de llegada por confirmar: su comercial le confirmará la fecha de entrega.', "Data d'arrivo da confermare: il tuo commerciale ti confermerà la data di consegna.", 'Data de chegada a confirmar: o seu comercial confirmará a data de entrega.', 'Data sosirii de confirmat: agentul dvs. vă va confirma data livrării.', 'Datum dolaska treba potvrditi: vaš komercijalist potvrdit će datum isporuke.', 'تاريخ الوصول قيد التأكيد: سيؤكد لك مندوبك تاريخ التسليم.', 'תאריך ההגעה יאושר: נציג המכירות יאשר את תאריך האספקה.'],
    'Choisissez et validez votre date de livraison pour valider ce panier.': ['Choose and confirm your delivery date to place this cart.', 'Elija y confirme su fecha de entrega para validar esta cesta.', 'Scegli e conferma la data di consegna per convalidare questo carrello.', 'Escolha e confirme a data de entrega para validar este carrinho.', 'Alegeți și confirmați data de livrare pentru a valida acest coș.', 'Odaberite i potvrdite datum isporuke kako biste potvrdili ovu košaricu.', 'اختر تاريخ التسليم وأكّده لتأكيد هذه السلة.', 'בחרו ואשרו תאריך אספקה כדי לאשר עגלה זו.'],
    'Précommande : ces produits arrivent prochainement et sont livrés à part, après leur arrivée.': ['Pre-order: these products are arriving soon and are delivered separately, after their arrival.', 'Prepedido: estos productos llegan pronto y se entregan aparte, tras su llegada.', 'Preordine: questi prodotti arrivano a breve e sono consegnati a parte, dopo il loro arrivo.', 'Pré-encomenda: estes produtos chegam em breve e são entregues à parte, após a chegada.', 'Precomandă: aceste produse sosesc în curând și se livrează separat, după sosire.', 'Prednarudžba: ovi proizvodi uskoro stižu i isporučuju se zasebno, nakon dolaska.', 'طلب مسبق: تصل هذه المنتجات قريباً وتُسلَّم بشكل منفصل بعد وصولها.', 'הזמנה מוקדמת: מוצרים אלה מגיעים בקרוב ומסופקים בנפרד, לאחר הגעתם.'],
    'Chaque panier est une livraison séparée : il se valide à part et doit atteindre le franco de {x} HT.': ['Each cart is a separate delivery: it is confirmed on its own and must reach the {x} excl. VAT free-delivery threshold.', 'Cada cesta es una entrega aparte: se valida por separado y debe alcanzar el franco de {x} sin IVA.', 'Ogni carrello è una consegna separata: si conferma a parte e deve raggiungere il franco di {x} IVA escl.', 'Cada carrinho é uma entrega separada: valida-se à parte e deve atingir o franco de {x} s/ IVA.', 'Fiecare coș este o livrare separată: se validează separat și trebuie să atingă pragul franco de {x} fără TVA.', 'Svaka košarica je zasebna isporuka: potvrđuje se zasebno i mora doseći franko od {x} bez PDV-a.', 'كل سلة تسليم منفصل: تُؤكَّد على حدة ويجب أن تبلغ حد {x} قبل الضريبة.', 'כל עגלה היא אספקה נפרדת: מאושרת בנפרד וחייבת להגיע לסף {x} לפני מע"מ.'],
    'Précommande : livraison à partir du {n} {mois} {n}, dans un panier arrivage séparé.': ['Pre-order: delivery from {n} {mois} {n}, in a separate arrival cart.', 'Prepedido: entrega a partir del {n} {mois} {n}, en una cesta de llegada aparte.', 'Preordine: consegna dal {n} {mois} {n}, in un carrello arrivo separato.', 'Pré-encomenda: entrega a partir de {n} {mois} {n}, num carrinho de chegada separado.', 'Precomandă: livrare din {n} {mois} {n}, într-un coș de sosire separat.', 'Prednarudžba: isporuka od {n} {mois} {n}, u zasebnoj košarici dolaska.', 'طلب مسبق: التسليم ابتداءً من {n} {mois} {n} في سلة وصول منفصلة.', 'הזמנה מוקדמת: אספקה החל מ-{n} {mois} {n}, בעגלת משלוח נכנס נפרדת.'],
    'Précommande : livrée après son arrivée, dans un panier arrivage séparé.': ['Pre-order: delivered after arrival, in a separate arrival cart.', 'Prepedido: se entrega tras su llegada, en una cesta de llegada aparte.', "Preordine: consegnato dopo l'arrivo, in un carrello arrivo separato.", 'Pré-encomenda: entregue após a chegada, num carrinho de chegada separado.', 'Precomandă: livrată după sosire, într-un coș de sosire separat.', 'Prednarudžba: isporučuje se nakon dolaska, u zasebnoj košarici dolaska.', 'طلب مسبق: يُسلَّم بعد وصوله في سلة وصول منفصلة.', 'הזמנה מוקדמת: תסופק לאחר ההגעה, בעגלת משלוח נכנס נפרדת.'],
    'Pas de livraison ce jour-là (week-end ou férié) : livraison le {n} {mois} {n}': ['No delivery that day (weekend or public holiday): delivery on {n} {mois} {n}', 'Sin entregas ese día (fin de semana o festivo): entrega el {n} {mois} {n}', 'Nessuna consegna quel giorno (weekend o festivo): consegna il {n} {mois} {n}', 'Sem entregas nesse dia (fim de semana ou feriado): entrega a {n} {mois} {n}', 'Fără livrări în acea zi (weekend sau sărbătoare): livrare pe {n} {mois} {n}', 'Nema isporuke tog dana (vikend ili praznik): isporuka {n} {mois} {n}', 'لا تسليم في ذلك اليوم (عطلة): التسليم في {n} {mois} {n}', 'אין אספקה ביום זה (סוף שבוע או חג): אספקה ב-{n} {mois} {n}'],
    "Validez d'abord votre date de livraison": ['Please confirm your delivery date first', 'Confirme primero su fecha de entrega', 'Conferma prima la data di consegna', 'Confirme primeiro a data de entrega', 'Confirmați mai întâi data de livrare', 'Najprije potvrdite datum isporuke', 'أكّد تاريخ التسليم أولاً', 'אשרו קודם את תאריך האספקה'],
    'Franco non atteint : il manque {x} HT': ['Free delivery not reached: {x} excl. VAT missing', 'Franco no alcanzado: faltan {x} sin IVA', 'Franco non raggiunto: mancano {x} IVA escl.', 'Franco não atingido: faltam {x} s/ IVA', 'Franco neatins: lipsesc {x} fără TVA', 'Franko nije dosegnut: nedostaje {x} bez PDV-a', 'لم يتم بلوغ التسليم المجاني: ينقص {x} قبل الضريبة', 'לא הגעתם למשלוח חינם: חסרים {x} לפני מע"מ'],
    '{x} transmis à votre commercial · livraison le {n} {mois} {n} · {p}': ['{x} sent to your sales rep · delivery on {n} {mois} {n} · {p}', '{x} enviada a su comercial · entrega el {n} {mois} {n} · {p}', '{x} inviato al tuo commerciale · consegna il {n} {mois} {n} · {p}', '{x} enviado ao seu comercial · entrega a {n} {mois} {n} · {p}', '{x} trimis agentului dvs. · livrare pe {n} {mois} {n} · {p}', '{x} poslana vašem komercijalistu · isporuka {n} {mois} {n} · {p}', 'تم إرسال {x} إلى مندوبك · التسليم في {n} {mois} {n} · {p}', '{x} נשלחה לנציג · אספקה ב-{n} {mois} {n} · {p}'],
    '{x} transmis à votre commercial · {p}': ['{x} sent to your sales rep · {p}', '{x} enviada a su comercial · {p}', '{x} inviato al tuo commerciale · {p}', '{x} enviado ao seu comercial · {p}', '{x} trimis agentului dvs. · {p}', '{x} poslana vašem komercijalistu · {p}', 'تم إرسال {x} إلى مندوبك · {p}', '{x} נשלחה לנציג · {p}'],
    '{x} transmis à votre commercial': ['{x} sent to your sales rep', '{x} enviada a su comercial', '{x} inviato al tuo commerciale', '{x} enviado ao seu comercial', '{x} trimis agentului dvs.', '{x} poslana vašem komercijalistu', 'تم إرسال {x} إلى مندوبك', '{x} נשלחה לנציג'],
    // Précommande, dates de livraison et franco par livraison
    'PRÉCOMMANDE': ['PRE-ORDER', 'PREPEDIDO', 'PREORDINE', 'PRÉ-ENCOMENDA', 'PRECOMANDĂ', 'PREDNARUDŽBA', 'طلب مسبق', 'הזמנה מוקדמת'],
    'Plus que {x} HT pour le franco': ['{x} excl. VAT left for free delivery', 'Faltan {x} sin IVA para el franco', 'Mancano {x} IVA escl. per il franco', 'Faltam {x} s/ IVA para o franco', 'Mai sunt {x} fără TVA până la franco', 'Još {x} bez PDV-a do franko isporuke', 'يتبقى {x} قبل الضريبة للتسليم المجاني', 'חסרים {x} לפני מע"מ למשלוח חינם'],
    '✓ Franco atteint': ['✓ Free delivery reached', '✓ Franco alcanzado', '✓ Franco raggiunto', '✓ Franco atingido', '✓ Franco atins', '✓ Franko isporuka dosegnuta', '✓ تم بلوغ التسليم المجاني', '✓ הגעתם למשלוח חינם'],
    'Commande minimum : {x} HT par livraison (franco). Il manque {x} HT.': ['Minimum order: {x} excl. VAT per delivery (free delivery). {x} excl. VAT missing.', 'Pedido mínimo: {x} sin IVA por entrega (franco). Faltan {x} sin IVA.', 'Ordine minimo: {x} IVA escl. per consegna (franco). Mancano {x} IVA escl.', 'Encomenda mínima: {x} s/ IVA por entrega (franco). Faltam {x} s/ IVA.', 'Comandă minimă: {x} fără TVA pe livrare (franco). Lipsesc {x} fără TVA.', 'Minimalna narudžba: {x} bez PDV-a po isporuci (franko). Nedostaje {x} bez PDV-a.', 'الحد الأدنى للطلب: {x} قبل الضريبة لكل تسليم. ينقص {x} قبل الضريبة.', 'הזמנת מינימום: {x} לפני מע"מ לכל אספקה. חסרים {x} לפני מע"מ.'],
    'En route · arrivée {n} {mois} {n}': ['On the way · arriving {n} {mois} {n}', 'En camino · llegada {n} {mois} {n}', 'In viaggio · arrivo {n} {mois} {n}', 'A caminho · chegada {n} {mois} {n}', 'Pe drum · sosire {n} {mois} {n}', 'Na putu · dolazak {n} {mois} {n}', 'في الطريق · الوصول {n} {mois} {n}', 'בדרך · הגעה {n} {mois} {n}'],
    'Commandé · arrivée {n} {mois} {n}': ['Ordered · arriving {n} {mois} {n}', 'Pedido · llegada {n} {mois} {n}', 'Ordinato · arrivo {n} {mois} {n}', 'Encomendado · chegada {n} {mois} {n}', 'Comandat · sosire {n} {mois} {n}', 'Naručeno · dolazak {n} {mois} {n}', 'تم الطلب · الوصول {n} {mois} {n}', 'הוזמן · הגעה {n} {mois} {n}'],
    'En route · date à confirmer': ['On the way · date to be confirmed', 'En camino · fecha por confirmar', 'In viaggio · data da confermare', 'A caminho · data a confirmar', 'Pe drum · dată de confirmat', 'Na putu · datum treba potvrditi', 'في الطريق · التاريخ قيد التأكيد', 'בדרך · תאריך יאושר'],
    'Commandé · date à confirmer': ['Ordered · date to be confirmed', 'Pedido · fecha por confirmar', 'Ordinato · data da confermare', 'Encomendado · data a confirmar', 'Comandat · dată de confirmat', 'Naručeno · datum treba potvrditi', 'تم الطلب · التاريخ قيد التأكيد', 'הוזמן · תאריך יאושר'],
    'Date trop tôt : livraison possible à partir du {n} {mois} {n}': ['Date too early: delivery possible from {n} {mois} {n}', 'Fecha demasiado temprana: entrega posible a partir del {n} {mois} {n}', 'Data troppo vicina: consegna possibile dal {n} {mois} {n}', 'Data demasiado cedo: entrega possível a partir de {n} {mois} {n}', 'Dată prea devreme: livrare posibilă din {n} {mois} {n}', 'Prerani datum: isporuka moguća od {n} {mois} {n}', 'تاريخ مبكر جداً: التسليم ممكن ابتداءً من {n} {mois} {n}', 'תאריך מוקדם מדי: אספקה אפשרית החל מ-{n} {mois} {n}'],
    'Date trop tôt : livraison possible à partir du {x}': ['Date too early: delivery possible from {x}', 'Fecha demasiado temprana: entrega posible a partir del {x}', 'Data troppo vicina: consegna possibile dal {x}', 'Data demasiado cedo: entrega possível a partir de {x}', 'Dată prea devreme: livrare posibilă din {x}', 'Prerani datum: isporuka moguća od {x}', 'تاريخ مبكر جداً: التسليم ممكن ابتداءً من {x}', 'תאריך מוקדם מדי: אספקה אפשרית החל מ-{x}'],
    // En-tête, navigation, pied de page
    'LEADER DU DISCOUNT DEPUIS {n}': ['DISCOUNT LEADER SINCE {n}', 'LÍDER DEL DESCUENTO DESDE {n}', 'LEADER DEL DISCOUNT DAL {n}', 'LÍDER DO DESCONTO DESDE {n}', 'LIDERUL DISCOUNTULUI DIN {n}', 'LIDER DISKONTA OD {n}', 'رائد التخفيضات منذ {n}', 'מובילי הדיסקאונט מאז {n}'],
    'Réassort Express': ['Express Restock', 'Reposición Exprés', 'Riassortimento Express', 'Reposição Expresso', 'Reaprovizionare Expres', 'Brza dopuna', 'إعادة التزويد السريع', 'השלמת מלאי מהירה'],
    'Standard': ['Standard', 'Estándar', 'Standard', 'Padrão', 'Standard', 'Standard', 'قياسي', 'רגיל'],
    'Colis & palette': ['Carton & pallet', 'Caja y palé', 'Collo e pallet', 'Caixa e palete', 'Bax și palet', 'Kutija i paleta', 'كرتون وطبلية', 'קרטון ומשטח'],
    'Palette': ['Pallet', 'Palé', 'Pallet', 'Palete', 'Palet', 'Paleta', 'طبلية', 'משטח'],
    'Conteneur': ['Container', 'Contenedor', 'Container', 'Contentor', 'Container', 'Kontejner', 'حاوية', 'מכולה'],
    '{n} € HT': ['{n} € excl. VAT', '{n} € sin IVA', '{n} € IVA escl.', '{n} € s/ IVA', '{n} € fără TVA', '{n} € bez PDV-a', '{n} € دون ضريبة', '{n} € ללא מע״מ'],
    'Ménage': ['Cleaning', 'Limpieza', 'Pulizia', 'Limpeza', 'Curățenie', 'Čišćenje', 'التنظيف', 'ניקיון'],
    'Maison': ['Home', 'Hogar', 'Casa', 'Casa', 'Casă', 'Dom', 'المنزل', 'בית'],
    'Cuisine': ['Kitchen', 'Cocina', 'Cucina', 'Cozinha', 'Bucătărie', 'Kuhinja', 'المطبخ', 'מטבח'],
    'Beauté': ['Beauty', 'Belleza', 'Bellezza', 'Beleza', 'Frumusețe', 'Ljepota', 'التجميل', 'יופי'],
    'Textile': ['Textiles', 'Textil', 'Tessile', 'Têxtil', 'Textile', 'Tekstil', 'المنسوجات', 'טקסטיל'],
    'Épicerie': ['Grocery', 'Alimentación', 'Alimentari', 'Mercearia', 'Băcănie', 'Prehrana', 'البقالة', 'מכולת'],
    'Bagagerie': ['Luggage', 'Equipaje', 'Valigeria', 'Bagagem', 'Bagaje', 'Prtljaga', 'الحقائب', 'מזוודות'],
    'Bazar': ['Bazaar', 'Bazar', 'Bazar', 'Bazar', 'Bazar', 'Bazar', 'البازار', 'בזאר'],
    'Bricolage': ['DIY', 'Bricolaje', 'Fai da te', 'Bricolagem', 'Bricolaj', 'Uradi sam', 'العُدد', 'עשה זאת בעצמך'],
    'Loisirs': ['Leisure', 'Ocio', 'Tempo libero', 'Lazer', 'Timp liber', 'Slobodno vrijeme', 'الترفيه', 'פנאי'],
    'Divers': ['Miscellaneous', 'Varios', 'Varie', 'Diversos', 'Diverse', 'Razno', 'متنوعات', 'שונות'],
    'Arrivages': ['Incoming', 'Llegadas', 'Arrivi', 'Chegadas', 'Sosiri', 'Dolasci', 'الواردات', 'משלוחים בדרך'],
    'Accueil': ['Home', 'Inicio', 'Home', 'Início', 'Acasă', 'Početna', 'الرئيسية', 'דף הבית'],
    'Rayons': ['Departments', 'Secciones', 'Reparti', 'Secções', 'Raioane', 'Odjeli', 'الأقسام', 'מחלקות'],
    'Rayon': ['Department', 'Sección', 'Reparto', 'Secção', 'Raion', 'Odjel', 'القسم', 'מחלקה'],
    'Rechercher': ['Search', 'Buscar', 'Cerca', 'Pesquisar', 'Caută', 'Traži', 'بحث', 'חיפוש'],
    'Aide': ['Help', 'Ayuda', 'Aiuto', 'Ajuda', 'Ajutor', 'Pomoć', 'مساعدة', 'עזרה'],
    'Panier': ['Cart', 'Cesta', 'Carrello', 'Carrinho', 'Coș', 'Košarica', 'السلة', 'עגלה'],
    'Panier vide': ['Empty cart', 'Cesta vacía', 'Carrello vuoto', 'Carrinho vazio', 'Coș gol', 'Prazna košarica', 'السلة فارغة', 'העגלה ריקה'],
    'Voir le panier': ['View cart', 'Ver la cesta', 'Vedi il carrello', 'Ver o carrinho', 'Vezi coșul', 'Pogledaj košaricu', 'عرض السلة', 'לצפייה בעגלה'],
    'Mon panier': ['My cart', 'Mi cesta', 'Il mio carrello', 'O meu carrinho', 'Coșul meu', 'Moja košarica', 'سلتي', 'העגלה שלי'],
    'Ouvrir le panier': ['Open cart', 'Abrir la cesta', 'Apri il carrello', 'Abrir o carrinho', 'Deschide coșul', 'Otvori košaricu', 'فتح السلة', 'פתיחת העגלה'],
    'Fermer le panier': ['Close cart', 'Cerrar la cesta', 'Chiudi il carrello', 'Fechar o carrinho', 'Închide coșul', 'Zatvori košaricu', 'إغلاق السلة', 'סגירת העגלה'],
    'Total': ['Total', 'Total', 'Totale', 'Total', 'Total', 'Ukupno', 'المجموع', 'סה״כ'],
    'Valider la commande': ['Place order', 'Confirmar el pedido', 'Conferma l\'ordine', 'Confirmar a encomenda', 'Trimite comanda', 'Potvrdi narudžbu', 'تأكيد الطلب', 'אישור ההזמנה'],
    '⬇ Panier (Excel / PDF)': ['⬇ Cart (Excel / PDF)', '⬇ Cesta (Excel / PDF)', '⬇ Carrello (Excel / PDF)', '⬇ Carrinho (Excel / PDF)', '⬇ Coș (Excel / PDF)', '⬇ Košarica (Excel / PDF)', '⬇ السلة (Excel / PDF)', '⬇ עגלה (Excel / PDF)'],
    '+ {n} ligne au prix à confirmer par votre commercial': ['+ {n} line with price to be confirmed by your sales rep', '+ {n} línea con precio a confirmar por su comercial', '+ {n} riga con prezzo da confermare dal suo commerciale', '+ {n} linha com preço a confirmar pelo seu comercial', '+ {n} linie cu preț de confirmat de agentul dvs.', '+ {n} stavka s cijenom koju potvrđuje vaš komercijalist', '+ {n} سطر بسعر يؤكده مندوبك', '+ {n} שורה עם מחיר לאישור הנציג'],
    'Mon commercial': ['My sales rep', 'Mi comercial', 'Il mio commerciale', 'O meu comercial', 'Agentul meu', 'Moj komercijalist', 'مندوبي', 'הנציג שלי'],
    'Assistant {n}': ['Assistant {n}', 'Asistente {n}', 'Assistente {n}', 'Assistente {n}', 'Asistent {n}', 'Asistent {n}', 'المساعد {n}', 'עוזר {n}'],
    'Assistant Jonas': ['Jonas assistant', 'Asistente Jonas', 'Assistente Jonas', 'Assistente Jonas', 'Asistent Jonas', 'Jonas asistent', 'مساعد Jonas', 'העוזר של Jonas'],
    'Disponible {n}': ['Available {n}', 'Disponible {n}', 'Disponibile {n}', 'Disponível {n}', 'Disponibil {n}', 'Dostupan {n}', 'متاح {n}', 'זמין {n}'],
    'Mentions légales': ['Legal notice', 'Aviso legal', 'Note legali', 'Aviso legal', 'Mențiuni legale', 'Pravne napomene', 'إشعار قانوني', 'מידע משפטי'],
    'CGV': ['Terms of sale', 'Condiciones de venta', 'Condizioni di vendita', 'Condições de venda', 'Condiții de vânzare', 'Uvjeti prodaje', 'شروط البيع', 'תנאי מכירה'],
    'Une question, une commande spéciale ? Votre commercial vous répond sur WhatsApp.': ['A question, a special order? Your sales rep answers on WhatsApp.', '¿Una pregunta, un pedido especial? Su comercial le responde por WhatsApp.', 'Una domanda, un ordine speciale? Il suo commerciale le risponde su WhatsApp.', 'Uma pergunta, uma encomenda especial? O seu comercial responde no WhatsApp.', 'O întrebare, o comandă specială? Agentul dvs. vă răspunde pe WhatsApp.', 'Pitanje, posebna narudžba? Vaš komercijalist odgovara na WhatsAppu.', 'سؤال أو طلب خاص؟ يرد عليك مندوبك عبر واتساب.', 'שאלה או הזמנה מיוחדת? הנציג שלכם עונה ב-WhatsApp.'],
    'Produit, référence, gencod…': ['Product, reference, barcode…', 'Producto, referencia, código…', 'Prodotto, codice, barcode…', 'Produto, referência, código…', 'Produs, referință, cod de bare…', 'Proizvod, šifra, barkod…', 'منتج، مرجع، باركود…', 'מוצר, מק״ט, ברקוד…'],
    'Rechercher un produit, une référence ou un gencod': ['Search a product, reference or barcode', 'Buscar un producto, una referencia o un código', 'Cerca un prodotto, un codice o un barcode', 'Pesquisar um produto, referência ou código', 'Caută un produs, o referință sau un cod', 'Traži proizvod, šifru ili barkod', 'ابحث عن منتج أو مرجع أو باركود', 'חיפוש מוצר, מק״ט או ברקוד'],
    'Rechercher un produit': ['Search a product', 'Buscar un producto', 'Cerca un prodotto', 'Pesquisar um produto', 'Caută un produs', 'Traži proizvod', 'ابحث عن منتج', 'חיפוש מוצר'],
    "Mode d'achat": ['Buying mode', 'Modo de compra', 'Modalità d\'acquisto', 'Modo de compra', 'Mod de cumpărare', 'Način kupnje', 'طريقة الشراء', 'אופן רכישה'],
    'Espace client — {x}': ['Customer area — {x}', 'Área de cliente — {x}', 'Area clienti — {x}', 'Área de cliente — {x}', 'Cont client — {x}', 'Korisnički prostor — {x}', 'حساب العميل — {x}', 'אזור לקוח — {x}'],
    'se connecter': ['sign in', 'iniciar sesión', 'accedi', 'entrar', 'conectare', 'prijava', 'تسجيل الدخول', 'התחברות'],
    'Aide : assistant et commercial': ['Help: assistant and sales rep', 'Ayuda: asistente y comercial', 'Aiuto: assistente e commerciale', 'Ajuda: assistente e comercial', 'Ajutor: asistent și agent', 'Pomoć: asistent i komercijalist', 'مساعدة: المساعد والمندوب', 'עזרה: עוזר ונציג'],
    'Contacter mon commercial sur WhatsApp': ['Contact my sales rep on WhatsApp', 'Contactar con mi comercial por WhatsApp', 'Contatta il mio commerciale su WhatsApp', 'Contactar o meu comercial no WhatsApp', 'Contactează agentul pe WhatsApp', 'Javi se komercijalistu na WhatsApp', 'تواصل مع مندوبي عبر واتساب', 'פנייה לנציג ב-WhatsApp'],
    "Fermer l'assistant": ['Close assistant', 'Cerrar el asistente', 'Chiudi l\'assistente', 'Fechar o assistente', 'Închide asistentul', 'Zatvori asistenta', 'إغلاق المساعد', 'סגירת העוזר'],
    'Votre question…': ['Your question…', 'Su pregunta…', 'La sua domanda…', 'A sua pergunta…', 'Întrebarea dvs.…', 'Vaše pitanje…', 'سؤالك…', 'השאלה שלכם…'],
    'Votre question': ['Your question', 'Su pregunta', 'La sua domanda', 'A sua pergunta', 'Întrebarea dvs.', 'Vaše pitanje', 'سؤالك', 'השאלה שלכם'],
    'Envoyer': ['Send', 'Enviar', 'Invia', 'Enviar', 'Trimite', 'Pošalji', 'إرسال', 'שליחה'],
    'Fermer': ['Close', 'Cerrar', 'Chiudi', 'Fechar', 'Închide', 'Zatvori', 'إغلاق', 'סגירה'],
    'Navigation principale': ['Main navigation', 'Navegación principal', 'Navigazione principale', 'Navegação principal', 'Navigare principală', 'Glavna navigacija', 'التنقل الرئيسي', 'ניווט ראשי'],
    'Langue': ['Language', 'Idioma', 'Lingua', 'Idioma', 'Limbă', 'Jezik', 'اللغة', 'שפה'],

    // Vitrine
    'Espace professionnel · Importateur depuis {n}': ['Trade area · Importer since {n}', 'Espacio profesional · Importador desde {n}', 'Area professionisti · Importatore dal {n}', 'Área profissional · Importador desde {n}', 'Spațiu profesional · Importator din {n}', 'Poslovni prostor · Uvoznik od {n}', 'مساحة المحترفين · مستورد منذ {n}', 'אזור עסקי · יבואן מאז {n}'],
    'Devenez partenaire': ['Become a partner', 'Hágase socio', 'Diventa partner', 'Torne-se parceiro', 'Deveniți partener', 'Postanite partner', 'كن شريكاً', 'הפכו לשותפים'],
    'du': ['of the', 'del', 'del', 'do', 'al', ' ', 'لـ', 'של'],
    'leader du discount': ['discount leader', 'líder del descuento', 'leader del discount', 'líder do desconto', 'liderului discountului', 'lidera diskonta', 'رائد التخفيضات', 'מובילי הדיסקאונט'],
    'Bazars, discounters, supermarchés, centrales : remplissez vos rayons avec des milliers de références à prix imbattables, en colis, en palette ou en conteneur direct usine.': ['Bazaars, discounters, supermarkets, buying groups: fill your shelves with thousands of products at unbeatable prices, by the carton, by the pallet or by the container straight from the factory.', 'Bazares, tiendas de descuento, supermercados, centrales: llene sus estanterías con miles de referencias a precios imbatibles, por caja, por palé o por contenedor directo de fábrica.', 'Bazar, discount, supermercati, centrali d\'acquisto: riempite i vostri scaffali con migliaia di referenze a prezzi imbattibili, a collo, a pallet o a container diretto dalla fabbrica.', 'Bazares, lojas de desconto, supermercados, centrais: encha as suas prateleiras com milhares de referências a preços imbatíveis, à caixa, à palete ou ao contentor direto da fábrica.', 'Bazaruri, magazine discount, supermarketuri, centrale: umpleți-vă rafturile cu mii de produse la prețuri imbatabile, la bax, la palet sau la container direct din fabrică.', 'Bazari, diskonti, supermarketi, nabavne centrale: napunite police tisućama proizvoda po nepobjedivim cijenama, na kutiju, paletu ili kontejner izravno iz tvornice.', 'البازارات ومتاجر التخفيضات والسوبرماركت ومراكز الشراء: املأ رفوفك بآلاف المنتجات بأسعار لا تُضاهى، بالكرتون أو بالطبلية أو بالحاوية مباشرة من المصنع.', 'בזארים, רשתות דיסקאונט, סופרמרקטים ומרכזי רכש: מלאו את המדפים באלפי מוצרים במחירים שאין להם תחרות, בקרטון, במשטח או במכולה ישירות מהמפעל.'],
    'Devenir partenaire': ['Become a partner', 'Hacerse socio', 'Diventa partner', 'Tornar-me parceiro', 'Devin partener', 'Postani partner', 'كن شريكاً', 'להצטרפות'],
    'Déjà client ? Se connecter': ['Already a customer? Sign in', '¿Ya es cliente? Iniciar sesión', 'Già cliente? Accedi', 'Já é cliente? Entrar', 'Sunteți deja client? Conectați-vă', 'Već ste kupac? Prijavite se', 'عميل بالفعل؟ سجّل الدخول', 'כבר לקוחות? התחברו'],
    'Jonas en chiffres': ['Jonas in figures', 'Jonas en cifras', 'Jonas in cifre', 'Jonas em números', 'Jonas în cifre', 'Jonas u brojkama', 'Jonas بالأرقام', 'Jonas במספרים'],
    'leader du discount depuis plus de {n} ans': ['discount leader for over {n} years', 'líder del descuento desde hace más de {n} años', 'leader del discount da oltre {n} anni', 'líder do desconto há mais de {n} anos', 'liderul discountului de peste {n} de ani', 'lider diskonta više od {n} godina', 'رائد التخفيضات منذ أكثر من {n} عاماً', 'מובילי הדיסקאונט כבר יותר מ-{n} שנה'],
    'références en catalogue': ['products in our catalogue', 'referencias en catálogo', 'referenze in catalogo', 'referências em catálogo', 'produse în catalog', 'proizvoda u katalogu', 'منتج في الكتالوج', 'מוצרים בקטלוג'],
    "univers, du ménage à l'épicerie": ['departments, from cleaning to grocery', 'universos, de la limpieza a la alimentación', 'universi, dalla pulizia agli alimentari', 'universos, da limpeza à mercearia', 'universuri, de la curățenie la băcănie', 'kategorija, od čišćenja do prehrane', 'أقسام، من التنظيف إلى البقالة', 'עולמות תוכן, מניקיון ועד מכולת'],
    "façons d'acheter : colis, palette, conteneur": ['ways to buy: carton, pallet, container', 'formas de comprar: caja, palé, contenedor', 'modi di acquistare: collo, pallet, container', 'formas de comprar: caixa, palete, contentor', 'moduri de cumpărare: bax, palet, container', 'načina kupnje: kutija, paleta, kontejner', 'طرق للشراء: كرتون، طبلية، حاوية', 'דרכי רכישה: קרטון, משטח, מכולה'],
    'Pourquoi travailler avec Jonas ?': ['Why work with Jonas?', '¿Por qué trabajar con Jonas?', 'Perché lavorare con Jonas?', 'Porquê trabalhar com a Jonas?', 'De ce să lucrați cu Jonas?', 'Zašto surađivati s Jonasom?', 'لماذا تعمل مع Jonas؟', 'למה לעבוד עם Jonas?'],
    'Des prix discount': ['Discount prices', 'Precios de descuento', 'Prezzi discount', 'Preços de desconto', 'Prețuri discount', 'Diskontne cijene', 'أسعار مخفضة', 'מחירי דיסקאונט'],
    'Prix au colis, remise à la palette, et import direct usine en conteneur (FOB) pour les gros volumes. Vos marges, notre priorité.': ['Carton prices, pallet discounts and direct factory import by container (FOB) for large volumes. Your margins are our priority.', 'Precio por caja, descuento por palé e importación directa de fábrica en contenedor (FOB) para grandes volúmenes. Sus márgenes, nuestra prioridad.', 'Prezzo a collo, sconto a pallet e importazione diretta dalla fabbrica in container (FOB) per i grandi volumi. I vostri margini, la nostra priorità.', 'Preço à caixa, desconto à palete e importação direta da fábrica em contentor (FOB) para grandes volumes. As suas margens, a nossa prioridade.', 'Preț la bax, reducere la palet și import direct din fabrică în container (FOB) pentru volume mari. Marjele dvs., prioritatea noastră.', 'Cijena po kutiji, popust na paletu i izravan uvoz iz tvornice u kontejneru (FOB) za velike količine. Vaše marže su naš prioritet.', 'سعر الكرتون، خصم الطبلية، واستيراد مباشر من المصنع بالحاوية (FOB) للكميات الكبيرة. هوامش ربحك أولويتنا.', 'מחיר לקרטון, הנחה למשטח ויבוא ישיר מהמפעל במכולה (FOB) לכמויות גדולות. הרווחיות שלכם בראש סדר העדיפויות.'],
    'Du stock, tout de suite': ['Stock, right now', 'Stock, al instante', 'Merce subito disponibile', 'Stock, de imediato', 'Stoc, imediat', 'Zalihe odmah', 'مخزون فوري', 'מלאי, מיד'],
    'Entrepôt à Meaux, stock mis à jour chaque soir. Vous voyez ce qui est disponible avant de commander.': ['Warehouse in Meaux, stock updated every evening. You see what is available before ordering.', 'Almacén en Meaux, stock actualizado cada noche. Ve lo que está disponible antes de pedir.', 'Magazzino a Meaux, stock aggiornato ogni sera. Vedete cosa è disponibile prima di ordinare.', 'Armazém em Meaux, stock atualizado todas as noites. Vê o que está disponível antes de encomendar.', 'Depozit la Meaux, stoc actualizat în fiecare seară. Vedeți ce este disponibil înainte de a comanda.', 'Skladište u Meauxu, zalihe se ažuriraju svake večeri. Vidite što je dostupno prije narudžbe.', 'مستودع في مو، والمخزون يُحدَّث كل مساء. ترى المتوفر قبل الطلب.', 'מחסן ב-Meaux, המלאי מתעדכן בכל ערב. רואים מה זמין לפני ההזמנה.'],
    'Des nouveautés en continu': ['New products all the time', 'Novedades continuas', 'Novità continue', 'Novidades constantes', 'Noutăți în permanență', 'Stalno nove stvari', 'منتجات جديدة باستمرار', 'חידושים כל הזמן'],
    "Des arrivages réguliers, affichés avec leur date : réservez les produits avant qu'ils n'arrivent.": ['Regular incoming shipments, shown with their date: reserve products before they arrive.', 'Llegadas regulares, con su fecha: reserve los productos antes de que lleguen.', 'Arrivi regolari, con la loro data: prenotate i prodotti prima che arrivino.', 'Chegadas regulares, com a respetiva data: reserve os produtos antes de chegarem.', 'Sosiri regulate, afișate cu data lor: rezervați produsele înainte să ajungă.', 'Redoviti dolasci s datumom: rezervirajte proizvode prije nego stignu.', 'شحنات منتظمة مع تاريخ وصولها: احجز المنتجات قبل وصولها.', 'משלוחים קבועים עם תאריך הגעה: הזמינו מוצרים עוד לפני שהם מגיעים.'],
    'Un commercial dédié': ['A dedicated sales rep', 'Un comercial dedicado', 'Un commerciale dedicato', 'Um comercial dedicado', 'Un agent dedicat', 'Posvećeni komercijalist', 'مندوب مخصص', 'נציג אישי'],
    'Un interlocuteur qui connaît votre magasin, joignable sur WhatsApp pour vos commandes spéciales.': ['A contact who knows your store, reachable on WhatsApp for your special orders.', 'Un interlocutor que conoce su tienda, disponible por WhatsApp para sus pedidos especiales.', 'Un referente che conosce il vostro negozio, raggiungibile su WhatsApp per gli ordini speciali.', 'Um interlocutor que conhece a sua loja, disponível no WhatsApp para as suas encomendas especiais.', 'Un interlocutor care vă cunoaște magazinul, disponibil pe WhatsApp pentru comenzi speciale.', 'Osoba koja poznaje vašu trgovinu, dostupna na WhatsAppu za posebne narudžbe.', 'محاور يعرف متجرك، متاح عبر واتساب لطلباتك الخاصة.', 'איש קשר שמכיר את החנות שלכם, זמין ב-WhatsApp להזמנות מיוחדות.'],
    'Des outils pour piloter': ['Tools to manage your business', 'Herramientas de gestión', 'Strumenti per gestire', 'Ferramentas de gestão', 'Instrumente de gestiune', 'Alati za upravljanje', 'أدوات للإدارة', 'כלים לניהול'],
    'Réassort Express, statistiques, produits permanents, alertes de retour en stock, connexion de votre caisse.': ['Express Restock, statistics, core products, back-in-stock alerts, till connection.', 'Reposición Exprés, estadísticas, productos permanentes, alertas de reposición, conexión de su caja.', 'Riassortimento Express, statistiche, prodotti permanenti, avvisi di disponibilità, collegamento della cassa.', 'Reposição Expresso, estatísticas, produtos permanentes, alertas de reposição, ligação da sua caixa.', 'Reaprovizionare Expres, statistici, produse permanente, alerte de revenire în stoc, conectarea casei de marcat.', 'Brza dopuna, statistika, stalni proizvodi, obavijesti o dostupnosti, povezivanje blagajne.', 'إعادة التزويد السريع، الإحصاءات، المنتجات الدائمة، تنبيهات عودة المخزون، ربط نقطة البيع.', 'השלמת מלאי מהירה, סטטיסטיקות, מוצרי ליבה, התראות חזרה למלאי, חיבור הקופה.'],
    'Commande en ligne {n}': ['Online ordering {n}', 'Pedido en línea {n}', 'Ordini online {n}', 'Encomenda online {n}', 'Comandă online {n}', 'Online narudžbe {n}', 'الطلب عبر الإنترنت {n}', 'הזמנה אונליין {n}'],
    'Sur ordinateur ou téléphone, avec photos HD, fiches produits, exports Excel et PDF de vos paniers.': ['On computer or phone, with HD photos, product sheets, Excel and PDF exports of your carts.', 'En ordenador o móvil, con fotos HD, fichas de producto y exportación Excel y PDF de sus cestas.', 'Da computer o telefono, con foto HD, schede prodotto, export Excel e PDF dei carrelli.', 'No computador ou telemóvel, com fotos HD, fichas de produto e exportação Excel e PDF dos carrinhos.', 'Pe computer sau telefon, cu fotografii HD, fișe de produs, exporturi Excel și PDF ale coșurilor.', 'Na računalu ili mobitelu, s HD fotografijama, opisima proizvoda te izvozom košarice u Excel i PDF.', 'على الكمبيوتر أو الهاتف، مع صور عالية الدقة وبطاقات المنتجات وتصدير سلالك إلى Excel وPDF.', 'במחשב או בטלפון, עם תמונות HD, דפי מוצר וייצוא העגלות ל-Excel ול-PDF.'],
    'Tout pour remplir vos rayons': ['Everything to fill your shelves', 'Todo para llenar sus estanterías', 'Tutto per riempire i vostri scaffali', 'Tudo para encher as suas prateleiras', 'Totul pentru rafturile dvs.', 'Sve za vaše police', 'كل ما تحتاجه لملء رفوفك', 'כל מה שצריך למדפים שלכם'],
    'Showroom': ['Showroom', 'Showroom', 'Showroom', 'Showroom', 'Showroom', 'Izložbeni salon', 'صالة العرض', 'אולם תצוגה'],
    'Prenez rendez-vous dans notre showroom': ['Book an appointment at our showroom', 'Pida cita en nuestro showroom', 'Prenotate un appuntamento nel nostro showroom', 'Marque uma visita ao nosso showroom', 'Programați o vizită în showroom-ul nostru', 'Dogovorite posjet našem izložbenom salonu', 'احجز موعداً في صالة العرض لدينا', 'קבעו פגישה באולם התצוגה שלנו'],
    'Venez voir et toucher nos produits, découvrir les nouveautés et les arrivages, et préparer vos commandes avec votre commercial.': ['Come and see our products, discover new arrivals and incoming stock, and prepare your orders with your sales rep.', 'Venga a ver y tocar nuestros productos, descubrir las novedades y las llegadas, y preparar sus pedidos con su comercial.', 'Venite a vedere e toccare i nostri prodotti, scoprire le novità e gli arrivi e preparare gli ordini con il vostro commerciale.', 'Venha ver e tocar nos nossos produtos, descobrir as novidades e as chegadas e preparar as suas encomendas com o seu comercial.', 'Veniți să vedeți și să atingeți produsele, să descoperiți noutățile și sosirile și să vă pregătiți comenzile cu agentul dvs.', 'Dođite vidjeti i opipati naše proizvode, otkriti novitete i dolaske te pripremiti narudžbe sa svojim komercijalistom.', 'تعال لرؤية منتجاتنا ولمسها واكتشاف الجديد والواردات وتحضير طلباتك مع مندوبك.', 'בואו לראות ולמשש את המוצרים, לגלות חידושים ומשלוחים בדרך ולהכין הזמנות עם הנציג שלכם.'],
    '🕘 Du lundi au samedi, sur rendez-vous': ['🕘 Monday to Saturday, by appointment', '🕘 De lunes a sábado, con cita previa', '🕘 Dal lunedì al sabato, su appuntamento', '🕘 De segunda a sábado, por marcação', '🕘 De luni până sâmbătă, cu programare', '🕘 Od ponedjeljka do subote, uz najavu', '🕘 من الإثنين إلى السبت، بموعد مسبق', '🕘 ימים ב׳–שבת, בתיאום מראש'],
    'Prendre rendez-vous': ['Book an appointment', 'Pedir cita', 'Prenota un appuntamento', 'Marcar visita', 'Programează o vizită', 'Dogovori posjet', 'احجز موعداً', 'קביעת פגישה'],
    "Ouvrir votre compte, c'est simple": ['Opening your account is easy', 'Abrir su cuenta es sencillo', 'Aprire il vostro conto è semplice', 'Abrir a sua conta é simples', 'Deschiderea contului este simplă', 'Otvaranje računa je jednostavno', 'فتح حسابك أمر بسيط', 'פתיחת חשבון זה פשוט'],
    'Faites votre demande': ['Send your request', 'Envíe su solicitud', 'Inviate la richiesta', 'Faça o seu pedido', 'Trimiteți cererea', 'Pošaljite zahtjev', 'قدّم طلبك', 'שלחו בקשה'],
    'Deux minutes pour présenter votre société et votre activité.': ['Two minutes to present your company and your business.', 'Dos minutos para presentar su empresa y su actividad.', 'Due minuti per presentare la vostra azienda e la vostra attività.', 'Dois minutos para apresentar a sua empresa e a sua atividade.', 'Două minute pentru a vă prezenta firma și activitatea.', 'Dvije minute za predstavljanje tvrtke i djelatnosti.', 'دقيقتان لتعريف شركتك ونشاطك.', 'שתי דקות להציג את החברה ואת הפעילות שלכם.'],
    'Votre commercial vous appelle': ['Your sales rep calls you', 'Su comercial le llama', 'Il commerciale vi chiama', 'O seu comercial liga-lhe', 'Agentul vă sună', 'Komercijalist vas zove', 'يتصل بك مندوبك', 'הנציג מתקשר אליכם'],
    'Il étudie vos besoins et ouvre votre accès avec vos conditions.': ['They review your needs and open your access with your terms.', 'Estudia sus necesidades y abre su acceso con sus condiciones.', 'Studia le vostre esigenze e apre l\'accesso con le vostre condizioni.', 'Analisa as suas necessidades e abre o seu acesso com as suas condições.', 'Vă analizează nevoile și vă deschide accesul cu condițiile dvs.', 'Prouči vaše potrebe i otvori pristup s vašim uvjetima.', 'يدرس احتياجاتك ويفتح حسابك بشروطك.', 'בוחן את הצרכים שלכם ופותח לכם גישה עם התנאים שלכם.'],
    'Commandez en ligne': ['Order online', 'Pida en línea', 'Ordinate online', 'Encomende online', 'Comandați online', 'Naručujte online', 'اطلب عبر الإنترنت', 'הזמינו אונליין'],
    'Vos prix, le stock du jour et les arrivages, sur ordinateur ou téléphone.': ['Your prices, today\'s stock and incoming shipments, on computer or phone.', 'Sus precios, el stock del día y las llegadas, en ordenador o móvil.', 'I vostri prezzi, lo stock del giorno e gli arrivi, da computer o telefono.', 'Os seus preços, o stock do dia e as chegadas, no computador ou telemóvel.', 'Prețurile dvs., stocul zilei și sosirile, pe computer sau telefon.', 'Vaše cijene, današnje zalihe i dolasci, na računalu ili mobitelu.', 'أسعارك ومخزون اليوم والواردات، على الكمبيوتر أو الهاتف.', 'המחירים שלכם, מלאי היום והמשלוחים בדרך, במחשב או בטלפון.'],
    'Prêt à booster vos ventes ?': ['Ready to boost your sales?', '¿Listo para impulsar sus ventas?', 'Pronti a far decollare le vendite?', 'Pronto para impulsionar as suas vendas?', 'Gata să vă creșteți vânzările?', 'Spremni povećati prodaju?', 'مستعد لزيادة مبيعاتك؟', 'מוכנים להזניק את המכירות?'],
    'Rejoignez les commerçants qui font confiance à Jonas International.': ['Join the retailers who trust Jonas International.', 'Únase a los comerciantes que confían en Jonas International.', 'Unitevi ai commercianti che si affidano a Jonas International.', 'Junte-se aos comerciantes que confiam na Jonas International.', 'Alăturați-vă comercianților care au încredere în Jonas International.', 'Pridružite se trgovcima koji vjeruju Jonas Internationalu.', 'انضم إلى التجار الذين يثقون في Jonas International.', 'הצטרפו לסוחרים שסומכים על Jonas International.'],

    // Connexion, adhésion
    'Espace professionnel': ['Trade area', 'Espacio profesional', 'Area professionisti', 'Área profissional', 'Spațiu profesional', 'Poslovni prostor', 'مساحة المحترفين', 'אזור עסקי'],
    'Le catalogue Jonas est réservé à nos clients. Connectez-vous pour voir': ['The Jonas catalogue is reserved for our customers. Sign in to see', 'El catálogo Jonas está reservado a nuestros clientes. Inicie sesión para ver', 'Il catalogo Jonas è riservato ai nostri clienti. Accedete per vedere', 'O catálogo Jonas está reservado aos nossos clientes. Entre para ver', 'Catalogul Jonas este rezervat clienților noștri. Conectați-vă pentru a vedea', 'Jonas katalog rezerviran je za naše kupce. Prijavite se kako biste vidjeli', 'كتالوج Jonas مخصص لعملائنا. سجّل الدخول لرؤية', 'הקטלוג של Jonas שמור ללקוחותינו. התחברו כדי לראות'],
    'les produits, vos prix': ['the products, your prices', 'los productos, sus precios', 'i prodotti, i vostri prezzi', 'os produtos, os seus preços', 'produsele, prețurile dvs.', 'proizvode, vaše cijene', 'المنتجات وأسعارك', 'את המוצרים, את המחירים שלכם'],
    ', vos commandes et piloter votre activité.': [', your orders and manage your business.', ', sus pedidos y gestionar su actividad.', ', i vostri ordini e gestire la vostra attività.', ', as suas encomendas e gerir a sua atividade.', ', comenzile dvs. și să vă gestionați activitatea.', ', svoje narudžbe i upravljali poslovanjem.', ' وطلباتك وإدارة نشاطك.', ', את ההזמנות שלכם ולנהל את הפעילות.'],
    'Continuer avec Google': ['Continue with Google', 'Continuar con Google', 'Continua con Google', 'Continuar com o Google', 'Continuă cu Google', 'Nastavi s Googleom', 'المتابعة باستخدام Google', 'המשך עם Google'],
    'ou': ['or', 'o', 'o', 'ou', 'sau', 'ili', 'أو', 'או'],
    'Votre e-mail professionnel': ['Your business e-mail', 'Su e-mail profesional', 'La vostra e-mail professionale', 'O seu e-mail profissional', 'E-mailul dvs. profesional', 'Vaša poslovna e-pošta', 'بريدك الإلكتروني المهني', 'הדוא״ל העסקי שלכם'],
    'Recevoir mon lien de connexion': ['Send me my sign-in link', 'Recibir mi enlace de acceso', 'Ricevi il link di accesso', 'Receber a minha ligação de acesso', 'Primește linkul de conectare', 'Pošalji mi poveznicu za prijavu', 'استلام رابط الدخول', 'שלחו לי קישור התחברות'],
    "Utilisez l'adresse e-mail communiquée à votre commercial Jonas.": ['Use the e-mail address you gave your Jonas sales rep.', 'Utilice el e-mail que facilitó a su comercial Jonas.', 'Usate l\'indirizzo e-mail comunicato al vostro commerciale Jonas.', 'Utilize o e-mail que indicou ao seu comercial Jonas.', 'Folosiți adresa de e-mail comunicată agentului Jonas.', 'Koristite e-adresu koju ste dali svom Jonas komercijalistu.', 'استخدم البريد الإلكتروني الذي أعطيته لمندوب Jonas.', 'השתמשו בכתובת הדוא״ל שמסרתם לנציג Jonas.'],
    'Pas encore client Jonas ?': ['Not a Jonas customer yet?', '¿Aún no es cliente de Jonas?', 'Non ancora cliente Jonas?', 'Ainda não é cliente Jonas?', 'Nu sunteți încă client Jonas?', 'Još niste Jonas kupac?', 'لست عميلاً لدى Jonas بعد؟', 'עדיין לא לקוחות Jonas?'],
    'Importateur discount depuis {n} : plus de {n} références, prix colis, palette et conteneur. Réservé aux professionnels.': ['Discount importer since {n}: more than {n} products, carton, pallet and container prices. Trade only.', 'Importador de descuento desde {n}: más de {n} referencias, precio por caja, palé y contenedor. Solo profesionales.', 'Importatore discount dal {n}: oltre {n} referenze, prezzi a collo, pallet e container. Riservato ai professionisti.', 'Importador de desconto desde {n}: mais de {n} referências, preços à caixa, palete e contentor. Reservado a profissionais.', 'Importator discount din {n}: peste {n} produse, prețuri la bax, palet și container. Doar pentru profesioniști.', 'Diskontni uvoznik od {n}: više od {n} proizvoda, cijene po kutiji, paleti i kontejneru. Samo za poslovne kupce.', 'مستورد تخفيضات منذ {n}: أكثر من {n} منتج، أسعار بالكرتون والطبلية والحاوية. للمحترفين فقط.', 'יבואן דיסקאונט מאז {n}: יותר מ-{n} מוצרים, מחירי קרטון, משטח ומכולה. לעסקים בלבד.'],
    "Demander l'ouverture d'un compte": ['Apply for an account', 'Solicitar una cuenta', 'Richiedi l\'apertura di un conto', 'Pedir a abertura de conta', 'Solicită deschiderea unui cont', 'Zatraži otvaranje računa', 'طلب فتح حساب', 'בקשה לפתיחת חשבון'],
    'vous@magasin.fr': ['you@store.com', 'usted@tienda.es', 'voi@negozio.it', 'voce@loja.pt', 'dvs@magazin.ro', 'vi@trgovina.hr', 'you@store.com', 'you@store.com'],
    'Rejoignez le leader du discount': ['Join the discount leader', 'Únase al líder del descuento', 'Unitevi al leader del discount', 'Junte-se ao líder do desconto', 'Alăturați-vă liderului discountului', 'Pridružite se lideru diskonta', 'انضم إلى رائد التخفيضات', 'הצטרפו למובילי הדיסקאונט'],
    'Vous êtes commerçant, centrale ou grossiste ? Remplissez ce formulaire : votre commercial Jonas vous recontacte pour ouvrir votre accès.': ['Are you a retailer, buying group or wholesaler? Fill in this form: your Jonas sales rep will contact you to open your access.', '¿Es comerciante, central o mayorista? Rellene este formulario: su comercial Jonas le contactará para abrir su acceso.', 'Siete commercianti, centrale o grossisti? Compilate questo modulo: il commerciale Jonas vi ricontatterà per aprire l\'accesso.', 'É comerciante, central ou grossista? Preencha este formulário: o seu comercial Jonas contacta-o para abrir o seu acesso.', 'Sunteți comerciant, centrală sau angrosist? Completați formularul: agentul Jonas vă contactează pentru a vă deschide accesul.', 'Trgovac ste, nabavna centrala ili veletrgovac? Ispunite obrazac: Jonas komercijalist javit će vam se kako bi otvorio pristup.', 'هل أنت تاجر أو مركز شراء أو تاجر جملة؟ املأ هذا النموذج: سيتواصل معك مندوب Jonas لفتح حسابك.', 'סוחרים, מרכזי רכש או סיטונאים? מלאו את הטופס: נציג Jonas יחזור אליכם כדי לפתוח לכם גישה.'],
    'Société *': ['Company *', 'Empresa *', 'Società *', 'Empresa *', 'Firmă *', 'Tvrtka *', 'الشركة *', 'חברה *'],
    'SIRET': ['Company number', 'NIF / CIF', 'Partita IVA', 'NIF / NIPC', 'CUI', 'OIB', 'رقم السجل', 'מספר חברה'],
    'Nom et prénom *': ['Full name *', 'Nombre y apellidos *', 'Nome e cognome *', 'Nome completo *', 'Nume și prenume *', 'Ime i prezime *', 'الاسم الكامل *', 'שם מלא *'],
    'E-mail professionnel *': ['Business e-mail *', 'E-mail profesional *', 'E-mail professionale *', 'E-mail profissional *', 'E-mail profesional *', 'Poslovna e-pošta *', 'البريد المهني *', 'דוא״ל עסקי *'],
    'Téléphone': ['Phone', 'Teléfono', 'Telefono', 'Telefone', 'Telefon', 'Telefon', 'الهاتف', 'טלפון'],
    'Code postal': ['Postcode', 'Código postal', 'CAP', 'Código postal', 'Cod poștal', 'Poštanski broj', 'الرمز البريدي', 'מיקוד'],
    'Ville': ['City', 'Ciudad', 'Città', 'Cidade', 'Oraș', 'Grad', 'المدينة', 'עיר'],
    'Activité': ['Business type', 'Actividad', 'Attività', 'Atividade', 'Activitate', 'Djelatnost', 'النشاط', 'תחום פעילות'],
    'Bazar / discount': ['Bazaar / discount', 'Bazar / descuento', 'Bazar / discount', 'Bazar / desconto', 'Bazar / discount', 'Bazar / diskont', 'بازار / تخفيضات', 'בזאר / דיסקאונט'],
    'Supermarché / alimentaire': ['Supermarket / food', 'Supermercado / alimentación', 'Supermercato / alimentari', 'Supermercado / alimentar', 'Supermarket / alimentar', 'Supermarket / prehrana', 'سوبرماركت / غذائي', 'סופרמרקט / מזון'],
    'Quincaillerie / bricolage': ['Hardware / DIY', 'Ferretería / bricolaje', 'Ferramenta / fai da te', 'Drogaria / bricolagem', 'Feronerie / bricolaj', 'Željezarija / uradi sam', 'أدوات / عُدد', 'כלי עבודה / עשה זאת בעצמך'],
    "Centrale d'achat": ['Buying group', 'Central de compras', 'Centrale d\'acquisto', 'Central de compras', 'Centrală de achiziții', 'Nabavna centrala', 'مركز شراء', 'מרכז רכש'],
    'Grossiste': ['Wholesaler', 'Mayorista', 'Grossista', 'Grossista', 'Angrosist', 'Veletrgovac', 'تاجر جملة', 'סיטונאי'],
    'Export': ['Export', 'Exportación', 'Export', 'Exportação', 'Export', 'Izvoz', 'تصدير', 'יצוא'],
    'Autre': ['Other', 'Otro', 'Altro', 'Outro', 'Altul', 'Ostalo', 'أخرى', 'אחר'],
    'Nombre de magasins': ['Number of stores', 'Número de tiendas', 'Numero di negozi', 'Número de lojas', 'Număr de magazine', 'Broj trgovina', 'عدد المتاجر', 'מספר חנויות'],
    'Message': ['Message', 'Mensaje', 'Messaggio', 'Mensagem', 'Mesaj', 'Poruka', 'الرسالة', 'הודעה'],
    'Envoyer ma demande': ['Send my request', 'Enviar mi solicitud', 'Invia la richiesta', 'Enviar o meu pedido', 'Trimite cererea', 'Pošalji zahtjev', 'إرسال طلبي', 'שליחת הבקשה'],
    'Vos informations servent uniquement à étudier votre demande.': ['Your information is only used to review your request.', 'Sus datos solo sirven para estudiar su solicitud.', 'I vostri dati servono solo a valutare la richiesta.', 'Os seus dados servem apenas para analisar o seu pedido.', 'Datele dvs. sunt folosite doar pentru analiza cererii.', 'Vaši podaci koriste se samo za obradu zahtjeva.', 'تُستخدم معلوماتك فقط لدراسة طلبك.', 'הפרטים משמשים רק לבחינת הבקשה.'],
    "← J'ai déjà un compte : me connecter": ['← I already have an account: sign in', '← Ya tengo cuenta: iniciar sesión', '← Ho già un conto: accedi', '← Já tenho conta: entrar', '← Am deja cont: conectare', '← Već imam račun: prijava', '← لدي حساب بالفعل: تسجيل الدخول', '← יש לי כבר חשבון: התחברות'],
    'Vos besoins, vos rayons…': ['Your needs, your departments…', 'Sus necesidades, sus secciones…', 'Le vostre esigenze, i vostri reparti…', 'As suas necessidades, as suas secções…', 'Nevoile dvs., raioanele dvs.…', 'Vaše potrebe, vaši odjeli…', 'احتياجاتك وأقسامك…', 'הצרכים שלכם, המחלקות שלכם…'],

    // Showroom
    'Showroom Jonas': ['Jonas showroom', 'Showroom Jonas', 'Showroom Jonas', 'Showroom Jonas', 'Showroom Jonas', 'Jonas izložbeni salon', 'صالة عرض Jonas', 'אולם התצוגה של Jonas'],
    'Date souhaitée *': ['Preferred date *', 'Fecha deseada *', 'Data desiderata *', 'Data pretendida *', 'Data dorită *', 'Željeni datum *', 'التاريخ المطلوب *', 'תאריך מבוקש *'],
    'Créneau *': ['Time slot *', 'Franja horaria *', 'Fascia oraria *', 'Período *', 'Interval *', 'Termin *', 'الفترة *', 'חלון זמן *'],
    'Matin': ['Morning', 'Mañana', 'Mattina', 'Manhã', 'Dimineață', 'Jutro', 'صباحاً', 'בוקר'],
    'Après-midi': ['Afternoon', 'Tarde', 'Pomeriggio', 'Tarde', 'După-amiază', 'Poslijepodne', 'بعد الظهر', 'אחר הצהריים'],
    'E-mail *': ['E-mail *', 'E-mail *', 'E-mail *', 'E-mail *', 'E-mail *', 'E-pošta *', 'البريد الإلكتروني *', 'דוא״ל *'],
    'Nombre de personnes': ['Number of people', 'Número de personas', 'Numero di persone', 'Número de pessoas', 'Număr de persoane', 'Broj osoba', 'عدد الأشخاص', 'מספר משתתפים'],
    'Ce que vous souhaitez voir': ['What you would like to see', 'Lo que desea ver', 'Cosa desiderate vedere', 'O que pretende ver', 'Ce doriți să vedeți', 'Što želite vidjeti', 'ما تود رؤيته', 'מה תרצו לראות'],
    'Demander mon rendez-vous': ['Request my appointment', 'Solicitar mi cita', 'Richiedi l\'appuntamento', 'Pedir a minha visita', 'Solicită programarea', 'Zatraži termin', 'طلب موعدي', 'בקשת פגישה'],
    'Nous vous confirmons le rendez-vous par e-mail ou par téléphone.': ['We will confirm the appointment by e-mail or phone.', 'Le confirmaremos la cita por e-mail o por teléfono.', 'Vi confermeremo l\'appuntamento via e-mail o telefono.', 'Confirmamos a visita por e-mail ou telefone.', 'Vă confirmăm programarea prin e-mail sau telefon.', 'Termin ćemo potvrditi e-poštom ili telefonom.', 'سنؤكد الموعد عبر البريد الإلكتروني أو الهاتف.', 'נאשר את הפגישה בדוא״ל או בטלפון.'],
    "← Retour à l'accueil": ['← Back to home', '← Volver al inicio', '← Torna alla home', '← Voltar ao início', '← Înapoi acasă', '← Natrag na početnu', '← العودة إلى الرئيسية', '← חזרה לדף הבית'],
    'Rayons, nouveautés, arrivages…': ['Departments, new products, incoming…', 'Secciones, novedades, llegadas…', 'Reparti, novità, arrivi…', 'Secções, novidades, chegadas…', 'Raioane, noutăți, sosiri…', 'Odjeli, noviteti, dolasci…', 'الأقسام، الجديد، الواردات…', 'מחלקות, חידושים, משלוחים…'],
    '— venez voir les nouveautés et préparer vos commandes avec votre commercial.': ['— come and see what\'s new and prepare your orders with your sales rep.', '— venga a ver las novedades y preparar sus pedidos con su comercial.', '— venite a vedere le novità e a preparare gli ordini con il vostro commerciale.', '— venha ver as novidades e preparar as encomendas com o seu comercial.', '— veniți să vedeți noutățile și să pregătiți comenzile cu agentul dvs.', '— dođite pogledati novitete i pripremiti narudžbe s komercijalistom.', '— تعال لرؤية الجديد وتحضير طلباتك مع مندوبك.', '— בואו לראות חידושים ולהכין הזמנות עם הנציג.'],

    // Accueil client
    'Bienvenue {x},': ['Welcome {x},', 'Bienvenido {x},', 'Benvenuto {x},', 'Bem-vindo {x},', 'Bine ați venit {x},', 'Dobro došli {x},', 'مرحباً {x}،', 'ברוכים הבאים {x},'],
    'ravi de vous revoir.': ['great to see you again.', 'encantados de volver a verle.', 'felici di rivedervi.', 'é bom vê-lo de novo.', 'ne bucurăm să vă revedem.', 'drago nam je što ste opet tu.', 'سعداء برؤيتك مجدداً.', 'שמחים לראות אתכם שוב.'],
    'Piloter mon activité': ['Manage my business', 'Gestionar mi actividad', 'Gestire la mia attività', 'Gerir a minha atividade', 'Gestionează-mi activitatea', 'Upravljanje poslovanjem', 'إدارة نشاطي', 'ניהול הפעילות שלי'],
    '· {n} produits à recommander': ['· {n} products to reorder', '· {n} productos por volver a pedir', '· {n} prodotti da riordinare', '· {n} produtos a reencomendar', '· {n} produse de recomandat', '· {n} proizvoda za ponovnu narudžbu', '· {n} منتجات لإعادة الطلب', '· {n} מוצרים להזמנה חוזרת'],
    'Permanents, alertes de retour en stock, forecast, rappels de commande': ['Core products, back-in-stock alerts, forecast, order reminders', 'Permanentes, alertas de reposición, previsión, recordatorios de pedido', 'Permanenti, avvisi di disponibilità, previsioni, promemoria ordini', 'Permanentes, alertas de reposição, previsão, lembretes de encomenda', 'Permanente, alerte de stoc, prognoză, mementouri de comandă', 'Stalni proizvodi, obavijesti o zalihama, prognoza, podsjetnici', 'دائمة، تنبيهات المخزون، التوقعات، تذكيرات الطلب', 'מוצרי ליבה, התראות מלאי, תחזית, תזכורות הזמנה'],
    'Mes statistiques': ['My statistics', 'Mis estadísticas', 'Le mie statistiche', 'As minhas estatísticas', 'Statisticile mele', 'Moja statistika', 'إحصاءاتي', 'הסטטיסטיקות שלי'],
    'Mes commandes et conseil de réassort': ['My orders and restock advice', 'Mis pedidos y consejos de reposición', 'I miei ordini e consigli di riassortimento', 'As minhas encomendas e conselhos de reposição', 'Comenzile mele și sfaturi de reaprovizionare', 'Moje narudžbe i savjeti za dopunu', 'طلباتي ونصائح إعادة التزويد', 'ההזמנות שלי והמלצות השלמה'],
    'Depuis mon historique': ['From my order history', 'Desde mi historial', 'Dal mio storico', 'A partir do meu histórico', 'Din istoricul meu', 'Iz moje povijesti', 'من سجلي', 'מתוך ההיסטוריה שלי'],
    'Import / export Excel': ['Excel import / export', 'Importar / exportar Excel', 'Import / export Excel', 'Importar / exportar Excel', 'Import / export Excel', 'Uvoz / izvoz Excel', 'استيراد / تصدير Excel', 'ייבוא / ייצוא Excel'],
    'Références → panier': ['References → cart', 'Referencias → cesta', 'Codici → carrello', 'Referências → carrinho', 'Referințe → coș', 'Šifre → košarica', 'المراجع ← السلة', 'מק״טים ← עגלה'],
    'Nouveautés': ['New products', 'Novedades', 'Novità', 'Novidades', 'Noutăți', 'Noviteti', 'الجديد', 'חדשים'],
    'Tout voir': ['See all', 'Ver todo', 'Vedi tutto', 'Ver tudo', 'Vezi tot', 'Prikaži sve', 'عرض الكل', 'הצג הכול'],
    'Meilleures ventes': ['Best sellers', 'Más vendidos', 'Più venduti', 'Mais vendidos', 'Cele mai vândute', 'Najprodavanije', 'الأكثر مبيعاً', 'רבי מכר'],
    'Stock à jour chaque soir': ['Stock updated every evening', 'Stock actualizado cada noche', 'Stock aggiornato ogni sera', 'Stock atualizado todas as noites', 'Stoc actualizat în fiecare seară', 'Zalihe ažurirane svake večeri', 'المخزون محدَّث كل مساء', 'מלאי מתעדכן בכל ערב'],
    'Prix colis & palette': ['Carton & pallet prices', 'Precio por caja y palé', 'Prezzi a collo e pallet', 'Preços à caixa e palete', 'Prețuri la bax și palet', 'Cijene po kutiji i paleti', 'أسعار الكرتون والطبلية', 'מחירי קרטון ומשטח'],
    'Livraison France & Europe': ['Delivery France & Europe', 'Entrega Francia y Europa', 'Consegna Francia ed Europa', 'Entrega França e Europa', 'Livrare Franța și Europa', 'Dostava Francuska i Europa', 'التوصيل في فرنسا وأوروبا', 'משלוח לצרפת ולאירופה'],
    'Commercial dédié': ['Dedicated sales rep', 'Comercial dedicado', 'Commerciale dedicato', 'Comercial dedicado', 'Agent dedicat', 'Posvećeni komercijalist', 'مندوب مخصص', 'נציג אישי'],
    'Nos offres du moment': ['Our current offers', 'Nuestras ofertas del momento', 'Le nostre offerte del momento', 'As nossas ofertas do momento', 'Ofertele noastre actuale', 'Naše trenutačne ponude', 'عروضنا الحالية', 'המבצעים שלנו כעת'],
    'Nos marques': ['Our brands', 'Nuestras marcas', 'I nostri marchi', 'As nossas marcas', 'Mărcile noastre', 'Naši brendovi', 'علاماتنا التجارية', 'המותגים שלנו'],
    'À la une': ['Featured', 'Destacados', 'In evidenza', 'Em destaque', 'Recomandate', 'Istaknuto', 'المميز', 'מומלצים'],
    'Découvrir →': ['Discover →', 'Descubrir →', 'Scopri →', 'Descobrir →', 'Descoperă →', 'Otkrij →', 'اكتشف ←', 'לגלות ←'],
    'DÉCOUVRIR': ['DISCOVER', 'DESCUBRIR', 'SCOPRI', 'DESCOBRIR', 'DESCOPERĂ', 'OTKRIJ', 'اكتشف', 'לגלות'],
    'À PARTIR DE': ['FROM', 'DESDE', 'A PARTIRE DA', 'A PARTIR DE', 'DE LA', 'OD', 'ابتداءً من', 'החל מ-'],
    'HT / PIÈCE': ['EXCL. VAT / PIECE', 'SIN IVA / UNIDAD', 'IVA ESCL. / PEZZO', 'S/ IVA / PEÇA', 'FĂRĂ TVA / BUC.', 'BEZ PDV-A / KOM', 'دون ضريبة / قطعة', 'ללא מע״מ / יחידה'],
    'À partir de {n} € HT par pièce': ['From {n} € excl. VAT per piece', 'Desde {n} € sin IVA por unidad', 'Da {n} € IVA escl. al pezzo', 'A partir de {n} € s/ IVA por peça', 'De la {n} € fără TVA pe bucată', 'Od {n} € bez PDV-a po komadu', 'ابتداءً من {n} € دون ضريبة للقطعة', 'החל מ-{n} € ללא מע״מ ליחידה'],
    'Voir': ['View', 'Ver', 'Vedi', 'Ver', 'Vezi', 'Pogledaj', 'عرض', 'צפייה'],
    '{n} sur {n}': ['{n} of {n}', '{n} de {n}', '{n} di {n}', '{n} de {n}', '{n} din {n}', '{n} od {n}', '{n} من {n}', '{n} מתוך {n}'],
    'Choisir un visuel': ['Choose a slide', 'Elegir una imagen', 'Scegli un\'immagine', 'Escolher uma imagem', 'Alege o imagine', 'Odaberi sliku', 'اختر صورة', 'בחירת תמונה'],

    // Listes et cartes produits
    'Tout': ['All', 'Todo', 'Tutto', 'Tudo', 'Tot', 'Sve', 'الكل', 'הכול'],
    '{n} produits': ['{n} products', '{n} productos', '{n} prodotti', '{n} produtos', '{n} produse', '{n} proizvoda', '{n} منتج', '{n} מוצרים'],
    'Trier par': ['Sort by', 'Ordenar por', 'Ordina per', 'Ordenar por', 'Sortează după', 'Poredaj po', 'ترتيب حسب', 'מיון לפי'],
    'Pertinence': ['Relevance', 'Relevancia', 'Pertinenza', 'Relevância', 'Relevanță', 'Relevantnost', 'الملاءمة', 'רלוונטיות'],
    'Prix croissant': ['Price: low to high', 'Precio ascendente', 'Prezzo crescente', 'Preço crescente', 'Preț crescător', 'Cijena rastuće', 'السعر تصاعدياً', 'מחיר: מהנמוך לגבוה'],
    'Prix décroissant': ['Price: high to low', 'Precio descendente', 'Prezzo decrescente', 'Preço decrescente', 'Preț descrescător', 'Cijena padajuće', 'السعر تنازلياً', 'מחיר: מהגבוה לנמוך'],
    'Désignation A → Z': ['Name A → Z', 'Nombre A → Z', 'Nome A → Z', 'Nome A → Z', 'Denumire A → Z', 'Naziv A → Z', 'الاسم أ ← ي', 'שם א ← ת'],
    'Référence': ['Reference', 'Referencia', 'Codice', 'Referência', 'Referință', 'Šifra', 'المرجع', 'מק״ט'],
    'Jamais commandé': ['Never ordered', 'Nunca pedido', 'Mai ordinato', 'Nunca encomendado', 'Necomandat', 'Nikad naručeno', 'لم يُطلب قط', 'לא הוזמן מעולם'],
    "Vous n'avez encore jamais commandé ce produit": ['You have never ordered this product', 'Nunca ha pedido este producto', 'Non avete mai ordinato questo prodotto', 'Nunca encomendou este produto', 'Nu ați comandat niciodată acest produs', 'Ovaj proizvod još niste naručili', 'لم تطلب هذا المنتج من قبل', 'עוד לא הזמנתם את המוצר הזה'],
    'Vous avez commandé ce produit {n} fois': ['You have ordered this product {n} times', 'Ha pedido este producto {n} veces', 'Avete ordinato questo prodotto {n} volte', 'Encomendou este produto {n} vezes', 'Ați comandat acest produs de {n} ori', 'Ovaj proizvod naručili ste {n} puta', 'طلبت هذا المنتج {n} مرات', 'הזמנתם את המוצר {n} פעמים'],
    '↻ Commandé {n} fois': ['↻ Ordered {n} times', '↻ Pedido {n} veces', '↻ Ordinato {n} volte', '↻ Encomendado {n} vezes', '↻ Comandat de {n} ori', '↻ Naručeno {n} puta', '↻ طُلب {n} مرات', '↻ הוזמן {n} פעמים'],
    'commandes': ['orders', 'pedidos', 'ordini', 'encomendas', 'comenzi', 'narudžbe', 'طلبات', 'הזמנות'],
    'commande': ['order', 'pedido', 'ordine', 'encomenda', 'comandă', 'narudžba', 'طلب', 'הזמנה'],
    'Réf. {r} · EAN {e}': ['Ref. {r} · EAN {e}', 'Ref. {r} · EAN {e}', 'Cod. {r} · EAN {e}', 'Ref. {r} · EAN {e}', 'Ref. {r} · EAN {e}', 'Šifra {r} · EAN {e}', 'المرجع {r} · EAN {e}', 'מק״ט {r} · EAN {e}'],
    'Réf. {r}': ['Ref. {r}', 'Ref. {r}', 'Cod. {r}', 'Ref. {r}', 'Ref. {r}', 'Šifra {r}', 'المرجع {r}', 'מק״ט {r}'],
    'PVC conseillé': ['Recommended retail price', 'PVP recomendado', 'Prezzo consigliato', 'PVP recomendado', 'Preț recomandat', 'Preporučena MPC', 'سعر التجزئة المقترح', 'מחיר צרכן מומלץ'],
    'pcs': ['pcs', 'uds', 'pz', 'pçs', 'buc.', 'kom', 'قطع', 'יח׳'],
    '/pce': ['/pc', '/ud', '/pz', '/pç', '/buc.', '/kom', '/قطعة', '/יח׳'],
    'Colis': ['Carton', 'Caja', 'Collo', 'Caixa', 'Bax', 'Kutija', 'كرتون', 'קרטון'],
    'colis': ['cartons', 'cajas', 'colli', 'caixas', 'baxuri', 'kutija', 'كراتين', 'קרטונים'],
    'palette': ['pallet', 'palé', 'pallet', 'palete', 'palet', 'paleta', 'طبلية', 'משטח'],
    'Colis de {n} pièces': ['Carton of {n} pieces', 'Caja de {n} unidades', 'Collo da {n} pezzi', 'Caixa de {n} peças', 'Bax de {n} bucăți', 'Kutija od {n} komada', 'كرتون من {n} قطعة', 'קרטון של {n} יחידות'],
    'Palette de {n} pièces': ['Pallet of {n} pieces', 'Palé de {n} unidades', 'Pallet da {n} pezzi', 'Palete de {n} peças', 'Palet de {n} bucăți', 'Paleta od {n} komada', 'طبلية من {n} قطعة', 'משטח של {n} יחידות'],
    'Palette de {n} pièces, en rupture': ['Pallet of {n} pieces, out of stock', 'Palé de {n} unidades, agotado', 'Pallet da {n} pezzi, esaurito', 'Palete de {n} peças, esgotada', 'Palet de {n} bucăți, epuizat', 'Paleta od {n} komada, rasprodano', 'طبلية من {n} قطعة، نفدت', 'משטח של {n} יחידות, אזל'],
    'Colis de {n} pcs': ['Carton of {n} pcs', 'Caja de {n} uds', 'Collo da {n} pz', 'Caixa de {n} pçs', 'Bax de {n} buc.', 'Kutija od {n} kom', 'كرتون من {n} قطع', 'קרטון של {n} יח׳'],
    'Marge {n} %': ['Margin {n} %', 'Margen {n} %', 'Margine {n} %', 'Margem {n} %', 'Marjă {n} %', 'Marža {n} %', 'الهامش {n} %', 'רווח {n} %'],
    '+ {n} colis': ['+ {n} carton', '+ {n} caja', '+ {n} collo', '+ {n} caixa', '+ {n} bax', '+ {n} kutija', '+ {n} كرتون', '+ {n} קרטון'],
    'Rupture de stock': ['Out of stock', 'Agotado', 'Esaurito', 'Esgotado', 'Stoc epuizat', 'Nema na zalihi', 'نفد من المخزون', 'אזל מהמלאי'],
    'En rupture de stock': ['Out of stock', 'Agotado', 'Esaurito', 'Esgotado', 'Stoc epuizat', 'Nema na zalihi', 'نفد من المخزون', 'אזל מהמלאי'],
    'Rupture': ['Out of stock', 'Agotado', 'Esaurito', 'Esgotado', 'Epuizat', 'Rasprodano', 'نفد', 'אזל'],
    'RUPTURE': ['OUT OF STOCK', 'AGOTADO', 'ESAURITO', 'ESGOTADO', 'EPUIZAT', 'RASPRODANO', 'نفد', 'אזל'],
    'Afficher plus · {n} produits restants': ['Show more · {n} products left', 'Mostrar más · quedan {n} productos', 'Mostra altri · {n} prodotti rimanenti', 'Mostrar mais · {n} produtos restantes', 'Afișează mai mult · {n} produse rămase', 'Prikaži više · još {n} proizvoda', 'عرض المزيد · {n} منتج متبقٍ', 'הצג עוד · נותרו {n} מוצרים'],
    'Sous-catégories': ['Sub-categories', 'Subcategorías', 'Sottocategorie', 'Subcategorias', 'Subcategorii', 'Potkategorije', 'الفئات الفرعية', 'תת-קטגוריות'],
    'Port de départ': ['Port of departure', 'Puerto de salida', 'Porto di partenza', 'Porto de partida', 'Port de plecare', 'Luka polaska', 'ميناء الشحن', 'נמל יציאה'],
    'Voir la fiche — {x}': ['View product — {x}', 'Ver la ficha — {x}', 'Vedi la scheda — {x}', 'Ver a ficha — {x}', 'Vezi fișa — {x}', 'Pogledaj proizvod — {x}', 'عرض المنتج — {x}', 'לדף המוצר — {x}'],
    'Retirer un colis — {x}': ['Remove a carton — {x}', 'Quitar una caja — {x}', 'Togli un collo — {x}', 'Retirar uma caixa — {x}', 'Scoate un bax — {x}', 'Ukloni kutiju — {x}', 'إزالة كرتون — {x}', 'הסרת קרטון — {x}'],
    'Ajouter un colis — {x}': ['Add a carton — {x}', 'Añadir una caja — {x}', 'Aggiungi un collo — {x}', 'Adicionar uma caixa — {x}', 'Adaugă un bax — {x}', 'Dodaj kutiju — {x}', 'إضافة كرتون — {x}', 'הוספת קרטון — {x}'],
    'Retirer un palette — {x}': ['Remove a pallet — {x}', 'Quitar un palé — {x}', 'Togli un pallet — {x}', 'Retirar uma palete — {x}', 'Scoate un palet — {x}', 'Ukloni paletu — {x}', 'إزالة طبلية — {x}', 'הסרת משטח — {x}'],
    'Ajouter un palette — {x}': ['Add a pallet — {x}', 'Añadir un palé — {x}', 'Aggiungi un pallet — {x}', 'Adicionar uma palete — {x}', 'Adaugă un palet — {x}', 'Dodaj paletu — {x}', 'إضافة طبلية — {x}', 'הוספת משטח — {x}'],
    'Retirer un colis': ['Remove a carton', 'Quitar una caja', 'Togli un collo', 'Retirar uma caixa', 'Scoate un bax', 'Ukloni kutiju', 'إزالة كرتون', 'הסרת קרטון'],
    'Ajouter un colis': ['Add a carton', 'Añadir una caja', 'Aggiungi un collo', 'Adicionar uma caixa', 'Adaugă un bax', 'Dodaj kutiju', 'إضافة كرتون', 'הוספת קרטון'],
    '🔒 Prix clients': ['🔒 Customer prices', '🔒 Precios clientes', '🔒 Prezzi clienti', '🔒 Preços clientes', '🔒 Prețuri clienți', '🔒 Cijene za kupce', '🔒 أسعار العملاء', '🔒 מחירי לקוחות'],
    'Prix sur demande': ['Price on request', 'Precio a consultar', 'Prezzo su richiesta', 'Preço sob consulta', 'Preț la cerere', 'Cijena na upit', 'السعر عند الطلب', 'מחיר לפי בקשה'],
    'Connectez-vous pour voir vos prix': ['Sign in to see your prices', 'Inicie sesión para ver sus precios', 'Accedete per vedere i vostri prezzi', 'Entre para ver os seus preços', 'Conectați-vă pentru a vedea prețurile', 'Prijavite se da vidite svoje cijene', 'سجّل الدخول لرؤية أسعارك', 'התחברו כדי לראות את המחירים'],
    'et commander en colis ou palette': ['and order by carton or pallet', 'y pedir por caja o palé', 'e ordinare a collo o pallet', 'e encomendar à caixa ou palete', 'și să comandați la bax sau palet', 'i naručivati po kutiji ili paleti', 'والطلب بالكرتون أو بالطبلية', 'ולהזמין בקרטון או במשטח'],

    // Fiche produit
    'En stock · {n} pcs · {n} colis · {n} palettes': ['In stock · {n} pcs · {n} cartons · {n} pallets', 'En stock · {n} uds · {n} cajas · {n} palés', 'Disponibile · {n} pz · {n} colli · {n} pallet', 'Em stock · {n} pçs · {n} caixas · {n} paletes', 'În stoc · {n} buc. · {n} baxuri · {n} paleți', 'Na zalihi · {n} kom · {n} kutija · {n} paleta', 'متوفر · {n} قطعة · {n} كرتون · {n} طبلية', 'במלאי · {n} יח׳ · {n} קרטונים · {n} משטחים'],
    "🔔 M'alerter du retour en stock": ['🔔 Alert me when back in stock', '🔔 Avisarme de la reposición', '🔔 Avvisami quando torna disponibile', '🔔 Avisar-me da reposição', '🔔 Anunță-mă la revenirea în stoc', '🔔 Obavijesti me kad bude dostupno', '🔔 نبّهني عند عودة المخزون', '🔔 עדכנו אותי כשיחזור למלאי'],
    '🎯 Dans mon référencement': ['🎯 In my product range', '🎯 En mi surtido', '🎯 Nel mio assortimento', '🎯 No meu sortido', '🎯 În sortimentul meu', '🎯 U mom asortimanu', '🎯 ضمن تشكيلتي', '🎯 במבחר שלי'],
    '🎯 Ajouter à mon référencement': ['🎯 Add to my product range', '🎯 Añadir a mi surtido', '🎯 Aggiungi al mio assortimento', '🎯 Adicionar ao meu sortido', '🎯 Adaugă în sortimentul meu', '🎯 Dodaj u moj asortiman', '🎯 أضف إلى تشكيلتي', '🎯 הוספה למבחר שלי'],
    'Piloter': ['Manage', 'Gestionar', 'Gestisci', 'Gerir', 'Gestionează', 'Upravljaj', 'إدارة', 'ניהול'],
    '⬇ Télécharger les {n} photos': ['⬇ Download the {n} photos', '⬇ Descargar las {n} fotos', '⬇ Scarica le {n} foto', '⬇ Descarregar as {n} fotos', '⬇ Descarcă cele {n} fotografii', '⬇ Preuzmi {n} fotografija', '⬇ تنزيل {n} صور', '⬇ הורדת {n} התמונות'],
    'Description': ['Description', 'Descripción', 'Descrizione', 'Descrição', 'Descriere', 'Opis', 'الوصف', 'תיאור'],
    'Caractéristiques': ['Specifications', 'Características', 'Caratteristiche', 'Características', 'Caracteristici', 'Karakteristike', 'المواصفات', 'מאפיינים'],
    'EAN (gencod)': ['EAN (barcode)', 'EAN (código de barras)', 'EAN (codice a barre)', 'EAN (código de barras)', 'EAN (cod de bare)', 'EAN (barkod)', 'EAN (الباركود)', 'EAN (ברקוד)'],
    'Marque': ['Brand', 'Marca', 'Marchio', 'Marca', 'Marcă', 'Marka', 'العلامة التجارية', 'מותג'],
    'Famille ERP': ['Product family', 'Familia', 'Famiglia', 'Família', 'Familie', 'Skupina', 'العائلة', 'משפחת מוצרים'],
    'Colisage': ['Carton size', 'Unidades por caja', 'Pezzi per collo', 'Unidades por caixa', 'Bucăți pe bax', 'Komada po kutiji', 'التعبئة', 'יחידות בקרטון'],
    '{n} pcs par colis': ['{n} pcs per carton', '{n} uds por caja', '{n} pz per collo', '{n} pçs por caixa', '{n} buc. pe bax', '{n} kom po kutiji', '{n} قطعة في الكرتون', '{n} יח׳ בקרטון'],
    'Palettisation': ['Palletisation', 'Paletización', 'Pallettizzazione', 'Paletização', 'Paletizare', 'Paletizacija', 'التحميل على الطبلية', 'משטוח'],
    '{n} pcs · {n} colis ({n} colis/couche × {n} couches)': ['{n} pcs · {n} cartons ({n} cartons/layer × {n} layers)', '{n} uds · {n} cajas ({n} cajas/capa × {n} capas)', '{n} pz · {n} colli ({n} colli/strato × {n} strati)', '{n} pçs · {n} caixas ({n} caixas/camada × {n} camadas)', '{n} buc. · {n} baxuri ({n} baxuri/strat × {n} straturi)', '{n} kom · {n} kutija ({n} kutija/sloj × {n} slojeva)', '{n} قطعة · {n} كرتون ({n} كرتون/طبقة × {n} طبقات)', '{n} יח׳ · {n} קרטונים ({n} קרטונים לשכבה × {n} שכבות)'],
    'CBM colis': ['Carton CBM', 'CBM caja', 'CBM collo', 'CBM caixa', 'CBM bax', 'CBM kutije', 'الحجم (CBM) للكرتون', 'נפח קרטון (CBM)'],
    'Dimensions colis': ['Carton dimensions', 'Dimensiones de la caja', 'Dimensioni del collo', 'Dimensões da caixa', 'Dimensiuni bax', 'Dimenzije kutije', 'أبعاد الكرتون', 'מידות הקרטון'],
    'Prix unitaire HT (colis)': ['Unit price excl. VAT (carton)', 'Precio unitario sin IVA (caja)', 'Prezzo unitario IVA escl. (collo)', 'Preço unitário s/ IVA (caixa)', 'Preț unitar fără TVA (bax)', 'Jedinična cijena bez PDV-a (kutija)', 'سعر القطعة دون ضريبة (كرتون)', 'מחיר ליחידה ללא מע״מ (קרטון)'],
    '{n} € / pce': ['{n} € / pc', '{n} € / ud', '{n} € / pz', '{n} € / pç', '{n} € / buc.', '{n} € / kom', '{n} € / قطعة', '{n} € / יח׳'],
    'Prix palette HT': ['Pallet price excl. VAT', 'Precio palé sin IVA', 'Prezzo pallet IVA escl.', 'Preço palete s/ IVA', 'Preț palet fără TVA', 'Cijena palete bez PDV-a', 'سعر الطبلية دون ضريبة', 'מחיר משטח ללא מע״מ'],
    'Prix camion HT ({n} pal.)': ['Truck price excl. VAT ({n} pal.)', 'Precio camión sin IVA ({n} pal.)', 'Prezzo camion IVA escl. ({n} pal.)', 'Preço camião s/ IVA ({n} pal.)', 'Preț camion fără TVA ({n} pal.)', 'Cijena kamiona bez PDV-a ({n} pal.)', 'سعر الشاحنة دون ضريبة ({n} طبلية)', 'מחיר משאית ללא מע״מ ({n} משטחים)'],
    'Sur demande / pce': ['On request / pc', 'A consultar / ud', 'Su richiesta / pz', 'Sob consulta / pç', 'La cerere / buc.', 'Na upit / kom', 'عند الطلب / قطعة', 'לפי בקשה / יח׳'],
    'Marge magasin': ['Store margin', 'Margen tienda', 'Margine negozio', 'Margem loja', 'Marjă magazin', 'Marža trgovine', 'هامش المتجر', 'רווח לחנות'],
    'Stock disponible': ['Available stock', 'Stock disponible', 'Stock disponibile', 'Stock disponível', 'Stoc disponibil', 'Dostupne zalihe', 'المخزون المتاح', 'מלאי זמין'],
    '{n} pcs · {n} colis · {n} palettes': ['{n} pcs · {n} cartons · {n} pallets', '{n} uds · {n} cajas · {n} palés', '{n} pz · {n} colli · {n} pallet', '{n} pçs · {n} caixas · {n} paletes', '{n} buc. · {n} baxuri · {n} paleți', '{n} kom · {n} kutija · {n} paleta', '{n} قطعة · {n} كرتون · {n} طبلية', '{n} יח׳ · {n} קרטונים · {n} משטחים'],
    'Arrêté au {n}': ['As of {n}', 'A fecha de {n}', 'Al {n}', 'Em {n}', 'La data de {n}', 'Stanje {n}', 'بتاريخ {n}', 'נכון ל-{n}'],
    'Arrêté au {n} à {n}': ['As of {n} at {n}', 'A fecha de {n} a las {n}', 'Al {n} alle {n}', 'Em {n} às {n}', 'La {n}, ora {n}', 'Stanje {n} u {n}', 'بتاريخ {n} الساعة {n}', 'נכון ל-{n} בשעה {n}'],
    'Produit permanent': ['Core product', 'Producto permanente', 'Prodotto permanente', 'Produto permanente', 'Produs permanent', 'Stalni proizvod', 'منتج دائم', 'מוצר ליבה'],
    'Oui': ['Yes', 'Sí', 'Sì', 'Sim', 'Da', 'Da', 'نعم', 'כן'],
    'Non': ['No', 'No', 'No', 'Não', 'Nu', 'Ne', 'لا', 'לא'],
    'Documents': ['Documents', 'Documentos', 'Documenti', 'Documentos', 'Documente', 'Dokumenti', 'المستندات', 'מסמכים'],
    'Fiche produit': ['Product sheet', 'Ficha de producto', 'Scheda prodotto', 'Ficha de produto', 'Fișă produs', 'Opis proizvoda', 'بطاقة المنتج', 'דף מוצר'],
    'Ouvrir': ['Open', 'Abrir', 'Apri', 'Abrir', 'Deschide', 'Otvori', 'فتح', 'פתיחה'],
    'Dans le même rayon': ['In the same department', 'En la misma sección', 'Nello stesso reparto', 'Na mesma secção', 'În același raion', 'U istom odjelu', 'في القسم نفسه', 'באותה מחלקה'],
    "Fil d'Ariane": ['Breadcrumb', 'Ruta de navegación', 'Percorso', 'Navegação estrutural', 'Traseu de navigare', 'Navigacijski put', 'مسار التنقل', 'פירורי לחם'],
    'Média précédent': ['Previous image', 'Imagen anterior', 'Immagine precedente', 'Imagem anterior', 'Imaginea anterioară', 'Prethodna slika', 'الصورة السابقة', 'התמונה הקודמת'],
    'Média suivant': ['Next image', 'Imagen siguiente', 'Immagine successiva', 'Imagem seguinte', 'Imaginea următoare', 'Sljedeća slika', 'الصورة التالية', 'התמונה הבאה'],
    'Photos et vidéos': ['Photos and videos', 'Fotos y vídeos', 'Foto e video', 'Fotos e vídeos', 'Fotografii și videoclipuri', 'Fotografije i videozapisi', 'الصور ومقاطع الفيديو', 'תמונות וסרטונים'],
    'Photo {n}': ['Photo {n}', 'Foto {n}', 'Foto {n}', 'Foto {n}', 'Fotografia {n}', 'Fotografija {n}', 'الصورة {n}', 'תמונה {n}'],
    'Photo à venir': ['Photo coming soon', 'Foto próximamente', 'Foto in arrivo', 'Foto em breve', 'Fotografie în curând', 'Fotografija uskoro', 'الصورة قريباً', 'תמונה בקרוב'],
    "Cette référence n'est pas proposée actuellement. Votre commercial peut vous renseigner.": ['This product is not currently available. Your sales rep can help you.', 'Esta referencia no está disponible actualmente. Su comercial puede informarle.', 'Questo articolo non è attualmente disponibile. Il vostro commerciale può darvi informazioni.', 'Esta referência não está disponível de momento. O seu comercial pode informá-lo.', 'Acest produs nu este disponibil momentan. Agentul dvs. vă poate informa.', 'Ovaj proizvod trenutačno nije dostupan. Vaš komercijalist može vam pomoći.', 'هذا المنتج غير متوفر حالياً. يمكن لمندوبك إفادتك.', 'המוצר אינו זמין כרגע. הנציג שלכם ישמח לעזור.'],
    'Produit indisponible': ['Product unavailable', 'Producto no disponible', 'Prodotto non disponibile', 'Produto indisponível', 'Produs indisponibil', 'Proizvod nije dostupan', 'المنتج غير متوفر', 'המוצר אינו זמין'],
    'Recherche': ['Search', 'Búsqueda', 'Ricerca', 'Pesquisa', 'Căutare', 'Pretraga', 'البحث', 'חיפוש'],
    'Page introuvable': ['Page not found', 'Página no encontrada', 'Pagina non trovata', 'Página não encontrada', 'Pagina nu a fost găsită', 'Stranica nije pronađena', 'الصفحة غير موجودة', 'הדף לא נמצא'],
    "Retour à l'accueil": ['Back to home', 'Volver al inicio', 'Torna alla home', 'Voltar ao início', 'Înapoi acasă', 'Natrag na početnu', 'العودة إلى الرئيسية', 'חזרה לדף הבית'],

    // Arrivages
    '{n} produits attendus : en route ou commandés chez nos fournisseurs · mis à jour le {n} {mois} {n}. Réservez-les auprès de votre commercial.': ['{n} products expected: on the way or ordered from our suppliers · updated on {n} {mois} {n}. Reserve them with your sales rep.', '{n} productos previstos: en camino o pedidos a nuestros proveedores · actualizado el {n} {mois} {n}. Resérvelos con su comercial.', '{n} prodotti in arrivo: in viaggio o ordinati ai fornitori · aggiornato il {n} {mois} {n}. Prenotateli presso il vostro commerciale.', '{n} produtos previstos: a caminho ou encomendados aos fornecedores · atualizado a {n} {mois} {n}. Reserve-os junto do seu comercial.', '{n} produse așteptate: pe drum sau comandate la furnizori · actualizat la {n} {mois} {n}. Rezervați-le prin agentul dvs.', '{n} proizvoda u dolasku: na putu ili naručeno od dobavljača · ažurirano {n}. {mois} {n}. Rezervirajte ih kod komercijalista.', '{n} منتجاً منتظراً: في الطريق أو مطلوب من موردينا · حُدِّث في {n} {mois} {n}. احجزها لدى مندوبك.', '{n} מוצרים בדרך או בהזמנה מהספקים · עודכן ב-{n} {mois} {n}. שריינו אותם אצל הנציג.'],
    '{mois} {n}': ['{mois} {n}', '{mois} {n}', '{mois} {n}', '{mois} {n}', '{mois} {n}', '{mois} {n}', '{mois} {n}', '{mois} {n}'],
    'Arrivée imminente': ['Arriving any day', 'Llegada inminente', 'Arrivo imminente', 'Chegada iminente', 'Sosire iminentă', 'Uskoro stiže', 'وصول وشيك', 'מגיע בקרוב'],
    'En route · arrivée imminente · {n} pcs': ['On the way · arriving any day · {n} pcs', 'En camino · llegada inminente · {n} uds', 'In viaggio · arrivo imminente · {n} pz', 'A caminho · chegada iminente · {n} pçs', 'Pe drum · sosire iminentă · {n} buc.', 'Na putu · uskoro stiže · {n} kom', 'في الطريق · وصول وشيك · {n} قطعة', 'בדרך · מגיע בקרוב · {n} יח׳'],
    'En route · arrivée imminente': ['On the way · arriving any day', 'En camino · llegada inminente', 'In viaggio · arrivo imminente', 'A caminho · chegada iminente', 'Pe drum · sosire iminentă', 'Na putu · uskoro stiže', 'في الطريق · وصول وشيك', 'בדרך · מגיע בקרוב'],
    'Date à confirmer': ['Date to be confirmed', 'Fecha por confirmar', 'Data da confermare', 'Data a confirmar', 'Dată de confirmat', 'Datum će biti potvrđen', 'التاريخ قيد التأكيد', 'תאריך ייקבע'],
    'En route · arrivée {n} {mois} {n} · {n} pcs': ['On the way · arriving {n} {mois} {n} · {n} pcs', 'En camino · llegada {n} {mois} {n} · {n} uds', 'In viaggio · arrivo {n} {mois} {n} · {n} pz', 'A caminho · chegada {n} {mois} {n} · {n} pçs', 'Pe drum · sosire {n} {mois} {n} · {n} buc.', 'Na putu · dolazak {n}. {mois} {n} · {n} kom', 'في الطريق · الوصول {n} {mois} {n} · {n} قطعة', 'בדרך · הגעה {n} {mois} {n} · {n} יח׳'],
    'Commandé · arrivée {n} {mois} {n} · {n} pcs': ['Ordered · arriving {n} {mois} {n} · {n} pcs', 'Pedido · llegada {n} {mois} {n} · {n} uds', 'Ordinato · arrivo {n} {mois} {n} · {n} pz', 'Encomendado · chegada {n} {mois} {n} · {n} pçs', 'Comandat · sosire {n} {mois} {n} · {n} buc.', 'Naručeno · dolazak {n}. {mois} {n} · {n} kom', 'مطلوب · الوصول {n} {mois} {n} · {n} قطعة', 'הוזמן · הגעה {n} {mois} {n} · {n} יח׳'],
    'En route · date à confirmer · {n} pcs': ['On the way · date to be confirmed · {n} pcs', 'En camino · fecha por confirmar · {n} uds', 'In viaggio · data da confermare · {n} pz', 'A caminho · data a confirmar · {n} pçs', 'Pe drum · dată de confirmat · {n} buc.', 'Na putu · datum se potvrđuje · {n} kom', 'في الطريق · التاريخ قيد التأكيد · {n} قطعة', 'בדרך · תאריך ייקבע · {n} יח׳'],
    'Commandé · date à confirmer · {n} pcs': ['Ordered · date to be confirmed · {n} pcs', 'Pedido · fecha por confirmar · {n} uds', 'Ordinato · data da confermare · {n} pz', 'Encomendado · data a confirmar · {n} pçs', 'Comandat · dată de confirmat · {n} buc.', 'Naručeno · datum se potvrđuje · {n} kom', 'مطلوب · التاريخ قيد التأكيد · {n} قطعة', 'הוזמן · תאריך ייקבע · {n} יח׳'],
    'Voir les {n} produits de {x}': ['See the {n} products of {x}', 'Ver los {n} productos de {x}', 'Vedi i {n} prodotti di {x}', 'Ver os {n} produtos de {x}', 'Vezi cele {n} produse din {x}', 'Pogledaj {n} proizvoda: {x}', 'عرض {n} منتجات من {x}', 'לכל {n} המוצרים של {x}'],

    // Statistiques, réassort
    'Vos commandes des {n} derniers mois et nos conseils de réassort.': ['Your orders over the last {n} months and our restock advice.', 'Sus pedidos de los últimos {n} meses y nuestros consejos de reposición.', 'I vostri ordini degli ultimi {n} mesi e i nostri consigli di riassortimento.', 'As suas encomendas dos últimos {n} meses e os nossos conselhos de reposição.', 'Comenzile dvs. din ultimele {n} luni și sfaturile noastre de reaprovizionare.', 'Vaše narudžbe u zadnjih {n} mjeseci i naši savjeti za dopunu.', 'طلباتك خلال آخر {n} أشهر ونصائحنا لإعادة التزويد.', 'ההזמנות שלכם ב-{n} החודשים האחרונים והמלצות ההשלמה שלנו.'],
    'Données de démonstration : connectez-vous pour voir vos vraies commandes.': ['Demo data: sign in to see your real orders.', 'Datos de demostración: inicie sesión para ver sus pedidos reales.', 'Dati dimostrativi: accedete per vedere i vostri ordini reali.', 'Dados de demonstração: entre para ver as suas encomendas reais.', 'Date demonstrative: conectați-vă pentru comenzile reale.', 'Demo podaci: prijavite se za stvarne narudžbe.', 'بيانات تجريبية: سجّل الدخول لرؤية طلباتك الحقيقية.', 'נתוני הדגמה: התחברו כדי לראות את ההזמנות האמיתיות.'],
    "Commandes enregistrées dans l'ERP depuis le {n}.": ['Orders recorded in our system since {n}.', 'Pedidos registrados en el ERP desde el {n}.', 'Ordini registrati nel gestionale dal {n}.', 'Encomendas registadas no ERP desde {n}.', 'Comenzi înregistrate în ERP din {n}.', 'Narudžbe evidentirane u sustavu od {n}.', 'الطلبات المسجلة في النظام منذ {n}.', 'הזמנות שנרשמו במערכת מאז {n}.'],
    'Commandé sur {n} mois': ['Ordered over {n} months', 'Pedido en {n} meses', 'Ordinato in {n} mesi', 'Encomendado em {n} meses', 'Comandat în {n} luni', 'Naručeno u {n} mjeseci', 'المطلوب خلال {n} أشهر', 'הוזמן ב-{n} חודשים'],
    'HT, aux prix actuels': ['excl. VAT, at current prices', 'sin IVA, a precios actuales', 'IVA escl., ai prezzi attuali', 's/ IVA, aos preços atuais', 'fără TVA, la prețurile actuale', 'bez PDV-a, po trenutačnim cijenama', 'دون ضريبة، بالأسعار الحالية', 'ללא מע״מ, במחירים הנוכחיים'],
    'Commandes': ['Orders', 'Pedidos', 'Ordini', 'Encomendas', 'Comenzi', 'Narudžbe', 'الطلبات', 'הזמנות'],
    'sur {n} mois': ['over {n} months', 'en {n} meses', 'in {n} mesi', 'em {n} meses', 'în {n} luni', 'u {n} mjeseci', 'خلال {n} أشهر', 'ב-{n} חודשים'],
    'Commande moyenne': ['Average order', 'Pedido medio', 'Ordine medio', 'Encomenda média', 'Comandă medie', 'Prosječna narudžba', 'متوسط الطلب', 'הזמנה ממוצעת'],
    'HT': ['excl. VAT', 'sin IVA', 'IVA escl.', 's/ IVA', 'fără TVA', 'bez PDV-a', 'دون ضريبة', 'ללא מע״מ'],
    'Dernière commande': ['Last order', 'Último pedido', 'Ultimo ordine', 'Última encomenda', 'Ultima comandă', 'Zadnja narudžba', 'آخر طلب', 'ההזמנה האחרונה'],
    'il y a {n} jours': ['{n} days ago', 'hace {n} días', '{n} giorni fa', 'há {n} dias', 'acum {n} zile', 'prije {n} dana', 'قبل {n} أيام', 'לפני {n} ימים'],
    'Montant commandé par mois': ['Amount ordered per month', 'Importe pedido por mes', 'Importo ordinato al mese', 'Montante encomendado por mês', 'Valoare comandată pe lună', 'Naručeni iznos po mjesecu', 'المبلغ المطلوب شهرياً', 'סכום הזמנות לפי חודש'],
    'Voir les données': ['View the data', 'Ver los datos', 'Vedi i dati', 'Ver os dados', 'Vezi datele', 'Prikaži podatke', 'عرض البيانات', 'הצגת הנתונים'],
    'Mois': ['Month', 'Mes', 'Mese', 'Mês', 'Lună', 'Mjesec', 'الشهر', 'חודש'],
    'Montant HT': ['Amount excl. VAT', 'Importe sin IVA', 'Importo IVA escl.', 'Montante s/ IVA', 'Valoare fără TVA', 'Iznos bez PDV-a', 'المبلغ دون ضريبة', 'סכום ללא מע״מ'],
    'Conseil de réassort': ['Restock advice', 'Consejo de reposición', 'Consiglio di riassortimento', 'Conselho de reposição', 'Sfat de reaprovizionare', 'Savjet za dopunu', 'نصيحة إعادة التزويد', 'המלצת השלמה'],
    'Ajouter les {n} suggestions': ['Add the {n} suggestions', 'Añadir las {n} sugerencias', 'Aggiungi i {n} suggerimenti', 'Adicionar as {n} sugestões', 'Adaugă cele {n} sugestii', 'Dodaj {n} prijedloga', 'إضافة {n} اقتراحات', 'הוספת {n} ההצעות'],
    'À commander': ['To order', 'Por pedir', 'Da ordinare', 'A encomendar', 'De comandat', 'Za naručiti', 'للطلب', 'להזמנה'],
    'À prévoir': ['Plan ahead', 'Prever', 'Da prevedere', 'A prever', 'De planificat', 'Planirati', 'للتخطيط', 'לתכנון'],
    'Stock suffisant': ['Enough stock', 'Stock suficiente', 'Stock sufficiente', 'Stock suficiente', 'Stoc suficient', 'Dovoljno zaliha', 'مخزون كافٍ', 'מלאי מספיק'],
    'stock estimé : épuisé': ['estimated stock: sold out', 'stock estimado: agotado', 'stock stimato: esaurito', 'stock estimado: esgotado', 'stoc estimat: epuizat', 'procijenjena zaliha: rasprodano', 'المخزون المقدَّر: نفد', 'מלאי משוער: אזל'],
    'stock estimé : ≈ {n} jours': ['estimated stock: ≈ {n} days', 'stock estimado: ≈ {n} días', 'stock stimato: ≈ {n} giorni', 'stock estimado: ≈ {n} dias', 'stoc estimat: ≈ {n} zile', 'procijenjena zaliha: ≈ {n} dana', 'المخزون المقدَّر: ≈ {n} يوماً', 'מלאי משוער: ≈ {n} ימים'],
    'Mes dernières commandes': ['My latest orders', 'Mis últimos pedidos', 'I miei ultimi ordini', 'As minhas últimas encomendas', 'Ultimele mele comenzi', 'Moje zadnje narudžbe', 'آخر طلباتي', 'ההזמנות האחרונות שלי'],
    'Date': ['Date', 'Fecha', 'Data', 'Data', 'Data', 'Datum', 'التاريخ', 'תאריך'],
    'Commande': ['Order', 'Pedido', 'Ordine', 'Encomenda', 'Comandă', 'Narudžba', 'الطلب', 'הזמנה'],
    'Contenu': ['Contents', 'Contenido', 'Contenuto', 'Conteúdo', 'Conținut', 'Sadržaj', 'المحتوى', 'תוכן'],
    'Recommander': ['Reorder', 'Volver a pedir', 'Riordina', 'Reencomendar', 'Recomandă', 'Naruči ponovno', 'إعادة الطلب', 'הזמנה חוזרת'],
    'Vos produits habituels, prêts à recommander en un geste.': ['Your usual products, ready to reorder in one click.', 'Sus productos habituales, listos para volver a pedir en un clic.', 'I vostri prodotti abituali, pronti da riordinare con un gesto.', 'Os seus produtos habituais, prontos a reencomendar num gesto.', 'Produsele dvs. obișnuite, gata de recomandat dintr-un clic.', 'Vaši uobičajeni proizvodi, spremni za ponovnu narudžbu jednim klikom.', 'منتجاتك المعتادة، جاهزة لإعادة الطلب بنقرة واحدة.', 'המוצרים הקבועים שלכם, מוכנים להזמנה חוזרת בלחיצה.'],
    'Ma dernière commande': ['My last order', 'Mi último pedido', 'Il mio ultimo ordine', 'A minha última encomenda', 'Ultima mea comandă', 'Moja zadnja narudžba', 'طلبي الأخير', 'ההזמנה האחרונה שלי'],
    '— {n} références': ['— {n} products', '— {n} referencias', '— {n} referenze', '— {n} referências', '— {n} produse', '— {n} proizvoda', '— {n} منتجات', '— {n} מוצרים'],
    'Tout recommander': ['Reorder all', 'Volver a pedir todo', 'Riordina tutto', 'Reencomendar tudo', 'Recomandă tot', 'Naruči sve ponovno', 'إعادة طلب الكل', 'הזמנה חוזרת של הכול'],

    // Piloter mon activité (principaux libellés)
    'produits suivis': ['products tracked', 'productos seguidos', 'prodotti seguiti', 'produtos seguidos', 'produse urmărite', 'praćenih proizvoda', 'منتجات متابَعة', 'מוצרים במעקב'],
    'à recommander': ['to reorder', 'por volver a pedir', 'da riordinare', 'a reencomendar', 'de recomandat', 'za ponovnu narudžbu', 'لإعادة الطلب', 'להזמנה חוזרת'],
    'À recommander': ['To reorder', 'Por volver a pedir', 'Da riordinare', 'A reencomendar', 'De recomandat', 'Za ponovnu narudžbu', 'لإعادة الطلب', 'להזמנה חוזרת'],
    'alertes retour en stock': ['back-in-stock alerts', 'alertas de reposición', 'avvisi di disponibilità', 'alertas de reposição', 'alerte de revenire în stoc', 'obavijesti o dostupnosti', 'تنبيهات عودة المخزون', 'התראות חזרה למלאי'],
    'forecast annuel HT': ['annual forecast excl. VAT', 'previsión anual sin IVA', 'previsione annua IVA escl.', 'previsão anual s/ IVA', 'prognoză anuală fără TVA', 'godišnja prognoza bez PDV-a', 'التوقعات السنوية دون ضريبة', 'תחזית שנתית ללא מע״מ'],
    'Tous · {n}': ['All · {n}', 'Todos · {n}', 'Tutti · {n}', 'Todos · {n}', 'Toate · {n}', 'Svi · {n}', 'الكل · {n}', 'הכול · {n}'],
    '📌 Permanents · {n}': ['📌 Core · {n}', '📌 Permanentes · {n}', '📌 Permanenti · {n}', '📌 Permanentes · {n}', '📌 Permanente · {n}', '📌 Stalni · {n}', '📌 دائمة · {n}', '📌 ליבה · {n}'],
    'À recommander · {n}': ['To reorder · {n}', 'Por pedir · {n}', 'Da riordinare · {n}', 'A reencomendar · {n}', 'De recomandat · {n}', 'Za naručiti · {n}', 'لإعادة الطلب · {n}', 'להזמנה חוזרת · {n}'],
    '🔔 Alertes · {n}': ['🔔 Alerts · {n}', '🔔 Alertas · {n}', '🔔 Avvisi · {n}', '🔔 Alertas · {n}', '🔔 Alerte · {n}', '🔔 Obavijesti · {n}', '🔔 التنبيهات · {n}', '🔔 התראות · {n}'],
    '🛒 Mettre au panier ce qui est à recommander': ['🛒 Add everything to reorder to the cart', '🛒 Añadir a la cesta lo que hay que pedir', '🛒 Metti nel carrello ciò che va riordinato', '🛒 Pôr no carrinho o que é para reencomendar', '🛒 Pune în coș ce trebuie recomandat', '🛒 Stavi u košaricu sve za ponovnu narudžbu', '🛒 أضف إلى السلة ما يجب إعادة طلبه', '🛒 הוספה לעגלה של כל מה שצריך להזמין'],
    '⬇ Excel / PDF': ['⬇ Excel / PDF', '⬇ Excel / PDF', '⬇ Excel / PDF', '⬇ Excel / PDF', '⬇ Excel / PDF', '⬇ Excel / PDF', '⬇ Excel / PDF', '⬇ Excel / PDF'],
    '⬆ Importer': ['⬆ Import', '⬆ Importar', '⬆ Importa', '⬆ Importar', '⬆ Importă', '⬆ Uvezi', '⬆ استيراد', '⬆ ייבוא'],
    '🧾 Mes sorties de caisse': ['🧾 My till sales', '🧾 Mis ventas de caja', '🧾 Le mie vendite di cassa', '🧾 As minhas vendas de caixa', '🧾 Vânzările mele de casă', '🧾 Moja prodaja na blagajni', '🧾 مبيعات نقطة البيع', '🧾 מכירות הקופה שלי'],
    '⬆ Déposer un export de caisse': ['⬆ Upload a till export', '⬆ Subir una exportación de caja', '⬆ Carica un export di cassa', '⬆ Carregar uma exportação de caixa', '⬆ Încarcă un export de casă', '⬆ Učitaj izvoz blagajne', '⬆ رفع ملف مبيعات', '⬆ העלאת ייצוא קופה'],
    'Mon logiciel de caisse': ['My till software', 'Mi software de caja', 'Il mio software di cassa', 'O meu software de caixa', 'Programul meu de casă', 'Moj blagajnički program', 'برنامج نقطة البيع', 'תוכנת הקופה שלי'],
    'Connecter ma caisse': ['Connect my till', 'Conectar mi caja', 'Collega la mia cassa', 'Ligar a minha caixa', 'Conectează casa', 'Poveži blagajnu', 'ربط نقطة البيع', 'חיבור הקופה'],
    'Pas de clé API ?': ['No API key?', '¿Sin clave API?', 'Nessuna chiave API?', 'Sem chave API?', 'Nu aveți cheie API?', 'Nemate API ključ?', 'لا يوجد مفتاح API؟', 'אין מפתח API?'],
    '📌 Permanent': ['📌 Core', '📌 Permanente', '📌 Permanente', '📌 Permanente', '📌 Permanent', '📌 Stalni', '📌 دائم', '📌 ליבה'],
    '🔔 Alerte stock': ['🔔 Stock alert', '🔔 Alerta stock', '🔔 Avviso stock', '🔔 Alerta stock', '🔔 Alertă stoc', '🔔 Obavijest o zalihi', '🔔 تنبيه المخزون', '🔔 התראת מלאי'],
    'Par commande': ['Per order', 'Por pedido', 'Per ordine', 'Por encomenda', 'Pe comandă', 'Po narudžbi', 'لكل طلب', 'להזמנה'],
    '{n} colis': ['{n} cartons', '{n} cajas', '{n} colli', '{n} caixas', '{n} baxuri', '{n} kutija', '{n} كرتون', '{n} קרטונים'],
    'Commande tous les': ['Orders every', 'Pide cada', 'Ordina ogni', 'Encomenda a cada', 'Comandă la fiecare', 'Naručuje svakih', 'يطلب كل', 'מזמין כל'],
    '{n} mois': ['{n} months', '{n} meses', '{n} mesi', '{n} meses', '{n} luni', '{n} mjeseci', '{n} أشهر', '{n} חודשים'],
    'Forecast / an': ['Forecast / year', 'Previsión / año', 'Previsione / anno', 'Previsão / ano', 'Prognoză / an', 'Prognoza / godina', 'التوقعات / سنة', 'תחזית / שנה'],
    'à définir': ['to be set', 'por definir', 'da definire', 'a definir', 'de definit', 'odrediti', 'يُحدَّد', 'להגדרה'],
    'Stock magasin': ['Store stock', 'Stock tienda', 'Stock negozio', 'Stock loja', 'Stoc magazin', 'Zaliha trgovine', 'مخزون المتجر', 'מלאי בחנות'],
    'à saisir': ['to enter', 'por introducir', 'da inserire', 'a introduzir', 'de introdus', 'upisati', 'للإدخال', 'להזנה'],
    'Ventes': ['Sales', 'Ventas', 'Vendite', 'Vendas', 'Vânzări', 'Prodaja', 'المبيعات', 'מכירות'],
    'pas de caisse': ['no till', 'sin caja', 'nessuna cassa', 'sem caixa', 'fără casă', 'nema blagajne', 'لا توجد نقطة بيع', 'אין קופה'],
    'Détails': ['Details', 'Detalles', 'Dettagli', 'Detalhes', 'Detalii', 'Pojedinosti', 'التفاصيل', 'פרטים'],
    '⚙ Réglages': ['⚙ Settings', '⚙ Ajustes', '⚙ Impostazioni', '⚙ Definições', '⚙ Setări', '⚙ Postavke', '⚙ الإعدادات', '⚙ הגדרות'],
    'Retirer de mon référencement': ['Remove from my range', 'Quitar de mi surtido', 'Togli dal mio assortimento', 'Retirar do meu sortido', 'Scoate din sortimentul meu', 'Ukloni iz asortimana', 'إزالة من تشكيلتي', 'הסרה מהמבחר שלי'],
    'Chaque semaine': ['Every week', 'Cada semana', 'Ogni settimana', 'Todas as semanas', 'Săptămânal', 'Svaki tjedan', 'كل أسبوع', 'כל שבוע'],
    'Chaque mois': ['Every month', 'Cada mes', 'Ogni mese', 'Todos os meses', 'Lunar', 'Svaki mjesec', 'كل شهر', 'כל חודש'],
    'Chaque trimestre': ['Every quarter', 'Cada trimestre', 'Ogni trimestre', 'Todos os trimestres', 'Trimestrial', 'Svako tromjesečje', 'كل ثلاثة أشهر', 'כל רבעון'],
    'Chaque semestre': ['Every six months', 'Cada semestre', 'Ogni semestre', 'Todos os semestres', 'Semestrial', 'Svakih šest mjeseci', 'كل ستة أشهر', 'כל חצי שנה'],
    'Une fois par an': ['Once a year', 'Una vez al año', 'Una volta l\'anno', 'Uma vez por ano', 'O dată pe an', 'Jednom godišnje', 'مرة في السنة', 'פעם בשנה'],

    // Espace client, import / export
    'Espace client': ['Customer area', 'Área de cliente', 'Area clienti', 'Área de cliente', 'Cont client', 'Korisnički prostor', 'حساب العميل', 'אזור לקוח'],
    'N° client': ['Customer no.', 'N.º de cliente', 'N. cliente', 'N.º de cliente', 'Nr. client', 'Broj kupca', 'رقم العميل', 'מס׳ לקוח'],
    'Connecté avec': ['Signed in as', 'Conectado con', 'Connesso con', 'Ligado com', 'Conectat cu', 'Prijavljeni kao', 'متصل بـ', 'מחובר כ-'],
    'Conditions': ['Terms', 'Condiciones', 'Condizioni', 'Condições', 'Condiții', 'Uvjeti', 'الشروط', 'תנאים'],
    'Vos prix colis & palette HT': ['Your carton & pallet prices excl. VAT', 'Sus precios por caja y palé sin IVA', 'I vostri prezzi a collo e pallet IVA escl.', 'Os seus preços à caixa e palete s/ IVA', 'Prețurile dvs. la bax și palet fără TVA', 'Vaše cijene po kutiji i paleti bez PDV-a', 'أسعارك للكرتون والطبلية دون ضريبة', 'מחירי הקרטון והמשטח שלכם ללא מע״מ'],
    'Mise à jour du stock': ['Stock update', 'Actualización del stock', 'Aggiornamento stock', 'Atualização do stock', 'Actualizarea stocului', 'Ažuriranje zaliha', 'تحديث المخزون', 'עדכון מלאי'],
    'Chaque soir à {n} h': ['Every evening at {n}:00', 'Cada noche a las {n} h', 'Ogni sera alle {n}', 'Todas as noites às {n} h', 'În fiecare seară la ora {n}', 'Svake večeri u {n} h', 'كل مساء الساعة {n}', 'בכל ערב בשעה {n}'],
    'Se déconnecter': ['Sign out', 'Cerrar sesión', 'Esci', 'Terminar sessão', 'Deconectare', 'Odjava', 'تسجيل الخروج', 'התנתקות'],
    'Exporter un rayon': ['Export a department', 'Exportar una sección', 'Esporta un reparto', 'Exportar uma secção', 'Exportă un raion', 'Izvezi odjel', 'تصدير قسم', 'ייצוא מחלקה'],
    'Les arrivages': ['Incoming shipments', 'Las llegadas', 'Gli arrivi', 'As chegadas', 'Sosirile', 'Dolasci', 'الواردات', 'המשלוחים בדרך'],
    'Télécharger (Excel ou PDF)': ['Download (Excel or PDF)', 'Descargar (Excel o PDF)', 'Scarica (Excel o PDF)', 'Descarregar (Excel ou PDF)', 'Descarcă (Excel sau PDF)', 'Preuzmi (Excel ili PDF)', 'تنزيل (Excel أو PDF)', 'הורדה (Excel או PDF)'],
    'Exporter mon panier': ['Export my cart', 'Exportar mi cesta', 'Esporta il mio carrello', 'Exportar o meu carrinho', 'Exportă coșul meu', 'Izvezi košaricu', 'تصدير سلتي', 'ייצוא העגלה שלי'],
    'Télécharger le panier': ['Download the cart', 'Descargar la cesta', 'Scarica il carrello', 'Descarregar o carrinho', 'Descarcă coșul', 'Preuzmi košaricu', 'تنزيل السلة', 'הורדת העגלה'],
    'Importer une commande': ['Import an order', 'Importar un pedido', 'Importa un ordine', 'Importar uma encomenda', 'Importă o comandă', 'Uvezi narudžbu', 'استيراد طلب', 'ייבוא הזמנה'],
    'Ajouter au panier': ['Add to cart', 'Añadir a la cesta', 'Aggiungi al carrello', 'Adicionar ao carrinho', 'Adaugă în coș', 'Dodaj u košaricu', 'أضف إلى السلة', 'הוספה לעגלה'],
    'Choisir un fichier': ['Choose a file', 'Elegir un archivo', 'Scegli un file', 'Escolher um ficheiro', 'Alege un fișier', 'Odaberi datoteku', 'اختر ملفاً', 'בחירת קובץ'],
    'Vos références': ['Your references', 'Sus referencias', 'I vostri codici', 'As suas referências', 'Referințele dvs.', 'Vaše šifre', 'مراجعك', 'המק״טים שלכם'],

    // Panier
    'Au colis': ['By the carton', 'Por caja', 'A collo', 'À caixa', 'La bax', 'Po kutiji', 'بالكرتون', 'בקרטון'],
    'Retirer': ['Remove', 'Quitar', 'Rimuovi', 'Retirar', 'Elimină', 'Ukloni', 'إزالة', 'הסרה'],
    '{n} colis × {n} pcs × {n} €': ['{n} cartons × {n} pcs × {n} €', '{n} cajas × {n} uds × {n} €', '{n} colli × {n} pz × {n} €', '{n} caixas × {n} pçs × {n} €', '{n} baxuri × {n} buc. × {n} €', '{n} kutija × {n} kom × {n} €', '{n} كرتون × {n} قطعة × {n} €', '{n} קרטונים × {n} יח׳ × {n} €'],
    '{n} colis · {x}': ['{n} cartons · {x}', '{n} cajas · {x}', '{n} colli · {x}', '{n} caixas · {x}', '{n} baxuri · {x}', '{n} kutija · {x}', '{n} كرتون · {x}', '{n} קרטונים · {x}'],

    // Modes d'achat
    'Stock Trade Pal : achat à la palette sur le stock France uniquement. Produits en rupture palette masqués.': ['Stock Trade Pal: pallet purchases from our French stock only. Products out of stock by the pallet are hidden.', 'Stock Trade Pal: compra por palé del stock de Francia únicamente. Productos sin palé ocultos.', 'Stock Trade Pal: acquisto a pallet solo dallo stock Francia. Prodotti esauriti a pallet nascosti.', 'Stock Trade Pal: compra à palete apenas do stock em França. Produtos sem palete ocultos.', 'Stock Trade Pal: cumpărare la palet doar din stocul din Franța. Produsele fără palet sunt ascunse.', 'Stock Trade Pal: kupnja po paleti samo sa zalihe u Francuskoj. Proizvodi bez palete skriveni.', 'Stock Trade Pal: الشراء بالمنصة من مخزون فرنسا فقط. المنتجات غير المتوفرة بالمنصة مخفية.', 'Stock Trade Pal: רכישה במשטח ממלאי צרפת בלבד. מוצרים שאזלו במשטח מוסתרים.'],
    'Palette · stock France': ['Pallet · French stock', 'Palé · stock Francia', 'Pallet · stock Francia', 'Palete · stock França', 'Palet · stoc Franța', 'Paleta · zaliha Francuska', 'منصة · مخزون فرنسا', 'משטח · מלאי צרפת'],
    "CIF Trade Pal : précommande à la palette, fabrication en Asie, livraison en {n} à {n} mois. Minimum 1 conteneur 40' HC par port de départ.": ["CIF Trade Pal: pallet pre-order, made in Asia, delivery in {n} to {n} months. Minimum 1 × 40' HC container per port.", "CIF Trade Pal: prepedido por palé, fabricado en Asia, entrega en {n} a {n} meses. Mínimo 1 contenedor 40' HC por puerto.", "CIF Trade Pal: preordine a pallet, prodotto in Asia, consegna in {n}-{n} mesi. Minimo 1 container 40' HC per porto.", "CIF Trade Pal: pré-encomenda à palete, fabrico na Ásia, entrega em {n} a {n} meses. Mínimo 1 contentor 40' HC por porto.", "CIF Trade Pal: precomandă la palet, fabricat în Asia, livrare în {n}–{n} luni. Minim 1 container 40' HC per port.", "CIF Trade Pal: prednarudžba po paleti, proizvodnja u Aziji, isporuka za {n} do {n} mjeseci. Najmanje 1 kontejner 40' HC po luci.", "CIF Trade Pal: طلب مسبق بالمنصة، تصنيع في آسيا، التسليم خلال {n} إلى {n} أشهر. حد أدنى حاوية 40' HC لكل ميناء.", "CIF Trade Pal: הזמנה מוקדמת במשטח, ייצור באסיה, אספקה תוך {n} עד {n} חודשים. מינימום מכולת 40' HC לכל נמל."],
    'pal.': ['pal.', 'pal.', 'pal.', 'pal.', 'pal.', 'pal.', 'طبلية', 'משטחים'],
    'Mode Trade Pal': ['Trade Pal mode', 'Modo Trade Pal', 'Modalità Trade Pal', 'Modo Trade Pal', 'Mod Trade Pal', 'Način Trade Pal', 'وضع Trade Pal', 'מצב Trade Pal'],
    'Camion complet ({n} palettes)': ['Full truck ({n} pallets)', 'Camión completo ({n} palés)', 'Camion completo ({n} pallet)', 'Camião completo ({n} paletes)', 'Camion complet ({n} paleți)', 'Cijeli kamion ({n} paleta)', 'شاحنة كاملة ({n} طبلية)', 'משאית מלאה ({n} משטחים)'],
    'FOB : prix en dollars US au départ du port, produits hors stock compris. MOQ : {n} conteneur complet par port de départ.': ['FOB: prices in US dollars from the port of departure, including products not in stock. MOQ: {n} full container per port of departure.', 'FOB: precios en dólares EE. UU. desde el puerto de salida, incluidos productos sin stock. MOQ: {n} contenedor completo por puerto de salida.', 'FOB: prezzi in dollari USA dal porto di partenza, inclusi i prodotti non a stock. MOQ: {n} container completo per porto di partenza.', 'FOB: preços em dólares americanos à saída do porto, incluindo produtos sem stock. MOQ: {n} contentor completo por porto de partida.', 'FOB: prețuri în dolari SUA de la portul de plecare, inclusiv produse fără stoc. MOQ: {n} container complet per port de plecare.', 'FOB: cijene u američkim dolarima iz luke polaska, uključujući proizvode koji nisu na zalihi. MOQ: {n} puni kontejner po luci polaska.', 'FOB: الأسعار بالدولار الأمريكي من ميناء الشحن، وتشمل المنتجات غير المتوفرة. الحد الأدنى: {n} حاوية كاملة لكل ميناء.', 'FOB: מחירים בדולר ארה״ב מנמל היציאה, כולל מוצרים שאינם במלאי. כמות מינימום: {n} מכולה מלאה לכל נמל יציאה.'],
    'Tous les ports': ['All ports', 'Todos los puertos', 'Tutti i porti', 'Todos os portos', 'Toate porturile', 'Sve luke', 'جميع الموانئ', 'כל הנמלים'],
    'Port à confirmer': ['Port to be confirmed', 'Puerto por confirmar', 'Porto da confermare', 'Porto a confirmar', 'Port de confirmat', 'Luka će biti potvrđena', 'الميناء قيد التأكيد', 'נמל ייקבע'],
    'Uniquement en FOB': ['FOB only', 'Solo en FOB', 'Solo FOB', 'Apenas em FOB', 'Doar FOB', 'Samo FOB', 'FOB فقط', 'FOB בלבד'],
    'Compléter le conteneur': ['Fill the container', 'Completar el contenedor', 'Completa il container', 'Completar o contentor', 'Completează containerul', 'Popuni kontejner', 'إكمال الحاوية', 'השלמת המכולה'],
    'Carton de {n} pièces': ['Carton of {n} pieces', 'Caja de {n} unidades', 'Cartone da {n} pezzi', 'Caixa de {n} peças', 'Bax de {n} bucăți', 'Kutija od {n} komada', 'كرتون من {n} قطعة', 'קרטון של {n} יחידות'],
    'Conteneurs FOB': ['FOB containers', 'Contenedores FOB', 'Container FOB', 'Contentores FOB', 'Containere FOB', 'FOB kontejneri', 'حاويات FOB', 'מכולות FOB'],
    'Aucun conteneur': ['No container', 'Ningún contenedor', 'Nessun container', 'Nenhum contentor', 'Niciun container', 'Nema kontejnera', 'لا توجد حاوية', 'אין מכולה'],
    'Mode FOB': ['FOB mode', 'Modo FOB', 'Modalità FOB', 'Modo FOB', 'Mod FOB', 'Način FOB', 'وضع FOB', 'מצב FOB'],
    'Prix FOB par pièce': ['FOB price per piece', 'Precio FOB por unidad', 'Prezzo FOB al pezzo', 'Preço FOB por peça', 'Preț FOB pe bucată', 'FOB cijena po komadu', 'سعر FOB للقطعة', 'מחיר FOB ליחידה'],
    'Ajouter {n} cartons — {x}': ['Add {n} cartons — {x}', 'Añadir {n} cajas — {x}', 'Aggiungi {n} cartoni — {x}', 'Adicionar {n} caixas — {x}', 'Adaugă {n} baxuri — {x}', 'Dodaj {n} kutija — {x}', 'إضافة {n} كراتين — {x}', 'הוספת {n} קרטונים — {x}'],
    'Retirer {n} cartons (sous le MOQ, la référence est retirée) — {x}': ['Remove {n} cartons (below MOQ the product is removed) — {x}', 'Quitar {n} cajas (por debajo del MOQ se quita la referencia) — {x}', 'Togli {n} cartoni (sotto il MOQ il codice viene rimosso) — {x}', 'Retirar {n} caixas (abaixo do MOQ a referência é retirada) — {x}', 'Scoate {n} baxuri (sub MOQ produsul este eliminat) — {x}', 'Ukloni {n} kutija (ispod MOQ-a proizvod se uklanja) — {x}', 'إزالة {n} كراتين (تحت الحد الأدنى يُزال المنتج) — {x}', 'הסרת {n} קרטונים (מתחת למינימום המוצר יוסר) — {x}'],

    // Messages divers
    'Prix réservés aux clients connectés': ['Prices reserved for signed-in customers', 'Precios reservados a clientes conectados', 'Prezzi riservati ai clienti connessi', 'Preços reservados a clientes ligados', 'Prețuri rezervate clienților conectați', 'Cijene samo za prijavljene kupce', 'الأسعار مخصصة للعملاء المسجلين', 'המחירים שמורים ללקוחות מחוברים'],
    'Sur demande': ['On request', 'A consultar', 'Su richiesta', 'Sob consulta', 'La cerere', 'Na upit', 'عند الطلب', 'לפי בקשה']
  };

  const MOIS_FR = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
  const MOIS_FR_COURT = ['janv', 'févr', 'mars', 'avr', 'mai', 'juin', 'juil', 'août', 'sept', 'oct', 'nov', 'déc'];

  /* ---------- Langue courante ---------- */
  let langue = 'fr';
  try { langue = localStorage.getItem('jonas-langue') || ''; } catch { langue = ''; }
  if (!LANGUES.some(l => l.code === langue)) {
    const nav = (navigator.language || 'fr').slice(0, 2).toLowerCase();
    langue = LANGUES.some(l => l.code === nav) ? nav : 'fr';
  }
  let indice = ORDRE.indexOf(langue);
  let nomsMois = null; // [longs, courts] dans la langue courante

  const exacts = new Map(); const motifs = [];
  const echapper = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const MOTIF_MOIS = '(' + [...MOIS_FR, ...MOIS_FR_COURT].sort((a, b) => b.length - a.length).map(echapper).join('|') + ')\\.?';
  Object.entries(D).forEach(([cle, trad]) => {
    if (!cle.includes('{')) { exacts.set(cle, trad); return; }
    const noms = [];
    const re = echapper(cle).replace(/\\\{(n|x|mois|r|e|p)\\\}/g, (_, nom) => {
      noms.push(nom);
      return { n: '(\\d[\\d\\s\\u202f\\u00a0,.:/h]*\\d|\\d)', x: '(.+)', p: '(.+)', mois: MOTIF_MOIS, r: '(\\S+)', e: '(\\d+)' }[nom];
    });
    motifs.push({ re: new RegExp('^' + re + '$'), noms, trad });
  });

  function traduireMois(m) {
    const base = m.replace(/\.$/, '');
    let i = MOIS_FR.indexOf(base), court = false;
    if (i < 0) { i = MOIS_FR_COURT.indexOf(base); court = true; }
    if (i < 0 || !nomsMois) return m;
    return nomsMois[court ? 1 : 0][i];
  }

  /** Traductions ajoutées par le site (sous-catégories…), par langue : { langue: Map(fr → trad) } */
  const ajouts = {};
  function ajouter(code, dico) {
    const m = ajouts[code] = ajouts[code] || new Map();
    Object.entries(dico || {}).forEach(([fr, tr]) => { if (tr) m.set(fr, tr); });
    if (code === langue) appliquerDocument();
  }

  /** Traduit un texte français (déjà normalisé) dans la langue courante ; null si inconnu. */
  function traduire(texte) {
    if (indice < 0) return null;
    const a = ajouts[langue]?.get(texte);
    if (a) return a;
    const t = exacts.get(texte);
    if (t) return t[indice] || null;
    for (const m of motifs) {
      const r = m.re.exec(texte);
      if (!r) continue;
      const modele = m.trad[indice];
      if (!modele) return null;
      const valeurs = {}; m.noms.forEach((nom, k) => { (valeurs[nom] = valeurs[nom] || []).push(r[k + 1]); });
      const curseurs = {};
      return modele.replace(/\{(n|x|mois|r|e|p)\}/g, (_, nom) => {
        const i = curseurs[nom] = (curseurs[nom] ?? -1) + 1;
        const v = (valeurs[nom] || [])[i] ?? '';
        return nom === 'mois' ? traduireMois(v) : v;
      });
    }
    return null;
  }

  /* ---------- Application au document ---------- */
  const origTexte = new WeakMap();   // nœud texte → texte français d'origine
  const origAttr = new WeakMap();    // élément → { attribut: texte français }
  const ATTRS = ['placeholder', 'aria-label', 'title'];
  const EXCLUS = 'script,style,textarea,input,.bo-main,.bo-side,[data-i18n-non],.card__name,.pdp__desc,.chat__body';
  let actif = false;

  function traiterTexte(n) {
    const p = n.parentElement;
    if (!p || p.closest(EXCLUS)) return;
    let fr = origTexte.get(n);
    const actuel = n.nodeValue;
    // Le texte a été changé par le site (nouveau rendu) : on repart de ce nouveau texte
    if (fr == null || (actuel !== fr.vu)) { fr = { src: actuel, vu: actuel }; origTexte.set(n, fr); }
    const norme = fr.src.replace(/\s+/g, ' ').trim();
    if (!norme || !/[A-Za-zÀ-ÿ]/.test(norme)) return;
    let sortie = fr.src;
    if (langue !== 'fr') {
      const t = traduire(norme);
      if (t != null) { const debut = fr.src.match(/^\s*/)[0], fin = fr.src.match(/\s*$/)[0]; sortie = debut + t + fin; }
    }
    if (sortie !== actuel) { n.nodeValue = sortie; }
    fr.vu = sortie;
  }
  function traiterElement(el) {
    if (el.closest && el.closest('.bo-main,.bo-side,[data-i18n-non]')) return;
    let o = origAttr.get(el);
    ATTRS.forEach(a => {
      if (!el.hasAttribute(a)) return;
      const v = el.getAttribute(a);
      o = o || {}; origAttr.set(el, o);
      if (!o[a] || (v !== o[a].vu)) o[a] = { src: v, vu: v };
      const t = langue === 'fr' ? null : traduire(o[a].src.replace(/\s+/g, ' ').trim());
      const sortie = t ?? o[a].src;
      if (sortie !== v) el.setAttribute(a, sortie);
      o[a].vu = sortie;
    });
  }
  function parcourir(racine) {
    if (!racine) return;
    if (racine.nodeType === 3) { traiterTexte(racine); return; }
    if (racine.nodeType !== 1) return;
    traiterElement(racine);
    const w = document.createTreeWalker(racine, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
    let n; while ((n = w.nextNode())) { if (n.nodeType === 3) traiterTexte(n); else traiterElement(n); }
  }

  let enAttente = new Set(), programme = false;
  const observateur = new MutationObserver(muts => {
    if (!actif) return;
    muts.forEach(m => {
      if (m.type === 'characterData') enAttente.add(m.target);
      else if (m.type === 'attributes') enAttente.add(m.target);
      else m.addedNodes.forEach(x => enAttente.add(x));
    });
    if (!programme) { programme = true; queueMicrotask(() => { programme = false; const l = enAttente; enAttente = new Set(); observateur.disconnect(); l.forEach(parcourir); brancher(); }); }
  });
  function brancher() { observateur.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS }); }

  function appliquerDocument() {
    const def = LANGUES.find(l => l.code === langue);
    document.documentElement.lang = langue;
    document.documentElement.dir = def?.rtl ? 'rtl' : 'ltr';
    document.body.classList.toggle('is-rtl', !!def?.rtl);
    try {
      nomsMois = langue === 'fr' ? null : [
        Array.from({ length: 12 }, (_, i) => new Date(2026, i, 15).toLocaleDateString(langue, { month: 'long' })),
        Array.from({ length: 12 }, (_, i) => new Date(2026, i, 15).toLocaleDateString(langue, { month: 'short' }))];
    } catch { nomsMois = null; }
    observateur.disconnect(); parcourir(document.body); brancher();
    document.querySelectorAll('select[data-langue]').forEach(s => { s.value = langue; });
  }

  function choisirLangue(code) {
    if (!LANGUES.some(l => l.code === code)) return;
    langue = code; indice = ORDRE.indexOf(code);
    try { localStorage.setItem('jonas-langue', code); } catch { /* ignoré */ }
    appliquerDocument();
    document.dispatchEvent(new CustomEvent('jonas-langue', { detail: code }));
  }

  /** Sélecteur de langue (en-tête et vitrine). */
  function selecteur() {
    return `<label class="langue" data-i18n-non><span class="sr-only">Langue</span><select data-langue aria-label="Langue">${LANGUES.map(l => `<option value="${l.code}"${l.code === langue ? ' selected' : ''}>${l.drapeau} ${l.nom}</option>`).join('')}</select></label>`;
  }
  document.addEventListener('change', e => { if (e.target.matches?.('select[data-langue]')) choisirLangue(e.target.value); });

  function demarrer() {
    document.querySelectorAll('[data-langue-slot]').forEach(e => { e.innerHTML = selecteur(); });
    actif = true; appliquerDocument();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', demarrer); else demarrer();

  window.JonasI18n = { langues: LANGUES, langue: () => langue, choisir: choisirLangue, traduire, selecteur, ajouter };
})();
