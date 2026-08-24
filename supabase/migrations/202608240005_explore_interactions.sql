-- Trending contains only rooms that have earned at least one social interaction.
create or replace view public.trending_rooms as
select r.*, p.username, p.display_name, p.avatar_url,
  (r.like_count::float + coalesce(s.save_count, 0) + coalesce(c.comment_count, 0)) / power(extract(epoch from (now() - r.created_at)) / 3600.0 + 2, 1.5) as trending_score
from public.rooms r
left join public.profiles p on p.id = r.owner_id
left join (select room_id, count(*)::int as save_count from public.saves group by room_id) s on s.room_id = r.id
left join (select room_id, count(*)::int as comment_count from public.comments where is_hidden = false group by room_id) c on c.room_id = r.id
where r.is_public = true and r.is_hidden = false and (r.like_count > 0 or coalesce(s.save_count, 0) > 0 or coalesce(c.comment_count, 0) > 0)
order by trending_score desc;

create or replace view public.new_rooms as
select r.*, p.username, p.display_name, p.avatar_url
from public.rooms r
left join public.profiles p on p.id = r.owner_id
where r.is_public = true and r.is_hidden = false
order by r.created_at desc;
