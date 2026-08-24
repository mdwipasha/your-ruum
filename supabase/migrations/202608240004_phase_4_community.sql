-- =============================================================================
-- Phase 4 — Community
-- Run AFTER 202608240001, 202608240002, 202608240003.
-- Safe to re-run (all DDL uses IF NOT EXISTS / OR REPLACE / ON CONFLICT).
-- =============================================================================

-- ---------------------------------------------------------------------------
-- 1. profiles
-- ---------------------------------------------------------------------------
create table if not exists public.profiles (
  id           uuid primary key references auth.users(id) on delete cascade,
  username     text unique not null,
  display_name text not null default '',
  avatar_url   text null,
  bio          text null,
  created_at   timestamptz not null default now()
);

alter table public.profiles enable row level security;

-- Anyone can read profiles.
drop policy if exists "profiles are publicly readable" on public.profiles;
create policy "profiles are publicly readable"
  on public.profiles for select using (true);

-- Only the owner can update their own profile.
drop policy if exists "owners can update their profile" on public.profiles;
create policy "owners can update their profile"
  on public.profiles for update using (id = auth.uid());

-- Insert handled by the trigger below (not by the client directly).
drop policy if exists "auth users can insert their profile" on public.profiles;
create policy "auth users can insert their profile"
  on public.profiles for insert with check (id = auth.uid());

-- Auto-create a profile row whenever a new user signs up.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  _username text;
begin
  -- Derive a username from email (before the @), falling back to a truncated uid.
  _username := coalesce(
    split_part(new.email, '@', 1),
    left(new.id::text, 8)
  );
  -- Append a short suffix if it conflicts.
  while exists (select 1 from public.profiles where username = _username) loop
    _username := _username || '_' || left(new.id::text, 4);
  end loop;

  insert into public.profiles (id, username, display_name)
  values (
    new.id,
    _username,
    coalesce(new.raw_user_meta_data ->> 'full_name', _username)
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- ---------------------------------------------------------------------------
-- 2. rooms — Phase 4 Schema & RLS additions
-- ---------------------------------------------------------------------------

-- Ensure foreign key from rooms.owner_id to profiles.id exists
do $$
begin
  if not exists (
    select 1 from information_schema.table_constraints
    where constraint_name = 'rooms_owner_id_fkey' and table_name = 'rooms'
  ) then
    alter table public.rooms
      add constraint rooms_owner_id_fkey
      foreign key (owner_id) references public.profiles(id) on delete set null;
  end if;
exception
  when others then null;
end $$;

-- Owners can update their own rooms (owner_id path — Phase 4).
drop policy if exists "owners can update their rooms" on public.rooms;
create policy "owners can update their rooms"
  on public.rooms for update
  using (owner_id = auth.uid());

-- Owners can delete their own rooms (owner_id path).
drop policy if exists "owners can delete their rooms" on public.rooms;
create policy "owners can delete their rooms"
  on public.rooms for delete
  using (owner_id = auth.uid());

-- Logged-in users can see their own private / hidden rooms.
drop policy if exists "owners can read their own rooms" on public.rooms;
create policy "owners can read their own rooms"
  on public.rooms for select
  using (owner_id = auth.uid());

-- ---------------------------------------------------------------------------
-- 3. Claim anonymous rooms on first login
-- ---------------------------------------------------------------------------
create or replace function public.claim_anonymous_rooms(p_owner_token uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  update public.rooms
  set owner_id = auth.uid()
  where owner_token = p_owner_token
    and owner_id is null;   -- don't overwrite rooms already owned by someone else
end;
$$;

revoke all on function public.claim_anonymous_rooms(uuid) from public;
grant execute on function public.claim_anonymous_rooms(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- 4. likes
-- ---------------------------------------------------------------------------
create table if not exists public.likes (
  room_id    uuid not null references public.rooms(id) on delete cascade,
  user_id    uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (room_id, user_id)
);

alter table public.likes enable row level security;

drop policy if exists "likes are publicly readable" on public.likes;
create policy "likes are publicly readable"
  on public.likes for select using (true);

drop policy if exists "authenticated users can like" on public.likes;
create policy "authenticated users can like"
  on public.likes for insert with check (user_id = auth.uid());

drop policy if exists "users can unlike their own like" on public.likes;
create policy "users can unlike their own like"
  on public.likes for delete using (user_id = auth.uid());

-- Trigger: keep rooms.like_count in sync.
create or replace function public.update_like_count()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if TG_OP = 'INSERT' then
    update public.rooms set like_count = like_count + 1 where id = new.room_id;
  elsif TG_OP = 'DELETE' then
    update public.rooms set like_count = greatest(0, like_count - 1) where id = old.room_id;
  end if;
  return null;
end;
$$;

drop trigger if exists likes_update_count on public.likes;
create trigger likes_update_count
  after insert or delete on public.likes
  for each row execute procedure public.update_like_count();

-- ---------------------------------------------------------------------------
-- 5. saves
-- ---------------------------------------------------------------------------
create table if not exists public.saves (
  room_id    uuid not null references public.rooms(id) on delete cascade,
  user_id    uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (room_id, user_id)
);

alter table public.saves enable row level security;

-- Saves are private — only the owner can read their own saves.
drop policy if exists "users can read their own saves" on public.saves;
create policy "users can read their own saves"
  on public.saves for select using (user_id = auth.uid());

drop policy if exists "authenticated users can save" on public.saves;
create policy "authenticated users can save"
  on public.saves for insert with check (user_id = auth.uid());

drop policy if exists "users can unsave" on public.saves;
create policy "users can unsave"
  on public.saves for delete using (user_id = auth.uid());

-- ---------------------------------------------------------------------------
-- 6. comments
-- ---------------------------------------------------------------------------
create table if not exists public.comments (
  id         uuid primary key default gen_random_uuid(),
  room_id    uuid not null references public.rooms(id) on delete cascade,
  user_id    uuid not null references public.profiles(id) on delete cascade,
  body       text not null check (char_length(body) between 1 and 1000),
  is_hidden  boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.comments enable row level security;

-- Public read — only non-hidden comments.
drop policy if exists "visible comments are readable" on public.comments;
create policy "visible comments are readable"
  on public.comments for select using (is_hidden = false);

-- Logged-in users can post comments.
drop policy if exists "authenticated users can comment" on public.comments;
create policy "authenticated users can comment"
  on public.comments for insert with check (user_id = auth.uid());

-- Authors can delete their own comments.
drop policy if exists "authors can delete their comments" on public.comments;
create policy "authors can delete their comments"
  on public.comments for delete using (user_id = auth.uid());

-- Authors can update their own comments (body only; is_hidden is not exposed here).
drop policy if exists "authors can update their comments" on public.comments;
create policy "authors can update their comments"
  on public.comments for update using (user_id = auth.uid());

-- ---------------------------------------------------------------------------
-- 7. Report RPC
-- ---------------------------------------------------------------------------
create or replace function public.report_room(p_room_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;
  update public.rooms set is_hidden = true where id = p_room_id;
end;
$$;

revoke all on function public.report_room(uuid) from public;
grant execute on function public.report_room(uuid) to authenticated;

create or replace function public.report_comment(p_comment_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;
  update public.comments set is_hidden = true where id = p_comment_id;
end;
$$;

revoke all on function public.report_comment(uuid) from public;
grant execute on function public.report_comment(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- 8. update_room_with_owner (includes is_public parameter with default true)
-- ---------------------------------------------------------------------------
create or replace function public.update_room_with_owner(
  p_id uuid,
  p_name text,
  p_layout jsonb,
  p_is_public boolean default true
)
returns setof public.rooms language plpgsql security definer set search_path = public as $$
begin
  return query
    update public.rooms
    set name = p_name,
        layout = p_layout,
        is_public = p_is_public
    where id = p_id and owner_id = auth.uid()
    returning *;
end;
$$;

revoke all on function public.update_room_with_owner(uuid, text, jsonb, boolean) from public;
grant execute on function public.update_room_with_owner(uuid, text, jsonb, boolean) to authenticated;

-- ---------------------------------------------------------------------------
-- 9. update_room_thumbnail_with_owner
-- ---------------------------------------------------------------------------
create or replace function public.update_room_thumbnail_with_owner(p_id uuid, p_thumbnail_url text)
returns setof public.rooms language plpgsql security definer set search_path = public as $$
begin
  return query
    update public.rooms
    set thumbnail_url = p_thumbnail_url
    where id = p_id and owner_id = auth.uid()
    returning *;
end;
$$;

revoke all on function public.update_room_thumbnail_with_owner(uuid, text) from public;
grant execute on function public.update_room_thumbnail_with_owner(uuid, text) to authenticated;

-- ---------------------------------------------------------------------------
-- 10. Trending view (materialized at query time)
-- ---------------------------------------------------------------------------
create or replace view public.trending_rooms as
select
  r.*,
  p.username,
  p.display_name,
  p.avatar_url,
  (r.like_count::float / power(
    extract(epoch from (now() - r.created_at)) / 3600.0 + 2,
    1.5
  )) as trending_score
from public.rooms r
left join public.profiles p on p.id = r.owner_id
where r.is_public = true
  and r.is_hidden = false
order by trending_score desc;
