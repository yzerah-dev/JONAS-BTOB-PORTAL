-- Arrivages (base Supabase JONAS BUSINESS) → data/arrivages.json
-- Une ligne par référence : prochaine date prévue, quantité attendue, en route ou seulement commandé.
select reference as r,
       min(date_prevue) filter (where date_prevue >= current_date - 7) as d,
       min(date_prevue) as dmin,
       sum(quantite) as q,
       bool_or(statut = 'en_route') as route
from public.lea_arrivages
group by reference;
