import type { FurnitureCatalogItem, RoomDesign } from './types';
export const DEFAULT_ROOM: RoomDesign = { id: null, name: 'My Dream Room', room: { points: [[0, 0], [600, 0], [600, 420], [0, 420]], wallHeight: 280, floorColor: '#e8dcc8', wallColor: '#f5f0e6' }, furniture: [] };
// Used only without a configured Supabase project, so local development remains usable.
export const LOCAL_CATALOG: FurnitureCatalogItem[] = [
  { type: 'sofa_2seat', label: '2-Seater Sofa', category: 'Seating', style: ['minimalist', 'modern'], default_width_cm: 190, default_depth_cm: 90, model_url: '', thumbnail_url: '', material: 'Linen upholstery', source_attribution: 'Starter placeholder', color: '#bf684e' },
  { type: 'armchair', label: 'Armchair', category: 'Seating', style: ['scandinavian', 'modern'], default_width_cm: 85, default_depth_cm: 85, model_url: '', thumbnail_url: '', material: 'Bouclé fabric', source_attribution: 'Starter placeholder', color: '#ce8c63' },
  { type: 'table_round', label: 'Round Table', category: 'Tables', style: ['minimalist', 'scandinavian'], default_width_cm: 110, default_depth_cm: 110, model_url: '', thumbnail_url: '', material: 'Oak wood', source_attribution: 'Starter placeholder', color: '#5d84a2' },
  { type: 'bed_queen', label: 'Queen Bed', category: 'Bedroom', style: ['modern', 'traditional'], default_width_cm: 160, default_depth_cm: 200, model_url: '', thumbnail_url: '', material: 'Cotton and wood', source_attribution: 'Starter placeholder', color: '#8a7ca1' },
  { type: 'bookshelf', label: 'Bookshelf', category: 'Storage', style: ['industrial', 'minimalist'], default_width_cm: 90, default_depth_cm: 35, model_url: '', thumbnail_url: '', material: 'Powder-coated steel', source_attribution: 'Starter placeholder', color: '#8aa17b' },
  { type: 'floor_lamp', label: 'Floor Lamp', category: 'Lighting', style: ['modern', 'industrial'], default_width_cm: 45, default_depth_cm: 45, model_url: '', thumbnail_url: '', material: 'Brass and fabric', source_attribution: 'Starter placeholder', color: '#d4a94c' },
];
