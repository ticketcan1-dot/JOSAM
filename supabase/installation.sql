-- =====================================================================
--  JOSAM · INSTALLATION DE LA BASE
--  Supabase → SQL Editor → coller tout le fichier → Run.
--
--  Ce projet Supabase est partagé avec un autre site. Tout ce qui est créé ici commence par « josam » :
--  les tables, les comptes et les images de l'autre site ne sont ni lus, ni modifiés.
--  Le fichier peut être relancé sans risque : rien n'est effacé, rien n'est ajouté deux fois.
-- =====================================================================

-- ---------------------------------------------------------------------
--  LE RESTAURANT (une seule ligne)
-- ---------------------------------------------------------------------
create table if not exists public.josam_settings (
  id smallint primary key default 1 check (id = 1),
  name text not null default 'JOSAM',
  description text not null default '',
  address text not null default '',
  city text not null default '',
  phone text not null default '',
  currency text not null default 'DH',
  opening_hours text not null default '',
  instagram text not null default '',
  accepts_orders boolean not null default true,
  film_dishes jsonb not null default '{}'::jsonb,   -- produit vendu pendant chaque scène du film : { "pizza": "<id>" }
  featured uuid[] not null default '{}',            -- « Les plus demandés » de l'accueil, dans l'ordre
  photos jsonb not null default '{}'::jsonb,        -- photos de l'accueil et leur cadrage : { "lieu": { url, x, y, z } }
  badge_version int not null default 0,             -- carte de connexion de l'administrateur
  badge_active boolean not null default false,
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------
--  L'ÉQUIPE
-- ---------------------------------------------------------------------
create table if not exists public.josam_managers (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 80),
  email text not null unique check (email = lower(email)),
  password_hash text not null,
  session_version int not null default 1,           -- augmenté : tous ses appareils sont déconnectés
  badge_version int not null default 0,
  badge_active boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.josam_staff (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 40),
  is_active boolean not null default true,
  access_version int not null default 0,            -- augmenté : nouveau code et nouveau QR code
  session_version int not null default 1,
  tries int not null default 0,                     -- mauvais codes à la suite
  locked_until timestamptz,
  last_seen_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------
--  LA CARTE
-- ---------------------------------------------------------------------
create table if not exists public.josam_collections (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (char_length(name) between 1 and 60),
  description text not null default '',
  image text not null default '',
  is_active boolean not null default true,
  position int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.josam_supplements (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (char_length(name) between 1 and 60),
  price numeric(10, 2) not null default 0 check (price >= 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.josam_dishes (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 60),
  description text not null default '',
  price numeric(10, 2) check (price >= 0),          -- vide : « prix à venir », le produit se voit mais ne se commande pas
  image text not null default '',
  images text[] not null default '{}',
  collection_id uuid references public.josam_collections (id) on delete set null,
  sizes jsonb not null default '[]'::jsonb,         -- [{ name, price }] : le prix d'une taille s'ajoute au prix
  supplements uuid[] not null default '{}',
  ingredients jsonb not null default '[]'::jsonb,   -- [{ name, quantity }]
  allergens text[] not null default '{}',
  tags text[] not null default '{}',
  prep_time int check (prep_time >= 0),
  calories int check (calories >= 0),
  is_active boolean not null default true,
  position int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists josam_dishes_collection_idx on public.josam_dishes (collection_id);

create or replace function public.josam_forget_supplement()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.josam_dishes set supplements = array_remove(supplements, old.id) where old.id = any (supplements);
  return old;
end;
$$;
drop trigger if exists josam_supplement_deleted on public.josam_supplements;
create trigger josam_supplement_deleted after delete on public.josam_supplements
  for each row execute function public.josam_forget_supplement();

-- ---------------------------------------------------------------------
--  LA SALLE, LES PANIERS ET LES COMMANDES
-- ---------------------------------------------------------------------
create table if not exists public.josam_tables (
  id uuid primary key default gen_random_uuid(),
  number text not null unique check (char_length(number) between 1 and 20),
  created_at timestamptz not null default now()
);

create table if not exists public.josam_orders (
  id uuid primary key default gen_random_uuid(),
  items jsonb not null,                             -- noms et prix du moment : ils ne changent plus
  total_amount numeric(10, 2) not null,
  status text not null default 'pending'
    check (status in ('pending', 'preparing', 'ready', 'delivered', 'cancelled')),
  table_number text,                                -- vide : à emporter
  customer_name text not null default '',
  note text not null default '',
  code text not null,
  served_by text not null default '',
  staff_id uuid references public.josam_staff (id) on delete set null,  -- vide : validée par le gérant
  day date not null,                                -- jour de service : il finit à 5 h du matin
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists josam_orders_created_idx on public.josam_orders (created_at desc);
create index if not exists josam_orders_day_idx on public.josam_orders (day);

-- Le panier du client, derrière son code. Des références seulement : noms et prix viennent toujours de la carte.
create table if not exists public.josam_tickets (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  secret text not null,                             -- prouve que ce téléphone est celui du panier
  items jsonb not null,
  table_number text,
  version int not null default 1,
  status text not null default 'open' check (status in ('open', 'ordered')),
  order_id uuid references public.josam_orders (id) on delete cascade,
  validated_by text,
  origin text not null,
  expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists josam_tickets_origin_idx on public.josam_tickets (origin, created_at);
create index if not exists josam_tickets_expires_idx on public.josam_tickets (expires_at);

-- ---------------------------------------------------------------------
--  LES OPÉRATIONS QUI DOIVENT SE FAIRE D'UN SEUL COUP
-- ---------------------------------------------------------------------

-- Le serveur valide un panier : deux serveurs ne peuvent pas créer deux fois la même commande.
-- Ne renvoie rien si le panier a changé ou s'il est déjà validé.
create or replace function public.josam_place_order(p_ticket uuid, p_version int, p_order jsonb, p_follow_until timestamptz)
returns setof public.josam_orders language plpgsql set search_path = '' as $$
declare
  v_code text;
  v_order public.josam_orders;
begin
  update public.josam_tickets
  set status = 'ordered', validated_by = p_order ->> 'served_by', expires_at = p_follow_until, updated_at = now()
  where id = p_ticket and version = p_version and status = 'open'
  returning code into v_code;
  if not found then return; end if;

  insert into public.josam_orders (items, total_amount, table_number, customer_name, note, code, served_by, staff_id, day)
  values (p_order -> 'items', (p_order ->> 'total_amount')::numeric, p_order ->> 'table_number', coalesce(p_order ->> 'customer_name', ''),
    coalesce(p_order ->> 'note', ''), v_code, p_order ->> 'served_by', (p_order ->> 'staff_id')::uuid, (p_order ->> 'day')::date)
  returning * into v_order;
  update public.josam_tickets set order_id = v_order.id where id = p_ticket;
  return next v_order;
end;
$$;

-- Un essai de code à 6 chiffres. Il est compté avant d'être comparé : plusieurs essais à la fois ne passent pas.
-- À partir du 5e, le nom est bloqué 5 minutes, puis 10, 20… jusqu'à une heure. Ne renvoie rien si le nom est bloqué.
create or replace function public.josam_try_pin(p_id uuid)
returns setof public.josam_staff language sql set search_path = '' as $$
  update public.josam_staff
  set tries = tries + 1,
    locked_until = case when tries + 1 >= 5 then now() + interval '5 minutes' * least(12, power(2, least(10, tries - 4))) end
  where id = p_id and is_active and (locked_until is null or locked_until <= now())
  returning *;
$$;

-- Les chiffres du tableau de bord, en une fois
create or replace function public.josam_dashboard(p_today date, p_month date)
returns jsonb language sql stable set search_path = '' as $$
  with orders as (
    select * from public.josam_orders
    where day >= least(p_month - interval '1 month', date_trunc('month', p_today) - interval '11 months')::date
  ), lines as (
    select o.day, i ->> 'name' as name, (i ->> 'quantity')::int as quantity, (i ->> 'price')::numeric as price
    from orders o cross join lateral jsonb_array_elements(o.items) i
    where o.status <> 'cancelled' and (o.day = p_today or date_trunc('month', o.day) = p_month)
  )
  select jsonb_build_object(
    'rows', coalesce((select jsonb_agg(r) from (
      select day, status, served_by as waiter, sum(total_amount) as total, count(*) as count from orders
      where day >= least((p_month - interval '1 month')::date, p_today - 1)
        and (day < (p_month + interval '1 month')::date or day >= p_today - 1)
      group by day, status, served_by) r), '[]'::jsonb),
    'months', coalesce((select jsonb_agg(m) from (
      select to_char(day, 'YYYY-MM') as key, sum(total_amount) as total, count(*) as count from orders
      where status <> 'cancelled' group by 1) m), '[]'::jsonb),
    'first', (select min(day) from public.josam_orders),
    'bestToday', coalesce((select jsonb_agg(b) from (
      select name, sum(quantity) as count, sum(price) as total from lines where day = p_today
      group by name order by 2 desc, 3 desc, 1 limit 8) b), '[]'::jsonb),
    'bestMonth', coalesce((select jsonb_agg(b) from (
      select name, sum(quantity) as count, sum(price) as total from lines where date_trunc('month', day) = p_month
      group by name order by 2 desc, 3 desc, 1 limit 8) b), '[]'::jsonb)
  );
$$;

-- ---------------------------------------------------------------------
--  SÉCURITÉ : seul le serveur du site JOSAM (avec la clé secrète) lit et écrit ces tables.
--  La clé publique du projet, visible dans l'autre site, n'y donne aucun accès.
-- ---------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['settings', 'managers', 'staff', 'collections', 'supplements', 'dishes', 'tables', 'orders', 'tickets'] loop
    execute format('alter table public.josam_%s enable row level security', t);
    execute format('revoke all on public.josam_%s from public, anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.josam_%s to service_role', t);
  end loop;
end $$;
revoke all on function public.josam_place_order(uuid, int, jsonb, timestamptz) from public, anon, authenticated;
revoke all on function public.josam_try_pin(uuid) from public, anon, authenticated;
revoke all on function public.josam_dashboard(date, date) from public, anon, authenticated;
revoke all on function public.josam_forget_supplement() from public, anon, authenticated;
grant execute on function public.josam_place_order(uuid, int, jsonb, timestamptz) to service_role;
grant execute on function public.josam_try_pin(uuid) to service_role;
grant execute on function public.josam_dashboard(date, date) to service_role;

-- Les photos ajoutées depuis l'espace gérant : visibles par tous, envoyées par le serveur du site seulement
insert into storage.buckets (id, name, public) values ('josam', 'josam', true) on conflict (id) do nothing;

-- ---------------------------------------------------------------------
--  LA CARTE DE DÉPART (ajoutée une seule fois, au premier lancement)
-- ---------------------------------------------------------------------
do $install$
declare
  v_menu jsonb := $menu${"collections": [
  {"name":"Entrées chaudes","description":"À partager, ou pas.","image":"/produits/calamars-frits.webp"},
  {"name":"Salades","description":"Fraîches et généreuses.","image":"/produits/burrata.webp"},
  {"name":"Pizzas","description":"Cuites au feu de bois.","image":"/produits/pizza-champignons-truffe.webp"},
  {"name":"Pâtes et risotto","description":"Crémeuses et généreuses.","image":"/produits/tagliatelles-saumon.webp"},
  {"name":"Burgers","description":"La sauce fromage qui coule.","image":"/produits/burger-sauce-fromage.webp"},
  {"name":"Boissons","description":"Fraîches et maison.","image":"/produits/cocktail-fruits-rouges.webp"}
], "dishes": [
  {"name":"Melanzane","collection":"Entrées chaudes","description":"Mille-feuilles au four d’aubergines au coulis de sauce tomate, mozzarella et parmesan.","price":50,"image":"/produits/melanzane.webp"},
  {"name":"Mac & Cheese","collection":"Entrées chaudes","description":"Macaroni sauce cheddar et jambon de dinde fumée, gratiné à la mozzarella.","price":50,"image":"/produits/mac-and-cheese.webp","featured":5},
  {"name":"Calamars frits","collection":"Entrées chaudes","description":"Au citron, sauce aïoli.","price":55,"image":"/produits/calamars-frits.webp","featured":3},
  {"name":"Cassoulet pil pil","collection":"Entrées chaudes","description":"Gambas à l’ail et huile d’olive, avec piment d’Espelette et herbes.","price":60,"image":"/produits/cassoulet-pil-pil.webp"},
  {"name":"Bella di Nizza","collection":"Salades","description":"Mesclun de salades, thon, œuf dur, haricots verts, pomme de terre, champignons frais, tomates confites, vinaigrette à l’huile d’olive et crème de balsamique.","price":55,"image":"/produits/bella-di-nizza.webp"},
  {"name":"Caesar","collection":"Salades","description":"Salade romaine, poulet crispy, croûtons, parmesan, sauce césar et tomates cerises.","price":60,"image":"/produits/caesar.webp"},
  {"name":"Légumes grillés","collection":"Salades","description":"Mesclun de salades, légumes grillés et marinés, tomates confites et oignons aigre-doux.","price":60,"image":"/produits/legumes-grilles.webp"},
  {"name":"Gambas Caesar","collection":"Salades","description":"Salade romaine, gambas sautées au pesto de basilic, croûtons, parmesan, sauce césar et tomates cerises.","price":65,"image":"/produits/gambas-caesar.webp"},
  {"name":"Burrata","collection":"Salades","description":"Burrata, mesclun de salades, tomates cerises et sauce pesto.","price":65,"image":"/produits/burrata.webp","featured":1},
  {"name":"Tartare d’avocat au quinoa","collection":"Salades","description":"Tartare d’avocat, quinoa, gambas sautées et stracciatella de burrata.","price":65,"image":"/produits/tartare-avocat-quinoa.webp"},
  {"name":"Pizza saumon fumé","collection":"Pizzas","description":"Base crème, mozzarella, saumon fumé, stracciatella et tomates cerises. Cuite au feu de bois.","price":null,"image":"/produits/pizza-saumon-fume.webp"},
  {"name":"Pizza crevettes et courgettes","collection":"Pizzas","description":"Base crème, mozzarella, crevettes, courgettes, stracciatella et parmesan. Cuite au feu de bois.","price":null,"image":"/produits/pizza-crevettes-courgettes.webp"},
  {"name":"Pizza champignons et truffe","collection":"Pizzas","description":"Mozzarella, champignons, crème de truffe et basilic. Cuite au feu de bois.","price":null,"image":"/produits/pizza-champignons-truffe.webp","featured":2},
  {"name":"Alfredo","collection":"Pâtes et risotto","description":"Tagliatelles aux champignons, poulet rôti et parmesan.","price":65,"image":"/produits/alfredo.webp"},
  {"name":"Bolognaise","collection":"Pâtes et risotto","description":"Spaghetti sauce bolognaise, viande, basilic et parmesan.","price":65,"image":"/produits/bolognaise.webp"},
  {"name":"Carbonara","collection":"Pâtes et risotto","description":"Rigatoni au jambon de volaille, sauce carbonara aux œufs, parmesan et poivre noir.","price":65,"image":"/produits/carbonara.webp"},
  {"name":"Lasagna gratinée","collection":"Pâtes et risotto","description":"Lasagnes à la bolognaise, gratinées au four.","price":65,"image":"/produits/lasagna-gratinee.webp"},
  {"name":"Ravioli épinards","collection":"Pâtes et risotto","description":"Ravioli de ricotta et épinards, coulis de tomate concassée au beurre, stracciatella de burrata, basilic et parmesan.","price":65,"image":"/produits/ravioli-epinards.webp"},
  {"name":"Gambas Arabiata","collection":"Pâtes et risotto","description":"Spaghetti sauce bisque, gambas, crème de habanero relevée, tomate cerise, stracciatella de burrata et parmesan.","price":70,"image":"/produits/gambas-arabiata.webp","featured":0},
  {"name":"Salamone","collection":"Pâtes et risotto","description":"Penne sauce crème de saumon fumé et stracciatella de burrata.","price":70,"image":"/produits/salamone.webp"},
  {"name":"Tagliatelles au saumon","collection":"Pâtes et risotto","description":"Tagliatelles à la crème, saumon, tomates cerises, parmesan et basilic.","price":null,"image":"/produits/tagliatelles-saumon.webp"},
  {"name":"Fruits de mer","collection":"Pâtes et risotto","description":"Tagliatelles aux fruits de mer, sauce crème de bisque.","price":75,"image":"/produits/fruits-de-mer.webp"},
  {"name":"Risotto crevettes et petits pois","collection":"Pâtes et risotto","description":"Risotto crémeux aux herbes, crevettes, petits pois, parmesan et romarin.","price":null,"image":"/produits/risotto-crevettes.webp","featured":6},
  {"name":"Burger poulet pané","collection":"Burgers","description":"Poulet pané, cheddar, salade, tomate et sauce du chef.","price":65,"image":"/produits/burger-poulet-pane.webp"},
  {"name":"Cheese Burger","collection":"Burgers","description":"Steak de viande hachée, cheddar, salade, tomate et sauce du chef.","price":70,"image":"/produits/cheese-burger.webp"},
  {"name":"Burger gourmand","collection":"Burgers","description":"Steak de viande hachée, champignons, cheddar, oignons caramélisés, tomate, salade, cornichons et sauce du chef.","price":85,"image":"/produits/burger-gourmand.webp"},
  {"name":"Burger sauce fromage","collection":"Burgers","description":"Pain nappé de sauce au fromage, viande, salade, tomate et frites.","price":null,"image":"/produits/burger-sauce-fromage.webp","featured":4},
  {"name":"Mojito citron menthe","collection":"Boissons","description":"Citron, menthe fraîche, glaçons et eau pétillante.","price":null,"image":"/produits/mojito-citron-menthe.webp"},
  {"name":"Cocktail fruits rouges","collection":"Boissons","description":"Boisson glacée aux fruits rouges, écorce de citron.","price":null,"image":"/produits/cocktail-fruits-rouges.webp","featured":7},
  {"name":"Citron menthe frappé","collection":"Boissons","description":"Citron et menthe mixés avec de la glace.","price":null,"image":"/produits/citron-menthe-frappe.webp"},
  {"name":"Latte glacé caramel","collection":"Boissons","description":"Café, lait froid, caramel et glaçons, servis en couches.","price":null,"image":"/produits/latte-glace-caramel.webp"},
  {"name":"Frappé caramel","collection":"Boissons","description":"Café frappé, caramel, chantilly et une boule de glace.","price":null,"image":"/produits/frappe-caramel.webp"},
  {"name":"Jus de mangue chantilly","collection":"Boissons","description":"Mangue mixée et crème chantilly.","price":null,"image":"/produits/mangue-chantilly.webp"},
  {"name":"Jus mangue et fraise","collection":"Boissons","description":"Mangue et fraise en deux couches, écorce d’orange.","price":null,"image":"/produits/mangue-fraise.webp"}
]}$menu$::jsonb;
begin
  insert into public.josam_settings (id, city, instagram) values (1, 'Casablanca', 'josamcaferestaurant') on conflict (id) do nothing;
  if not found then return; end if;

  insert into public.josam_collections (name, description, image, position)
  select c ->> 'name', c ->> 'description', c ->> 'image', n - 1
  from jsonb_array_elements(v_menu -> 'collections') with ordinality as x (c, n);

  insert into public.josam_dishes (name, description, price, image, collection_id, tags, position)
  select d ->> 'name', d ->> 'description', (d ->> 'price')::numeric, coalesce(d ->> 'image', ''), c.id,
    array(select jsonb_array_elements_text(coalesce(d -> 'tags', '[]'::jsonb))), n - 1
  from jsonb_array_elements(v_menu -> 'dishes') with ordinality as x (d, n)
  join public.josam_collections c on c.name = d ->> 'collection';

  update public.josam_settings set featured = (
    select array_agg(j.id order by (d ->> 'featured')::int)
    from jsonb_array_elements(v_menu -> 'dishes') as x (d)
    join public.josam_dishes j on j.name = d ->> 'name'
    where d ? 'featured'
  ) where id = 1;
end $install$;

-- Résultat attendu : 6 collections, 34 produits
select
  (select count(*) from public.josam_collections) as collections,
  (select count(*) from public.josam_dishes) as produits,
  (select count(*) from public.josam_dishes where price is null) as sans_prix;
