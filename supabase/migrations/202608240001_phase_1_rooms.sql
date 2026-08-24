create extension if not exists pgcrypto;
create table if not exists public.rooms (id uuid primary key default gen_random_uuid(), name text not null default 'Untitled Room', layout jsonb not null, owner_token uuid not null, owner_id uuid null, is_public boolean not null default true, fork_of uuid null references public.rooms(id), like_count integer not null default 0, thumbnail_url text null, is_hidden boolean not null default false, created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create or replace function public.set_updated_at() returns trigger language plpgsql as $$ begin new.updated_at = now(); return new; end; $$;
drop trigger if exists rooms_set_updated_at on public.rooms;
create trigger rooms_set_updated_at before update on public.rooms for each row execute procedure public.set_updated_at();
alter table public.rooms enable row level security;
create policy "public rooms are readable" on public.rooms for select using (is_public = true and is_hidden = false);
create policy "anyone can insert a room" on public.rooms for insert with check (true);
-- A browser-local owner token is not an Auth claim, so ownership is guarded by this narrowly scoped RPC.
create or replace function public.update_room_with_token(p_id uuid, p_owner_token uuid, p_name text, p_layout jsonb) returns setof public.rooms language plpgsql security definer set search_path = public as $$ begin return query update public.rooms set name = p_name, layout = p_layout where id = p_id and owner_token = p_owner_token returning *; end; $$;
revoke all on function public.update_room_with_token(uuid, uuid, text, jsonb) from public;
grant execute on function public.update_room_with_token(uuid, uuid, text, jsonb) to anon, authenticated;
