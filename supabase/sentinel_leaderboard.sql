-- Run this once in Supabase: SQL Editor > New query.
-- Scores are written only by the server-side Next.js API route.

create table if not exists public.sentinel_scores (
  id bigint generated always as identity primary key,
  player_name text not null check (char_length(player_name) between 2 and 18),
  score integer not null check (score >= 0 and score <= 1000000),
  played_at timestamptz not null default now()
);

create index if not exists sentinel_scores_player_score_idx
  on public.sentinel_scores (player_name, score desc, played_at asc);

-- Each player can occupy only one leaderboard position: their highest score.
create or replace view public.sentinel_leaderboard as
select distinct on (player_name)
  player_name,
  score,
  played_at
from public.sentinel_scores
order by player_name, score desc, played_at asc;

alter table public.sentinel_scores enable row level security;
