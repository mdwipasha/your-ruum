update public.furniture_catalog set model_url = case type
  when 'sofa_2seat' then '/models/sofa_2seat.glb'
  when 'armchair' then '/models/armchair.glb'
  when 'table_round' then '/models/table_round.glb'
  when 'bed_queen' then '/models/bed_queen.glb'
  when 'bookshelf' then '/models/bookshelf.glb'
  when 'floor_lamp' then '/models/floor_lamp.glb'
end, source_attribution = 'Kenney Furniture Kit (CC0)'
where type in ('sofa_2seat','armchair','table_round','bed_queen','bookshelf','floor_lamp');

insert into storage.buckets (id, name, public) values ('room-thumbnails', 'room-thumbnails', true) on conflict (id) do nothing;
create policy "public thumbnails are readable" on storage.objects for select using (bucket_id = 'room-thumbnails');
create policy "anonymous thumbnails can be uploaded" on storage.objects for insert with check (bucket_id = 'room-thumbnails');

create or replace function public.update_room_thumbnail_with_token(p_id uuid, p_owner_token uuid, p_thumbnail_url text)
returns setof public.rooms language plpgsql security definer set search_path = public as $$
begin
  return query update public.rooms set thumbnail_url = p_thumbnail_url where id = p_id and owner_token = p_owner_token returning *;
end;
$$;
revoke all on function public.update_room_thumbnail_with_token(uuid, uuid, text) from public;
grant execute on function public.update_room_thumbnail_with_token(uuid, uuid, text) to anon, authenticated;
