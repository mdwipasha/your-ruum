-- Broader, dimensioned catalog. Model URLs intentionally remain empty when a
-- matching low-poly asset is unavailable: the editor and 3D scene use their
-- correctly scaled fallback representation instead.
insert into public.furniture_catalog
  (type,label,category,style,default_width_cm,default_depth_cm,model_url,thumbnail_url,material,source_attribution)
values
('chaise_sofa','Chaise Sofa','Sofa',array['modern'],280,165,'','','Fabric upholstery','Your Ruum dimensioned fallback'),
('loveseat','Loveseat','Sofa',array['modern'],160,90,'','','Fabric upholstery','Your Ruum dimensioned fallback'),
('bunk_bed','Bunk Bed','Bed',array['modern'],100,205,'','','Wood and steel','Your Ruum dimensioned fallback'),
('crib','Baby Crib','Bed',array['modern'],70,135,'','','Wood','Your Ruum dimensioned fallback'),
('dining_table','Dining Table','Table',array['modern'],180,90,'','','Wood','Your Ruum dimensioned fallback'),
('coffee_table','Coffee Table','Table',array['modern'],120,60,'','','Wood','Your Ruum dimensioned fallback'),
('console_table','Console Table','Table',array['modern'],120,35,'','','Wood','Your Ruum dimensioned fallback'),
('dining_chair','Dining Chair','Chair',array['modern'],50,55,'','','Wood and fabric','Your Ruum dimensioned fallback'),
('office_chair','Office Chair','Chair',array['modern'],65,65,'','','Fabric and steel','Your Ruum dimensioned fallback'),
('bar_stool','Bar Stool','Chair',array['modern'],45,45,'','','Wood and steel','Your Ruum dimensioned fallback'),
('sideboard','Sideboard','Cabinet',array['modern'],160,45,'','','Wood','Your Ruum dimensioned fallback'),
('shoe_cabinet','Shoe Cabinet','Cabinet',array['modern'],80,35,'','','Wood','Your Ruum dimensioned fallback'),
('wardrobe_2door','2-Door Wardrobe','Wardrobe',array['modern'],120,60,'','','Wood','Your Ruum dimensioned fallback'),
('wardrobe_3door','3-Door Wardrobe','Wardrobe',array['modern'],180,60,'','','Wood','Your Ruum dimensioned fallback'),
('writing_desk','Writing Desk','Desk',array['modern'],120,60,'','','Wood and steel','Your Ruum dimensioned fallback'),
('standing_desk','Standing Desk','Desk',array['modern'],140,70,'','','Wood and steel','Your Ruum dimensioned fallback'),
('television','Television','TV',array['modern'],125,12,'','','Glass and plastic','Your Ruum dimensioned fallback'),
('tv_console','TV Console','TV',array['modern'],180,45,'','','Wood','Your Ruum dimensioned fallback'),
('kitchen_island','Kitchen Island','Kitchen',array['modern'],180,90,'','','Wood and stone','Your Ruum dimensioned fallback'),
('dishwasher','Dishwasher','Kitchen',array['modern'],60,60,'','','Steel','Your Ruum dimensioned fallback'),
('pantry','Pantry Cabinet','Kitchen',array['modern'],80,60,'','','Wood','Your Ruum dimensioned fallback'),
('bathroom_vanity','Bathroom Vanity','Bathroom',array['modern'],100,55,'','','Wood and ceramic','Your Ruum dimensioned fallback'),
('wall_mirror','Wall Mirror','Decoration',array['modern'],80,8,'','','Glass','Your Ruum dimensioned fallback'),
('vase','Decorative Vase','Decoration',array['modern'],30,30,'','','Ceramic','Your Ruum dimensioned fallback'),
('ceiling_lamp','Ceiling Lamp','Lighting',array['modern'],50,50,'','','Metal and glass','Your Ruum dimensioned fallback'),
('pendant_lamp','Pendant Lamp','Lighting',array['modern'],35,35,'','','Metal and glass','Your Ruum dimensioned fallback'),
('patio_table','Patio Table','Outdoor',array['modern'],120,80,'','','Weatherproof metal','Your Ruum dimensioned fallback'),
('outdoor_chair','Outdoor Chair','Outdoor',array['modern'],60,65,'','','Weatherproof metal','Your Ruum dimensioned fallback'),
('sun_lounger','Sun Lounger','Outdoor',array['modern'],70,190,'','','Weatherproof fabric','Your Ruum dimensioned fallback'),
('door_single','Single Door','Doors & Windows',array['modern'],90,12,'','','Wood','Your Ruum wall opening'),
('door_double','Double Door','Doors & Windows',array['modern'],160,12,'','','Wood and glass','Your Ruum wall opening'),
('window_standard','Standard Window','Doors & Windows',array['modern'],120,12,'','','Glass and aluminium','Your Ruum wall opening'),
('window_wide','Wide Window','Doors & Windows',array['modern'],180,12,'','','Glass and aluminium','Your Ruum wall opening')
on conflict (type) do update set
  label = excluded.label,
  category = excluded.category,
  style = excluded.style,
  default_width_cm = excluded.default_width_cm,
  default_depth_cm = excluded.default_depth_cm,
  material = excluded.material,
  source_attribution = excluded.source_attribution;
