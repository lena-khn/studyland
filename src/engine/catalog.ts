/**
 * The StudyLand item catalog. Prices are in Study Points (virtual, no monetary value).
 * The same ids are seeded into `item_catalog` by supabase/migrations/0002_seed.sql —
 * keep both in sync (a unit test checks that every catalog id exists in the seed).
 */
import { isPlus } from '@/game/plans';

export type Category =
  | 'floor'
  | 'wall'
  | 'roof'
  | 'opening'
  | 'stairs'
  | 'furniture'
  | 'kitchen'
  | 'plant'
  | 'lighting'
  | 'rug'
  | 'decor'
  | 'garden'
  | 'paint'
  | 'facade'
  | 'roofcolor'
  | 'exdecor'
  | 'upgrade';

/**
 * floor-tile: building floor / outdoor path        wall-piece: edge between tiles
 * roof: on top of a floor tile                       opening: door/window inside a wall piece
 * floor: indoor object on floor tiles                outdoor: on grass or outdoor paths (ground level)
 * any: floor or grass                                rug: flat, under furniture
 * wall-decor: hangs on a wall piece                  none: not placeable (paint, upgrades)
 */
export type Placement = 'floor-tile' | 'wall-piece' | 'roof' | 'opening' | 'floor' | 'outdoor' | 'any' | 'rug' | 'wall-decor' | 'none';

export interface CatalogItem {
  id: string;
  name: string;
  category: Category;
  price: number;
  placement: Placement;
  size?: [number, number]; // footprint in tiles (w along x, d along y)
  colors?: string[]; // color variants (first is default)
  outdoorFloor?: boolean; // for floor-tile materials usable outside
  requires?: { level?: number; upgrade?: string };
  blurb?: string;
  seasonal?: boolean;
  /** No longer sold (kept so existing owners and the seed stay valid). */
  retired?: boolean;
  /** StudyLand Plus collection: buying or placing a new one needs Plus (pieces you own stay yours). */
  plus?: boolean;
}

const C = {
  cream: '#fff1dc',
  peach: '#ffcfb5',
  pink: '#f5b9cc',
  rose: '#ee9fb8',
  sage: '#b9d8b5',
  mint: '#bfe6d6',
  lav: '#d8c9f1',
  butter: '#ffe5a3',
  sky: '#bfdff0',
  wood: '#d9a77c',
  walnut: '#b58463',
};

export const CATALOG: CatalogItem[] = [
  // ── Floors ──────────────────────────────────────────────
  { id: 'floor-oak', name: 'Honey Oak Planks', category: 'floor', price: 2, placement: 'floor-tile', blurb: 'Warm planks that creak in a friendly way.' },
  { id: 'floor-walnut', name: 'Walnut Planks', category: 'floor', price: 3, placement: 'floor-tile' },
  { id: 'floor-pink-tile', name: 'Strawberry Checker Tiles', category: 'floor', price: 3, placement: 'floor-tile' },
  { id: 'floor-mint-tile', name: 'Mint Kitchen Tiles', category: 'floor', price: 3, placement: 'floor-tile' },
  { id: 'floor-lav-carpet', name: 'Lavender Carpet', category: 'floor', price: 3, placement: 'floor-tile' },
  { id: 'floor-cream-carpet', name: 'Marshmallow Carpet', category: 'floor', price: 3, placement: 'floor-tile' },
  { id: 'floor-herringbone', name: 'Herringbone Parquet', category: 'floor', price: 4, placement: 'floor-tile', requires: { level: 3 } },
  { id: 'path-stone', name: 'Pebble Path', category: 'floor', price: 2, placement: 'floor-tile', outdoorFloor: true },
  { id: 'path-deck', name: 'Garden Deck', category: 'floor', price: 3, placement: 'floor-tile', outdoorFloor: true },
  { id: 'path-flowers', name: 'Flower Meadow', category: 'floor', price: 3, placement: 'floor-tile', outdoorFloor: true },

  // ── Walls (interior wallpaper side) ─────────────────────
  { id: 'wall-cream', name: 'Vanilla Plaster Wall', category: 'wall', price: 3, placement: 'wall-piece' },
  { id: 'wall-peach-stripe', name: 'Peach Stripe Wallpaper', category: 'wall', price: 4, placement: 'wall-piece' },
  { id: 'wall-pink-dots', name: 'Pink Polka Wallpaper', category: 'wall', price: 4, placement: 'wall-piece' },
  { id: 'wall-sage-leaf', name: 'Sage Leaf Wallpaper', category: 'wall', price: 4, placement: 'wall-piece' },
  { id: 'wall-lav-star', name: 'Lavender Star Wallpaper', category: 'wall', price: 4, placement: 'wall-piece' },
  { id: 'wall-wood', name: 'Cabin Wood Panels', category: 'wall', price: 5, placement: 'wall-piece' },
  { id: 'wall-brick', name: 'Rosy Brick Wall', category: 'wall', price: 5, placement: 'wall-piece', requires: { level: 2 } },
  { id: 'wall-fence', name: 'Picket Fence', category: 'wall', price: 2, placement: 'wall-piece', blurb: 'Low fence for gardens — no floor needed.' },
  { id: 'wall-railing', name: 'Balcony Railing', category: 'wall', price: 4, placement: 'wall-piece', blurb: 'A pretty balustrade for balconies and stair edges.' },

  // ── Openings ────────────────────────────────────────────
  { id: 'door-wood', name: 'Cottage Door', category: 'opening', price: 12, placement: 'opening', colors: [C.wood, C.sage, C.rose, '#c8694c', '#5e7a8f'] },
  { id: 'door-arch', name: 'Arched Garden Door', category: 'opening', price: 18, placement: 'opening', colors: [C.mint, C.lav, C.pink, '#c8694c', '#8f5f3f'], requires: { level: 2 } },
  { id: 'window-square', name: 'Four-Pane Window', category: 'opening', price: 10, placement: 'opening', colors: [C.cream, C.sage, C.pink, '#b98458', '#4f5d73'] },
  { id: 'window-arch', name: 'Arched Window', category: 'opening', price: 14, placement: 'opening', colors: [C.cream, C.lav, C.mint, '#b98458'] },
  { id: 'window-round', name: 'Porthole Window', category: 'opening', price: 12, placement: 'opening', colors: [C.cream, C.butter] },
  { id: 'window-curtain', name: 'Curtained Window', category: 'opening', price: 16, placement: 'opening', colors: [C.pink, C.sage, C.lav] },

  // ── Roof styles (per roof tile; see src/assets/roofs.tsx for shape, pitch and material) ─
  { id: 'roof-terracotta', name: 'Terracotta Barrel Tile', category: 'roof', price: 3, placement: 'roof', blurb: 'Half-round clay tiles, a mortared ridge and a sun-warmed glow.' },
  { id: 'roof-mint', name: 'Sage Standing Seam', category: 'roof', price: 3, placement: 'roof', blurb: 'Soft sage metal with crisp raised seams. Rain sounds lovely on it.' },
  { id: 'roof-pink', name: 'Cottage Pink Scallop', category: 'roof', price: 3, placement: 'roof', blurb: 'Rounded shingles on a gently flared cottage roof.' },
  { id: 'roof-slate', name: 'Charcoal Slate', category: 'roof', price: 4, placement: 'roof', blurb: 'Steep, slim slates with a lead ridge. Quietly elegant.' },
  { id: 'roof-shake', name: 'Cedar Shake Shingles', category: 'roof', price: 4, placement: 'roof', blurb: 'Hand-split wooden shakes with a timber ridge board.' },
  { id: 'roof-ceramic', name: 'Blue Glazed Ceramic', category: 'roof', price: 4, placement: 'roof', blurb: 'Glossy glazed tiles that catch the light.' },
  { id: 'roof-red', name: 'Classic Red Clay', category: 'roof', price: 3, placement: 'roof', blurb: 'Small plain tiles in tidy courses, white bargeboards.' },
  { id: 'roof-cream', name: 'Cream Pantile', category: 'roof', price: 4, placement: 'roof', blurb: 'Low, sunny S-shaped pantiles with deep eaves.' },
  { id: 'roof-moss', name: 'Botanical Moss Roof', category: 'roof', price: 5, placement: 'roof', requires: { level: 2 }, blurb: 'A soft living roof with ferns and tiny wildflowers.' },
  { id: 'plus-roof-kawara', name: 'Kawara Temple Roof', category: 'roof', price: 6, placement: 'roof', plus: true, blurb: 'Swept eaves, rounded kawara tiles and ornamental ridge ends.' },
  { id: 'plus-roof-victorian', name: 'Victorian Fish-Scale Roof', category: 'roof', price: 6, placement: 'roof', plus: true, blurb: 'A steep roof banded with fish-scale shingles and iron cresting.' },
  { id: 'roof-lav', name: 'Lilac Scallop Roof', category: 'roof', price: 3, placement: 'roof', retired: true },
  { id: 'roof-flat', name: 'Flat Terrace Roof', category: 'roof', price: 3, placement: 'roof' },

  // ── Stairs ──────────────────────────────────────────────
  { id: 'stairs-wood', name: 'Wooden Staircase', category: 'stairs', price: 40, placement: 'floor', size: [1, 2], requires: { upgrade: 'permit-floor-2' } },
  { id: 'stairs-pink', name: 'Carpeted Staircase', category: 'stairs', price: 55, placement: 'floor', size: [1, 2], requires: { upgrade: 'permit-floor-2' } },

  // ── Furniture ───────────────────────────────────────────
  { id: 'desk', name: 'Study Desk', category: 'furniture', price: 30, placement: 'floor', size: [2, 1], colors: [C.wood, C.cream, C.pink] },
  { id: 'desk-laptop', name: 'Desk with Laptop', category: 'furniture', price: 55, placement: 'floor', size: [2, 1], colors: [C.cream, C.wood, C.lav] },
  { id: 'desk-computer', name: 'Cozy Computer Desk', category: 'furniture', price: 80, placement: 'floor', size: [2, 1], colors: [C.wood, C.mint, C.pink], requires: { level: 2 } },
  { id: 'chair', name: 'Little Wooden Chair', category: 'furniture', price: 15, placement: 'floor', size: [1, 1], colors: [C.wood, C.sage, C.pink] },
  { id: 'armchair', name: 'Puffy Armchair', category: 'furniture', price: 45, placement: 'floor', size: [1, 1], colors: ['#e8eeb0', C.pink, C.lav] },
  { id: 'sofa', name: 'Cloud Sofa', category: 'furniture', price: 70, placement: 'floor', size: [2, 1], colors: [C.pink, C.sage, C.lav] },
  { id: 'bed', name: 'Snuggly Single Bed', category: 'furniture', price: 60, placement: 'floor', size: [1, 2], colors: [C.sage, C.pink, C.lav] },
  { id: 'bed-canopy', name: 'Princess Canopy Bed', category: 'furniture', price: 150, placement: 'floor', size: [2, 2], colors: [C.rose, C.lav, C.mint], requires: { level: 4 } },
  { id: 'bookshelf', name: 'Tall Bookshelf', category: 'furniture', price: 40, placement: 'floor', size: [1, 1], colors: [C.wood, C.walnut, C.cream] },
  { id: 'bookcase-low', name: 'Low Bookcase', category: 'furniture', price: 35, placement: 'floor', size: [2, 1], colors: [C.wood, C.cream, C.mint] },
  { id: 'wardrobe', name: 'Rosy Wardrobe', category: 'furniture', price: 50, placement: 'floor', size: [1, 1], colors: ['#d99a8e', C.cream, C.lav] },
  { id: 'dresser', name: 'Vanity Dresser', category: 'furniture', price: 45, placement: 'floor', size: [1, 1], colors: [C.cream, C.pink, C.wood] },
  { id: 'nightstand', name: 'Nightstand', category: 'furniture', price: 18, placement: 'floor', size: [1, 1], colors: [C.wood, C.cream, C.sage] },
  { id: 'coffee-table', name: 'Round Tea Table', category: 'furniture', price: 25, placement: 'floor', size: [1, 1], colors: [C.wood, C.cream, C.pink] },
  { id: 'dining-table', name: 'Dining Table', category: 'furniture', price: 45, placement: 'floor', size: [2, 1], colors: [C.wood, C.cream, C.walnut] },
  { id: 'piano', name: 'Pastel Upright Piano', category: 'furniture', price: 120, placement: 'floor', size: [2, 1], colors: ['#9fb0c9', C.pink, C.cream], requires: { level: 3 } },
  { id: 'tv-console', name: 'TV Console', category: 'furniture', price: 65, placement: 'floor', size: [2, 1], colors: [C.wood, C.cream, C.mint] },
  { id: 'beanbag', name: 'Squishy Beanbag', category: 'furniture', price: 25, placement: 'floor', size: [1, 1], colors: [C.butter, C.pink, C.mint] },
  { id: 'bench', name: 'Cushioned Bench', category: 'furniture', price: 30, placement: 'floor', size: [2, 1], colors: [C.rose, C.sage, C.lav] },
  { id: 'pet-bed', name: 'Companion Bed', category: 'furniture', price: 20, placement: 'floor', size: [1, 1], colors: [C.pink, C.sage, C.butter] },
  { id: 'cat-tree', name: 'Climbing Tower', category: 'furniture', price: 35, placement: 'floor', size: [1, 1], colors: [C.wood, C.lav] },
  { id: 'bathtub', name: 'Clawfoot Bathtub', category: 'furniture', price: 75, placement: 'floor', size: [2, 1], colors: ['#ffffff', C.pink, C.mint] },
  { id: 'fireplace', name: 'Brick Fireplace', category: 'furniture', price: 90, placement: 'floor', size: [2, 1], colors: ['#e8a597', C.cream], requires: { level: 3 } },
  { id: 'storage-boxes', name: 'Storage Boxes', category: 'furniture', price: 12, placement: 'floor', size: [1, 1], colors: [C.butter, C.pink, C.mint] },
  { id: 'record-player', name: 'Record Player Cabinet', category: 'furniture', price: 40, placement: 'floor', size: [1, 1], colors: [C.walnut, C.cream] },
  { id: 'stool', name: 'Mushroom Stool', category: 'furniture', price: 10, placement: 'floor', size: [1, 1], colors: ['#e88f8f', C.lav] },
  { id: 'easel', name: 'Painting Easel', category: 'furniture', price: 35, placement: 'floor', size: [1, 1], colors: [C.wood] },
  { id: 'loveseat', name: 'Scalloped Loveseat', category: 'furniture', price: 60, placement: 'floor', size: [2, 1], colors: [C.mint, C.butter, C.rose], blurb: 'A tufted little sofa for two (or one and a book).' },
  { id: 'display-cabinet', name: 'Glass Display Cabinet', category: 'furniture', price: 48, placement: 'floor', size: [1, 1], colors: [C.cream, C.sage, C.walnut] },
  { id: 'toilet', name: 'Cozy Toilet', category: 'furniture', price: 28, placement: 'floor', size: [1, 1], colors: ['#ffffff', C.mint, C.pink] },
  { id: 'bath-sink', name: 'Pedestal Basin', category: 'furniture', price: 26, placement: 'floor', size: [1, 1], colors: ['#ffffff', C.mint, C.pink] },
  { id: 'shower', name: 'Glass Shower', category: 'furniture', price: 70, placement: 'floor', size: [1, 1], colors: [C.sky, C.mint, C.pink], requires: { level: 2 } },
  { id: 'counter', name: 'Kitchen Counter & Sink', category: 'kitchen', price: 40, placement: 'floor', size: [1, 1], colors: [C.mint, C.cream, C.pink] },
  { id: 'stove', name: 'Little Stove', category: 'kitchen', price: 45, placement: 'floor', size: [1, 1], colors: [C.cream, C.mint, C.pink] },
  { id: 'fridge', name: 'Retro Fridge', category: 'kitchen', price: 55, placement: 'floor', size: [1, 1], colors: [C.mint, C.pink, C.butter] },
  { id: 'kitchen-shelf', name: 'Pantry Shelf', category: 'kitchen', price: 30, placement: 'floor', size: [1, 1], colors: [C.wood, C.cream] },
  { id: 'kitchen-sink', name: 'Farmhouse Sink', category: 'kitchen', price: 45, placement: 'floor', size: [1, 1], colors: [C.cream, C.sage, C.sky] },

  // ── Lighting ────────────────────────────────────────────
  { id: 'floor-lamp', name: 'Tulip Floor Lamp', category: 'lighting', price: 22, placement: 'floor', size: [1, 1], colors: [C.butter, C.pink, C.mint] },
  { id: 'mushroom-lamp', name: 'Mushroom Lamp', category: 'lighting', price: 18, placement: 'any', size: [1, 1], colors: ['#f08d8d', C.lav, C.butter] },
  { id: 'lantern', name: 'Paper Lantern', category: 'lighting', price: 16, placement: 'any', size: [1, 1], colors: [C.butter, C.pink] },
  { id: 'string-lights', name: 'Fairy String Lights', category: 'lighting', price: 20, placement: 'wall-decor', colors: [C.butter, C.pink] },
  { id: 'sconce', name: 'Wall Sconce', category: 'lighting', price: 16, placement: 'wall-decor', colors: [C.butter, C.mint] },

  // ── Rugs ────────────────────────────────────────────────
  { id: 'rug-round', name: 'Round Cozy Rug', category: 'rug', price: 20, placement: 'rug', size: [2, 2], colors: [C.sage, C.pink, C.lav] },
  { id: 'rug-stripe', name: 'Striped Runner', category: 'rug', price: 18, placement: 'rug', size: [2, 1], colors: [C.peach, C.mint, C.lav] },
  { id: 'rug-heart', name: 'Heart Rug', category: 'rug', price: 24, placement: 'rug', size: [2, 2], colors: [C.pink, C.rose] },
  { id: 'rug-cloud', name: 'Cloud Rug', category: 'rug', price: 24, placement: 'rug', size: [2, 2], colors: ['#ffffff', C.sky] },
  { id: 'bath-mat', name: 'Fluffy Mat', category: 'rug', price: 8, placement: 'rug', size: [1, 1], colors: [C.sage, C.pink] },

  // ── Plants ──────────────────────────────────────────────
  { id: 'plant-fern', name: 'Potted Fern', category: 'plant', price: 12, placement: 'any', size: [1, 1] },
  { id: 'plant-monstera', name: 'Monstera', category: 'plant', price: 20, placement: 'any', size: [1, 1] },
  { id: 'plant-cactus', name: 'Round Cactus', category: 'plant', price: 10, placement: 'any', size: [1, 1] },
  { id: 'plant-succulents', name: 'Succulent Trio', category: 'plant', price: 12, placement: 'any', size: [1, 1] },
  { id: 'plant-palm', name: 'Tall Parlor Palm', category: 'plant', price: 24, placement: 'any', size: [1, 1] },
  { id: 'plant-tulips', name: 'Tulip Pot', category: 'plant', price: 14, placement: 'any', size: [1, 1], colors: [C.rose, C.butter, C.lav] },
  { id: 'plant-bonsai', name: 'Tiny Bonsai', category: 'plant', price: 28, placement: 'any', size: [1, 1] },
  { id: 'plant-snake', name: 'Snake Plant', category: 'plant', price: 16, placement: 'any', size: [1, 1] },
  { id: 'plant-lavender', name: 'Lavender Planter', category: 'plant', price: 18, placement: 'any', size: [1, 1] },
  { id: 'plant-ficus', name: 'Little Ficus Tree', category: 'plant', price: 26, placement: 'any', size: [1, 1] },
  { id: 'balcony-planter', name: 'Balcony Flower Box', category: 'plant', price: 16, placement: 'any', size: [1, 1], colors: [C.rose, C.butter, C.lav] },
  { id: 'plant-hanging', name: 'Hanging Ivy', category: 'plant', price: 14, placement: 'wall-decor' },

  // ── Wall decor ──────────────────────────────────────────
  { id: 'poster', name: 'Mountain Poster', category: 'decor', price: 10, placement: 'wall-decor', colors: [C.sage, C.peach, C.lav] },
  { id: 'painting', name: 'Framed Flower Painting', category: 'decor', price: 22, placement: 'wall-decor', colors: [C.butter, C.pink] },
  { id: 'mirror', name: 'Round Mirror', category: 'decor', price: 18, placement: 'wall-decor', colors: [C.wood, C.pink] },
  { id: 'clock', name: 'Cuckoo-ish Clock', category: 'decor', price: 16, placement: 'wall-decor', colors: [C.mint, C.pink] },
  { id: 'wall-shelf', name: 'Wall Shelf with Books', category: 'decor', price: 14, placement: 'wall-decor', colors: [C.wood, C.cream] },
  { id: 'corkboard', name: 'Study Corkboard', category: 'decor', price: 12, placement: 'wall-decor' },
  { id: 'bunting', name: 'Pastel Bunting', category: 'decor', price: 10, placement: 'wall-decor', seasonal: true },

  // ── Garden ──────────────────────────────────────────────
  { id: 'garden-bench', name: 'Park Bench', category: 'garden', price: 25, placement: 'outdoor', size: [2, 1], colors: [C.wood, C.sage] },
  { id: 'fountain', name: 'Tiered Fountain', category: 'garden', price: 90, placement: 'outdoor', size: [2, 2], requires: { level: 3 } },
  { id: 'flower-bed', name: 'Flower Bed', category: 'garden', price: 15, placement: 'outdoor', size: [1, 1], colors: [C.rose, C.butter, C.lav] },
  { id: 'tree', name: 'Fluffy Tree', category: 'garden', price: 30, placement: 'outdoor', size: [1, 1], colors: ['#9fcf97', '#f7c1d3'] },
  { id: 'bush', name: 'Round Bush', category: 'garden', price: 12, placement: 'outdoor', size: [1, 1] },
  { id: 'mailbox', name: 'Mailbox', category: 'garden', price: 14, placement: 'outdoor', size: [1, 1], colors: [C.rose, C.sky] },
  { id: 'lamp-post', name: 'Lamp Post', category: 'garden', price: 22, placement: 'outdoor', size: [1, 1] },
  { id: 'birdbath', name: 'Bird Bath', category: 'garden', price: 20, placement: 'outdoor', size: [1, 1] },
  { id: 'pond', name: 'Lily Pond', category: 'garden', price: 45, placement: 'outdoor', size: [2, 2] },
  { id: 'veggie-patch', name: 'Veggie Patch', category: 'garden', price: 18, placement: 'outdoor', size: [1, 1] },
  { id: 'patio-set', name: 'Bistro Patio Set', category: 'garden', price: 55, placement: 'outdoor', size: [2, 2], colors: [C.mint, C.pink, C.butter] },
  { id: 'street-lamp', name: 'Old Town Street Lamp', category: 'garden', price: 32, placement: 'outdoor', size: [1, 1] },
  { id: 'pillar', name: 'Ivy Stone Column', category: 'garden', price: 30, placement: 'any', size: [1, 1], colors: ['#f3ece2', '#e8d6c3'] },
  { id: 'garden-bridge', name: 'Arched Garden Bridge', category: 'garden', price: 65, placement: 'outdoor', size: [2, 1], colors: [C.wood, '#e5896f', C.sage], requires: { level: 2 } },
  { id: 'stepping-stones', name: 'Stepping Stones', category: 'garden', price: 6, placement: 'outdoor', size: [1, 1] },

  // ── Village Garden collection (rendered from CC0 Kenney kits, see tools/sprites) ─
  { id: 'tree-pine', name: 'Cozy Pine', category: 'garden', price: 34, placement: 'outdoor', size: [1, 1], blurb: 'Evergreen and always cosy.' },
  { id: 'tree-oak', name: 'Shady Oak', category: 'garden', price: 38, placement: 'outdoor', size: [1, 1], blurb: 'A sturdy reading-shade tree.' },
  { id: 'tree-sakura', name: 'Sakura Tree', category: 'garden', price: 48, placement: 'outdoor', size: [1, 1], blurb: 'Soft pink blossoms all year.' },
  { id: 'tree-autumn', name: 'Maple in Autumn', category: 'garden', price: 40, placement: 'outdoor', size: [1, 1], seasonal: true, blurb: 'Golden leaves for slow afternoons.' },
  { id: 'tree-birch', name: 'Silver Birch', category: 'garden', price: 34, placement: 'outdoor', size: [1, 1], blurb: 'Pale bark, bright leaves.' },
  { id: 'garden-lantern', name: 'Iron Garden Lantern', category: 'garden', price: 26, placement: 'outdoor', size: [1, 1], blurb: 'Glows warmly at night.' },
  { id: 'market-stall', name: 'Market Stall', category: 'garden', price: 60, placement: 'outdoor', size: [1, 1], requires: { level: 2 }, blurb: 'A striped stall for your homegrown treats.' },
  { id: 'flower-cart', name: 'Flower Cart', category: 'garden', price: 44, placement: 'outdoor', size: [1, 1], blurb: 'A little cart overflowing with blooms.' },
  { id: 'log-pile', name: 'Firewood Pile', category: 'garden', price: 14, placement: 'outdoor', size: [1, 1], blurb: 'Stacked for winter evenings.' },
  { id: 'mossy-stump', name: 'Mushroom Stump', category: 'garden', price: 16, placement: 'outdoor', size: [1, 1], blurb: 'An old stump with a mushroom family.' },
  { id: 'garden-rocks', name: 'Garden Rocks', category: 'garden', price: 10, placement: 'outdoor', size: [1, 1], blurb: 'Mossy stones and tall grass.' },
  { id: 'garden-planter', name: 'Big Garden Planter', category: 'garden', price: 28, placement: 'outdoor', size: [1, 1], blurb: 'Terracotta pot with a blooming shrub.' },
  { id: 'campfire', name: 'Campfire Ring', category: 'garden', price: 30, placement: 'outdoor', size: [1, 1], blurb: 'Gather round for marshmallows.' },
  { id: 'camp-tent', name: 'Camping Tent', category: 'garden', price: 70, placement: 'outdoor', size: [2, 2], requires: { level: 2 }, blurb: 'A weekend study retreat.' },
  { id: 'pumpkin-patch', name: 'Pumpkin Patch', category: 'garden', price: 18, placement: 'outdoor', size: [1, 1], seasonal: true, blurb: 'Seasonal harvest corner.' },
  { id: 'hedge-row', name: 'Hedge Row', category: 'garden', price: 22, placement: 'outdoor', size: [2, 1], blurb: 'A neat green garden border.' },

  // ── StudyLand Plus · Atelier & Wisteria Garden (see src/game/plans.ts) ─
  { id: 'plus-writing-desk', name: 'Atelier Writing Bureau', category: 'furniture', price: 90, placement: 'floor', size: [2, 1], colors: ['#8f5f3f', '#b98458', '#5f6f63'], plus: true, blurb: 'Pigeonholes for letters and a brass lamp for late pages.' },
  { id: 'plus-velvet-sofa', name: 'Velvet Channel Sofa', category: 'furniture', price: 110, placement: 'floor', size: [2, 1], colors: ['#6f8f7a', '#b27c74', '#8a86b0'], plus: true, blurb: 'Deep velvet, brass feet and a folded wool throw.' },
  { id: 'plus-reading-chair', name: 'Wingback Reading Chair', category: 'furniture', price: 70, placement: 'floor', size: [1, 1], colors: ['#b27c74', '#6f8f7a', '#c9a86a'], plus: true, blurb: 'High wings for a quiet chapter.' },
  { id: 'plus-arched-bookcase', name: 'Arched Library Bookcase', category: 'furniture', price: 85, placement: 'floor', size: [1, 1], colors: ['#8f5f3f', '#d9c4a3', '#5f6f63'], plus: true, blurb: 'Floor-to-ceiling shelves under a soft arch.' },
  { id: 'plus-glass-lamp', name: 'Glass Globe Lamp', category: 'lighting', price: 40, placement: 'floor', size: [1, 1], colors: ['#fbe3b4', '#f3d2d6', '#d8e8e0'], plus: true, blurb: 'A hand-blown globe that glows like a small moon.' },
  { id: 'plus-terrarium', name: 'Terrarium Cabinet', category: 'decor', price: 60, placement: 'floor', size: [1, 1], colors: ['#8f5f3f', '#d9c4a3'], plus: true, blurb: 'A tiny forest under glass, with one red mushroom.' },
  { id: 'plus-tea-cart', name: 'Brass Tea Trolley', category: 'kitchen', price: 55, placement: 'floor', size: [1, 1], colors: ['#8f5f3f', '#d9c4a3'], plus: true, blurb: 'Tea, lemon cake and two library books.' },
  { id: 'plus-globe', name: 'Explorer’s Globe', category: 'decor', price: 45, placement: 'floor', size: [1, 1], colors: ['#8fb3bd', '#c9b48a'], plus: true, blurb: 'Turns slowly while you plan your next trip.' },
  { id: 'plus-garden-arbor', name: 'Wisteria Arbour', category: 'garden', price: 120, placement: 'outdoor', size: [2, 1], colors: ['#b9916a', '#e9e2d4'], plus: true, blurb: 'A shaded bench under hanging lilac blooms.' },
  { id: 'plus-koi-pond', name: 'Koi Pond & Lantern', category: 'garden', price: 110, placement: 'outdoor', size: [2, 2], plus: true, blurb: 'Two koi, three lily pads and a stone lantern.' },
  { id: 'plus-topiary', name: 'Topiary Urn', category: 'garden', price: 40, placement: 'outdoor', size: [1, 1], colors: ['#7fa88f', '#9bb98a'], plus: true, blurb: 'Clipped twice a season, admired daily.' },
  { id: 'plus-garden-lanterns', name: 'Paper Lantern Pole', category: 'garden', price: 36, placement: 'outdoor', size: [1, 1], colors: ['#f7e3c2', '#f3cfd2'], plus: true, blurb: 'Three lanterns that sway in the evening breeze.' },
  { id: 'plus-paint-forest', name: 'Forest Lichen Exterior', category: 'paint', price: 40, placement: 'none', plus: true },
  { id: 'plus-paint-dusk', name: 'Dusk Rose Exterior', category: 'paint', price: 40, placement: 'none', plus: true },

  // ── Exterior paint (one-time unlock, applies house-wide) ─
  { id: 'paint-cream', name: 'Cream Exterior', category: 'paint', price: 0, placement: 'none' },
  { id: 'paint-pink', name: 'Strawberry Milk Exterior', category: 'paint', price: 40, placement: 'none' },
  { id: 'paint-peach', name: 'Peach Exterior', category: 'paint', price: 40, placement: 'none' },
  { id: 'paint-mint', name: 'Mint Exterior', category: 'paint', price: 40, placement: 'none' },
  { id: 'paint-lav', name: 'Lilac Exterior', category: 'paint', price: 40, placement: 'none' },
  { id: 'paint-sky', name: 'Sky Exterior', category: 'paint', price: 40, placement: 'none' },

  // ── Wall materials (one-time unlock, applies house-wide; exterior paint colours them) ─
  { id: 'facade-siding', name: 'Lap Siding', category: 'facade', price: 0, placement: 'none', blurb: 'Painted clapboards with soft shadow lines.' },
  { id: 'facade-plaster', name: 'Smooth Plaster', category: 'facade', price: 35, placement: 'none', blurb: 'Hand-troweled lime plaster with a faint speckle.' },
  { id: 'facade-board', name: 'Board & Batten', category: 'facade', price: 35, placement: 'none', blurb: 'Tall boards with neat battens, barn-cottage style.' },
  { id: 'facade-brick', name: 'Old Brick', category: 'facade', price: 50, placement: 'none', blurb: 'Warm brick; your paint colour becomes the mortar.' },
  { id: 'facade-stone', name: 'Fieldstone', category: 'facade', price: 60, placement: 'none', requires: { level: 2 }, blurb: 'Rounded river stones set in paint-tinted lime.' },
  { id: 'facade-timber', name: 'Timber Frame', category: 'facade', price: 60, placement: 'none', requires: { level: 2 }, blurb: 'Dark oak beams over painted plaster panels.' },
  { id: 'plus-facade-shingle', name: 'Cedar Shingle Siding', category: 'facade', price: 45, placement: 'none', plus: true, blurb: 'Coastal cottage shingles that weather beautifully.' },

  // ── Roof colours (one-time unlock, applies to every roof) ─
  { id: 'roofc-terracotta', name: 'Terracotta', category: 'roofcolor', price: 30, placement: 'none' },
  { id: 'roofc-sage', name: 'Sage Green', category: 'roofcolor', price: 30, placement: 'none' },
  { id: 'roofc-pink', name: 'Cottage Pink', category: 'roofcolor', price: 30, placement: 'none' },
  { id: 'roofc-charcoal', name: 'Dark Charcoal', category: 'roofcolor', price: 30, placement: 'none' },
  { id: 'roofc-cedar', name: 'Natural Cedar', category: 'roofcolor', price: 30, placement: 'none' },
  { id: 'roofc-blue', name: 'Ceramic Blue', category: 'roofcolor', price: 30, placement: 'none' },
  { id: 'roofc-red', name: 'Classic Red', category: 'roofcolor', price: 30, placement: 'none' },
  { id: 'roofc-cream', name: 'Cream', category: 'roofcolor', price: 30, placement: 'none' },
  { id: 'roofc-moss', name: 'Moss', category: 'roofcolor', price: 30, placement: 'none' },
  { id: 'roofc-indigo', name: 'Ink Indigo', category: 'roofcolor', price: 30, placement: 'none' },
  { id: 'roofc-plum', name: 'Victorian Plum', category: 'roofcolor', price: 30, placement: 'none' },
  { id: 'plus-roofc-verdigris', name: 'Copper Verdigris', category: 'roofcolor', price: 40, placement: 'none', plus: true },

  // ── Architectural decorations (one-time unlock, switch on or off) ─
  { id: 'decor-chimney', name: 'Brick Chimney', category: 'exdecor', price: 30, placement: 'none', blurb: 'A chimney with a little curl of smoke.' },
  { id: 'decor-shutters', name: 'Window Shutters', category: 'exdecor', price: 30, placement: 'none', blurb: 'Louvred shutters beside every outside window.' },
  { id: 'decor-ivy', name: 'Climbing Ivy', category: 'exdecor', price: 20, placement: 'none', blurb: 'Ivy that wanders up a few of your walls.' },
  { id: 'decor-lantern', name: 'Porch Lanterns', category: 'exdecor', price: 20, placement: 'none', blurb: 'A warm lantern beside each front door.' },
  { id: 'decor-weathervane', name: 'Rooster Weathervane', category: 'exdecor', price: 25, placement: 'none', blurb: 'Points wherever the wind (and your mood) goes.' },
  { id: 'plus-decor-trim', name: 'Gingerbread Trim', category: 'exdecor', price: 40, placement: 'none', plus: true, blurb: 'Scalloped lace trim along the eaves.' },

  // ── Land & construction permits ─────────────────────────
  { id: 'land-10', name: 'Land Expansion · 10×10', category: 'upgrade', price: 120, placement: 'none', retired: true, blurb: 'Legacy square expansion — replaced by land blocks.' },
  { id: 'land-12', name: 'Land Expansion · 12×12', category: 'upgrade', price: 250, placement: 'none', retired: true, requires: { upgrade: 'land-10', level: 3 } },
  { id: 'land-14', name: 'Land Expansion · 14×14', category: 'upgrade', price: 400, placement: 'none', retired: true, requires: { upgrade: 'land-12', level: 5 } },
  { id: 'land-16', name: 'Land Expansion · 16×16', category: 'upgrade', price: 600, placement: 'none', retired: true, requires: { upgrade: 'land-14', level: 8 } },
  { id: 'permit-floor-2', name: 'Second Floor Permit', category: 'upgrade', price: 150, placement: 'none', requires: { level: 2 }, blurb: 'Build a second storey, stairs and balconies.' },
  { id: 'permit-floor-3', name: 'Third Floor Permit', category: 'upgrade', price: 350, placement: 'none', requires: { upgrade: 'permit-floor-2', level: 5 }, blurb: 'Reach for the clouds with a third storey.' },
];

// what is in the Plus collections is decided in one place (game/plans PLUS_CONTENT), not per row
for (const i of CATALOG) i.plus = isPlus('item', i.id) || undefined;

export const CATALOG_BY_ID: Record<string, CatalogItem> = Object.fromEntries(CATALOG.map((i) => [i.id, i]));
export const getItem = (id: string): CatalogItem | undefined => CATALOG_BY_ID[id];

export const LAND_UPGRADES: Array<{ id: string; size: number }> = [
  { id: 'land-10', size: 10 },
  { id: 'land-12', size: 12 },
  { id: 'land-14', size: 14 },
  { id: 'land-16', size: 16 },
];

export const CATEGORY_LABEL: Record<Category, string> = {
  floor: 'Floors & paths',
  wall: 'Walls & fences',
  roof: 'Roof styles',
  opening: 'Doors & windows',
  stairs: 'Stairs',
  furniture: 'Furniture',
  kitchen: 'Kitchen',
  plant: 'Plants',
  lighting: 'Lighting',
  rug: 'Rugs',
  decor: 'Wall decor',
  garden: 'Garden',
  paint: 'Exterior paint',
  facade: 'Wall materials',
  roofcolor: 'Roof colours',
  exdecor: 'Decorations',
  upgrade: 'Land & permits',
};

export const isConsumable = (i: CatalogItem) => i.placement !== 'none';
/** Bought once and applied house-wide (paint, wall materials, roof colours, decorations, permits). */
export const ONE_TIME_CATEGORIES: ReadonlySet<Category> = new Set<Category>(['paint', 'facade', 'roofcolor', 'exdecor', 'upgrade']);
export const isOneTime = (i: CatalogItem | undefined) => !!i && ONE_TIME_CATEGORIES.has(i.category);
/** Free exterior defaults every player starts with. */
export const STARTER_EXTERIOR = ['paint-cream', 'facade-siding'] as const;
