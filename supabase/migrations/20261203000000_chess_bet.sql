create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text not null unique,
  balance bigint not null default 1000 check (balance >= 0),
  created_at timestamptz not null default now()
);

create table if not exists public.markets (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  subtitle text not null default '',
  category text not null,
  choices jsonb not null check (jsonb_typeof(choices) = 'array'),
  volume bigint not null default 0 check (volume >= 0),
  closes text not null default 'Before match',
  status text not null default 'open' check (status in ('open', 'closed', 'settled')),
  created_at timestamptz not null default now()
);

create table if not exists public.bets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  market_id uuid not null references public.markets(id),
  pick_label text not null,
  amount bigint not null check (amount between 10 and 1000000),
  odds numeric(8, 3) not null check (odds > 1),
  status text not null default 'open' check (status in ('open', 'won', 'lost', 'void')),
  created_at timestamptz not null default now()
);

create index if not exists bets_created_at_idx on public.bets (created_at desc);
create index if not exists bets_user_open_idx on public.bets (user_id, status);

create or replace function public.create_profile_for_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  base_name text;
  chosen_name text;
begin
  base_name := left(coalesce(nullif(new.raw_user_meta_data ->> 'user_name', ''), split_part(new.email, '@', 1), 'player'), 20);
  chosen_name := base_name || '_' || left(replace(new.id::text, '-', ''), 5);
  insert into public.profiles (id, username) values (new.id, chosen_name)
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created_chess_bet on auth.users;
create trigger on_auth_user_created_chess_bet
  after insert on auth.users
  for each row execute function public.create_profile_for_new_user();

alter table public.profiles enable row level security;
alter table public.markets enable row level security;
alter table public.bets enable row level security;

drop policy if exists "Users read own profile" on public.profiles;
create policy "Users read own profile" on public.profiles for select to authenticated using ((select auth.uid()) = id);
drop policy if exists "Anyone reads open markets" on public.markets;
create policy "Anyone reads open markets" on public.markets for select to anon, authenticated using (status = 'open');
drop policy if exists "Anyone reads recent bets" on public.bets;
create policy "Anyone reads recent bets" on public.bets for select to anon, authenticated using (true);

create or replace function public.place_bet(p_market_id uuid, p_pick_label text, p_amount bigint)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  current_user_id uuid := auth.uid();
  current_balance bigint;
  selected_odds numeric(8,3);
  market_row public.markets%rowtype;
  new_balance bigint;
begin
  if current_user_id is null then raise exception 'Sign in to place a pick'; end if;
  if p_amount < 10 or p_amount > 1000000 then raise exception 'Pick amount must be between 10 and 1,000,000 chips'; end if;

  select * into market_row from public.markets where id = p_market_id and status = 'open' for share;
  if not found then raise exception 'This market is no longer open'; end if;
  select (choice ->> 'odds')::numeric(8,3) into selected_odds
    from jsonb_array_elements(market_row.choices) choice where choice ->> 'label' = p_pick_label limit 1;
  if selected_odds is null or selected_odds <= 1 then raise exception 'Choose a valid outcome'; end if;

  select balance into current_balance from public.profiles where id = current_user_id for update;
  if not found then raise exception 'Your player profile is not ready yet'; end if;
  if current_balance < p_amount then raise exception 'Insufficient chips'; end if;

  update public.profiles set balance = balance - p_amount where id = current_user_id returning balance into new_balance;
  insert into public.bets (user_id, market_id, pick_label, amount, odds)
    values (current_user_id, market_row.id, p_pick_label, p_amount, selected_odds);
  update public.markets set volume = volume + p_amount where id = market_row.id;

  return jsonb_build_object('balance', new_balance);
end;
$$;

revoke all on function public.place_bet(uuid, text, bigint) from public, anon;
grant execute on function public.place_bet(uuid, text, bigint) to authenticated;
grant select on public.markets, public.bets to anon, authenticated;
grant select on public.profiles to authenticated;

update public.markets set title = 'Who will win?', subtitle = 'FIDE World Championship · Game 8', category = 'MATCH RESULT',
  choices = '[{"label":"Gukesh","odds":2.14,"color":"green"},{"label":"Ding","odds":3.25,"color":"blue"},{"label":"Draw","odds":2.62,"color":"amber"}]'::jsonb
where category = 'MATCH WINNER' and status = 'open';
update public.markets set title = 'What will the next move be?', subtitle = 'Top 5 moves suggested by Stockfish · sample position',
  choices = '[{"label":"e4","odds":2.14,"color":"green"},{"label":"Re1","odds":3.2,"color":"blue"},{"label":"h3","odds":4.3,"color":"amber"},{"label":"a4","odds":5.8,"color":"violet"},{"label":"a3","odds":7.1,"color":"green"},{"label":"Other","odds":3.7,"color":"blue"}]'::jsonb
where category = 'NEXT MOVE' and status = 'open';
update public.markets set status = 'closed' where category = 'TOTAL MOVES' and status = 'open';

insert into public.markets (title, subtitle, category, choices, volume, closes)
select 'Who will win?', 'FIDE World Championship · Game 8', 'MATCH RESULT',
  '[{"label":"Gukesh","odds":2.14,"color":"green"},{"label":"Ding","odds":3.25,"color":"blue"},{"label":"Draw","odds":2.62,"color":"amber"}]'::jsonb, 18420, 'In 2h 18m'
where not exists (select 1 from public.markets where category = 'MATCH RESULT' and status = 'open');

insert into public.markets (title, subtitle, category, choices, volume, closes)
select 'What will the next move be?', 'Top 5 moves suggested by Stockfish · sample position', 'NEXT MOVE',
  '[{"label":"e4","odds":2.14,"color":"green"},{"label":"Re1","odds":3.2,"color":"blue"},{"label":"h3","odds":4.3,"color":"amber"},{"label":"a4","odds":5.8,"color":"violet"},{"label":"a3","odds":7.1,"color":"green"},{"label":"Other","odds":3.7,"color":"blue"}]'::jsonb, 6320, 'Before White moves'
where not exists (select 1 from public.markets where category = 'NEXT MOVE' and status = 'open');

do $$ begin
  alter publication supabase_realtime add table public.bets;
exception when duplicate_object then null;
end $$;
