create table public.games (
  id text primary key,
  title text not null,
  playable boolean not null default false
);

create table public.scores (
  id uuid primary key default gen_random_uuid(),
  game_id text not null references public.games (id),
  name text not null
    check (name = upper(name) and char_length(btrim(name)) between 1 and 10),
  score integer not null check (score between 0 and 9999999),
  created_at timestamptz not null default now()
);

create index scores_game_rank_idx
  on public.scores (game_id, score desc, created_at asc);

alter table public.games enable row level security;
alter table public.scores enable row level security;

create policy "games_select_public"
  on public.games for select
  to anon, authenticated
  using (true);

create policy "scores_select_public"
  on public.scores for select
  to anon, authenticated
  using (true);

create policy "scores_insert_playable_games"
  on public.scores for insert
  to anon, authenticated
  with check (
    exists (select 1 from public.games g where g.id = game_id and g.playable)
  );

insert into public.games (id, title, playable) values
  ('asteroids', 'ASTEROIDS', true),
  ('bloque-buster', 'BLOQUE BUSTER', false),
  ('caida', 'CAÍDA', false),
  ('serpentina', 'SERPENTINA', false),
  ('gloton', 'GLOTÓN', false),
  ('invasores', 'INVASORES', false),
  ('rocas', 'ROCAS', false),
  ('ranaria', 'RANARIA', false),
  ('duelo-pixel', 'DUELO PIXEL', false);
