import type { HeroChip, HeroChipLayout, HeroChipMotion, Product } from "../data/types";
import { SHOWCASE_IMAGES } from "../data/showcaseImages";

export const SHOWCASE_STAGE = {
  width: 900,
  height: 560,
  anchorX: 450,
  anchorY: 560 * 0.52,
} as const;

export const SHOWCASE_MOTION_BOUNDS = {
  scatterSpread: { min: 0.65, max: 1.35, step: 0.05 },
  durationMs: { min: 200, max: 2000, step: 50 },
  tiltDeg: { min: 0, max: 55, step: 1 },
} as const;

export const DEFAULT_SHOWCASE_MOTION: Required<HeroChipMotion> = {
  scatterSpread: 1,
  durationMs: 1100,
  tiltDeg: 28,
};

export const HERO_CHIP_BOUNDS = {
  bx: { min: -900, max: 900 },
  by: { min: -560, max: 560 },
  z: { min: -40, max: 40 },
  size: { min: 30, max: 360 },
} as const;

export interface ShowcaseItem extends HeroChip {
  product: Product;
  className: string;
}

export interface ScatterPlacement {
  x: number;
  y: number;
  rotation: number;
}

const DEFAULT_SLOTS: Array<HeroChip & { match: string; className?: string }> = [
  { match: "jagadamba water tank", productId: "", bx: -40, by: -160, z: 3 },
  { match: "black tank", productId: "", bx: 44, by: -150, z: 4, className: "chip-tank chip-tank-b" },
  { match: "borewell", productId: "", bx: 110, by: -130, z: 2 },
  { match: "ug drainage", productId: "", bx: 138, by: -110, z: 2 },
  { match: "hdpe pipe", productId: "", bx: 148, by: -90, z: 2 },
  { match: "ns upvc", productId: "", bx: -116, by: -140, z: 2, className: "chip-pipe chip-pipe-lg" },
  { match: "cpvc pipe sdr", productId: "", bx: -156, by: -120, z: 2 },
  { match: "pvc pipe (commercial)", productId: "", bx: -186, by: -100, z: 1 },
  { match: "cpvc elbow 90", productId: "", bx: -59, by: 50, z: 4 },
  { match: "cpvc elbow 45", productId: "", bx: -156, by: 20, z: 4 },
  { match: "cross tee", productId: "", bx: -213, by: 36, z: 4 },
  { match: "cpvc union", productId: "", bx: -213, by: 24, z: 4 },
  { match: "concealed valve", productId: "", bx: -107, by: 6, z: 4 },
  { match: "reducing tee", productId: "", bx: -55, by: -5, z: 4 },
  { match: "male thread", productId: "", bx: 23, by: -11, z: 4 },
  { match: "double tee", productId: "", bx: 6, by: 55, z: 4 },
  { match: "single tee", productId: "", bx: 68, by: 46, z: 4 },
  { match: "coupler", productId: "", bx: 120, by: 32, z: 4 },
  { match: "bend 45", productId: "", bx: 146, by: -34, z: 4 },
  { match: "end cap", productId: "", bx: 177, by: 46, z: 4 },
  { match: "p trap", productId: "", bx: 198, by: -8, z: 4 },
];

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function finite(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function round(value: number, places = 1): number {
  const factor = 10 ** places;
  return Math.round(value * factor) / factor;
}

export function normalizeShowcaseMotion(motion?: HeroChipMotion | null): Required<HeroChipMotion> {
  return {
    scatterSpread: round(clamp(finite(motion?.scatterSpread, DEFAULT_SHOWCASE_MOTION.scatterSpread), SHOWCASE_MOTION_BOUNDS.scatterSpread.min, SHOWCASE_MOTION_BOUNDS.scatterSpread.max), 2),
    durationMs: Math.round(clamp(finite(motion?.durationMs, DEFAULT_SHOWCASE_MOTION.durationMs), SHOWCASE_MOTION_BOUNDS.durationMs.min, SHOWCASE_MOTION_BOUNDS.durationMs.max)),
    tiltDeg: Math.round(clamp(finite(motion?.tiltDeg, DEFAULT_SHOWCASE_MOTION.tiltDeg), SHOWCASE_MOTION_BOUNDS.tiltDeg.min, SHOWCASE_MOTION_BOUNDS.tiltDeg.max)),
  };
}

/** Normalize untrusted/imported layout rows and omit absent optional sizes. */
export function normalizeHeroChip(chip: HeroChip): HeroChip | null {
  if (!chip || typeof chip.productId !== "string" || !chip.productId.trim()) return null;
  const normalized: HeroChip = {
    productId: chip.productId,
    bx: round(clamp(finite(chip.bx, 0), HERO_CHIP_BOUNDS.bx.min, HERO_CHIP_BOUNDS.bx.max)),
    by: round(clamp(finite(chip.by, 0), HERO_CHIP_BOUNDS.by.min, HERO_CHIP_BOUNDS.by.max)),
    z: Math.round(clamp(finite(chip.z, 1), HERO_CHIP_BOUNDS.z.min, HERO_CHIP_BOUNDS.z.max)),
  };
  if (typeof chip.w === "number" && Number.isFinite(chip.w)) {
    normalized.w = Math.round(clamp(chip.w, HERO_CHIP_BOUNDS.size.min, HERO_CHIP_BOUNDS.size.max));
  }
  if (typeof chip.h === "number" && Number.isFinite(chip.h)) {
    normalized.h = Math.round(clamp(chip.h, HERO_CHIP_BOUNDS.size.min, HERO_CHIP_BOUNDS.size.max));
  }
  return normalized;
}

export function productChipClass(product: Product): string {
  const name = product.name.toLowerCase();
  if (product.category === "Water Tank") return name.includes("black") ? "chip-tank chip-tank-b" : "chip-tank";
  if (["HDPE Pipe", "PVC Pipe", "CPVC Pipe"].includes(product.category)) {
    return name.includes("ns upvc") ? "chip-pipe chip-pipe-lg" : "chip-pipe";
  }
  return "chip-round";
}

export function defaultChipSize(product: Product, className = productChipClass(product)): { w: number; h: number } {
  const image = SHOWCASE_IMAGES[product.image];
  if (image) {
    const tank = className.includes("chip-tank"), pipe = className.includes("chip-pipe");
    const maxW = tank ? 140 : pipe ? 85 : 90;
    const maxH = tank ? 180 : pipe ? 205 : 82;
    const ratio = Math.min(maxW / image.width, maxH / image.height);
    return { w: Math.round(image.width * ratio), h: Math.round(image.height * ratio) };
  }
  if (className.includes("chip-tank-b")) return { w: 104, h: 142 };
  if (className.includes("chip-tank")) return { w: 122, h: 158 };
  if (className.includes("chip-pipe-lg")) return { w: 76, h: 190 };
  if (className.includes("chip-pipe")) return { w: 56, h: 150 };
  return { w: 76, h: 76 };
}

/** The first arc layout is recognized only to upgrade untouched saved layouts. */
function previousArcPortrait(products: Product[]): HeroChip[] {
  const tanks = products.filter(p => p.category === "Water Tank");
  const pipes = products.filter(p => ["HDPE Pipe", "PVC Pipe", "CPVC Pipe"].includes(p.category));
  const fittings = products.filter(p => !tanks.includes(p) && !pipes.includes(p));
  const result: HeroChip[] = [];
  tanks.forEach((product,index) => {
    const size = defaultChipSize(product);
    result.push({ productId: product.id, bx: (index-(tanks.length-1)/2)*144, by: -4-size.h/2, z: 2 });
  });
  const leftCount = Math.ceil(pipes.length/2);
  pipes.forEach((product,index) => {
    const left = index < leftCount;
    const slot = left ? index : index-leftCount;
    const size = defaultChipSize(product);
    const perSide = left ? leftCount : pipes.length-leftCount;
    const depth = slot/Math.max(1,perSide-1);
    const x = tanks.length ? (left ? -1 : 1)*(tanks.length*72+32+slot*70) : (index-(pipes.length-1)/2)*78;
    result.push({ productId: product.id, bx: x, by: 8+54*depth*depth-size.h/2, z: 1 });
  });
  const rows = Math.ceil(fittings.length/7);
  let offset = 0;
  for(let row=0; row<rows; row++) {
    const count = row===0 ? fittings.length-(rows-1)*7 : 7;
    const halfWidth = Math.min((count-1)*53,230+row*80);
    for(let index=0; index<count; index++) {
      const product=fittings[offset++], size=defaultChipSize(product);
      const seat=count===1 ? 0 : index/(count-1)*2-1;
      const arc=Math.sqrt(Math.max(0,1-seat*seat));
      result.push({ productId:product.id, bx:round(seat*halfWidth), by:round(42+row*66+(59+row*29)*arc-size.h/2), z:3+row });
    }
  }
  return result;
}

/** Compact, bottom-aligned rows: tall centre, paired pipe wings, seated fittings. */
export function arrangeHeroChips(products: Product[]): HeroChip[] {
  const tanks = products.filter(product => product.category === 'Water Tank');
  const pipes = products.filter(product => ['HDPE Pipe', 'PVC Pipe', 'CPVC Pipe'].includes(product.category));
  const fittings = products.filter(product => !tanks.includes(product) && !pipes.includes(product));
  const result: HeroChip[] = [];
  const place = (product: Product, x: number, bottom: number, height: number, z: number, maxWidth = Infinity) => {
    const natural = defaultChipSize(product);
    const scale = Math.min(height / natural.h, maxWidth / natural.w);
    const w = Math.round(natural.w * scale), h = Math.round(natural.h * scale);
    result.push({productId:product.id,bx:round(x),by:round(bottom-h/2),w,h,z});
  };
  tanks.forEach((product,index) => place(product,(index-(tanks.length-1)/2)*129,0,180,2));
  const centrePipe = pipes.length % 2 ? pipes.find(product => product.category === 'CPVC Pipe') ?? pipes[pipes.length-1] : undefined;
  if(centrePipe) place(centrePipe,0,-12,tanks.length ? 224 : 205,1);
  pipes.filter(product => product !== centrePipe).forEach((product,index) => {
    const layer = Math.floor(index/2);
    const side = index%2 ? 1 : -1;
    const x = side*((tanks.length ? tanks.length*64 : 0)+28+layer*46);
    place(product,x,layer*10,210-layer*22,1);
  });
  const rows = Math.ceil(fittings.length/7);
  let offset=0;
  for(let row=0;row<rows;row++) {
    const count = row===0 ? fittings.length-(rows-1)*7 : 7;
    const seated = fittings.slice(offset,offset+count);
    offset+=count;
    const height=rows===1 ? 76 : 74+row*6;
    const widths=seated.map(product=>{const size=defaultChipSize(product);return Math.round(size.w*Math.min(height/size.h,82/size.w));});
    const gap=-4;
    const total=widths.reduce((sum,width)=>sum+width,0)+gap*Math.max(0,count-1);
    let left=-total/2;
    seated.forEach((product,index)=>{
      const x=left+widths[index]/2;
      const seat=count===1 ? 0 : x/(total/2);
      const bottom=40+row*53+(18+row*6)*(1-seat*seat);
      place(product,x,bottom,height,3+row,82);
      left+=widths[index]+gap;
    });
  }
  return result;
}

/** Fill the shipped group with complementary silhouettes, keeping manual selections intact. */
function completePortraitGroup(products: Product[], selected: Product[]): Product[] {
  const result=[...selected];
  for(const name of ['HDPE PE100 Pipe','CPVC Reducer Bush','PVC End Cap']) {
    const product=products.find(item=>item.name.toLowerCase()===name.toLowerCase());
    if(product && !result.some(item=>item.id===product.id) && result.length<24) result.push(product);
  }
  return result;
}

/** Recognize the previous automatic rows so only untouched arrangements migrate. */
function previousRowPortrait(products: Product[]): HeroChip[] {
  const tanks=products.filter(p=>p.category==='Water Tank');
  const pipes=products.filter(p=>['HDPE Pipe','PVC Pipe','CPVC Pipe'].includes(p.category));
  const fittings=products.filter(p=>!tanks.includes(p)&&!pipes.includes(p));
  const columns=Math.min(7,Math.max(1,Math.ceil(fittings.length/2))), leftCount=Math.ceil(pipes.length/2);
  return products.map(product=>{
    const size=defaultChipSize(product), tank=tanks.indexOf(product), pipe=pipes.indexOf(product), fitting=fittings.indexOf(product);
    if(tank>=0) return {productId:product.id,bx:(tank-(tanks.length-1)/2)*154,by:-26-size.h/2,z:2};
    if(pipe>=0) return {productId:product.id,bx:(pipe<leftCount?-1:1)*(192+(pipe<leftCount?pipe:pipe-leftCount)*94),by:-26-size.h/2,z:1};
    const row=Math.floor(fitting/columns), count=Math.min(columns,fittings.length-row*columns);
    return {productId:product.id,bx:((fitting%columns)-(count-1)/2)*108,by:76+row*106-size.h/2,z:3};
  });
}

export function buildDefaultHeroChips(products: Product[]): HeroChip[] {
  const chips: HeroChip[] = [];
  const used = new Set<string>();
  for (const slot of DEFAULT_SLOTS) {
    const product = products.find((candidate) => candidate.name.toLowerCase().includes(slot.match));
    if (!product || used.has(product.id)) continue;
    used.add(product.id);
    chips.push({ productId: product.id, bx: slot.bx, by: slot.by, z: slot.z });
  }
  let extra = 0;
  for (const product of products) {
    if (chips.length >= 24) break;
    if (used.has(product.id) || !product.featured) continue;
    used.add(product.id);
    const angle = (extra / 10) * Math.PI * 2;
    chips.push({ productId: product.id, bx: Math.cos(angle) * 260, by: Math.sin(angle) * 60, z: 1 });
    extra += 1;
  }
  const selected = chips.flatMap(chip => { const product = products.find(p => p.id===chip.productId); return product ? [product] : []; });
  return arrangeHeroChips(completePortraitGroup(products,selected));
}

/** `undefined` means use defaults; a saved layout with zero chips stays empty. */
export function resolveShowcaseItems(products: Product[], layout?: HeroChipLayout): ShowcaseItem[] {
  let source = layout === undefined ? buildDefaultHeroChips(products) : layout.chips;
  const byId = new Map(products.map((product) => [product.id, product]));
  if(layout && source.length>=3) {
    const selected=source.flatMap(chip=>{const product=byId.get(chip.productId);return product?[product]:[];});
    const previous=new Map(previousArcPortrait(selected).map(chip=>[chip.productId,chip]));
    if(source.every(chip=>{const old=previous.get(chip.productId);return old && chip.w===undefined && chip.h===undefined && chip.z===old.z && Math.abs(chip.bx-old.bx)<.1 && Math.abs(chip.by-old.by)<.1;})) source=arrangeHeroChips(completePortraitGroup(products,selected));
  }
  if(layout && layout.composition!=='family-arc' && source.length>=3) {
    const selected=source.flatMap(chip=>{const product=byId.get(chip.productId);return product?[product]:[];});
    const previous=new Map(previousRowPortrait(selected).map(chip=>[chip.productId,chip]));
    if(source.every(chip=>{const old=previous.get(chip.productId);return old && chip.w===undefined && chip.h===undefined && chip.z===old.z && Math.abs(chip.bx-old.bx)<.1 && Math.abs(chip.by-old.by)<.1;})) source=arrangeHeroChips(completePortraitGroup(products,selected));
  }
  // Upgrade the shipped legacy portrait, including saved subsets, without moving custom layouts.
  if (layout && layout.imageBounds !== "trimmed" && source.length >= 8) {
    const legacy = source.filter(chip => {
      const product = byId.get(chip.productId);
      const slot = product && DEFAULT_SLOTS.find(item => product.name.toLowerCase().includes(item.match));
      return slot && Math.abs(chip.bx-slot.bx)<1 && Math.abs(chip.by-slot.by)<1;
    });
    if (legacy.length/source.length >= .85) source = arrangeHeroChips(completePortraitGroup(products,source.flatMap(chip => { const product=byId.get(chip.productId); return product?[product]:[]; })));
  }
  const used = new Set<string>();
  const items: ShowcaseItem[] = [];
  for (const rawChip of source) {
    const chip = normalizeHeroChip(rawChip);
    if (!chip || used.has(chip.productId)) continue;
    const product = byId.get(chip.productId);
    if (!product) continue;
    used.add(chip.productId);
    const slot = DEFAULT_SLOTS.find((candidate) => product.name.toLowerCase().includes(candidate.match));
    items.push({ ...chip, product, className: slot?.className ?? productChipClass(product) });
  }
  return items;
}

function stableUnit(seed: string): number {
  let hash = 2166136261;
  for (let index = 0; index < seed.length; index += 1) {
    hash ^= seed.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0) / 4294967295;
}

/** Two balanced rings, with deterministic separation for differently sized products. */
export function buildScatterPlacements(
  items: Array<Pick<ShowcaseItem, "productId" | "bx" | "by" | "className" | "product"> & Partial<Pick<ShowcaseItem, "w" | "h">>>,
  motion: HeroChipMotion = DEFAULT_SHOWCASE_MOTION,
): Map<string, ScatterPlacement> {
  const settings = normalizeShowcaseMotion(motion);
  const ordered = [...items].sort((a, b) => Math.atan2(a.bx, -a.by) - Math.atan2(b.bx, -b.by));
  const placements = new Map<string, ScatterPlacement>();
  const largeItems = ordered.filter((item) => /chip-(tank|pipe|coil)/.test(item.className));
  const smallItems = ordered.filter((item) => !largeItems.includes(item));
  ordered.forEach((item) => {
    const large = largeItems.includes(item);
    const ring = large ? largeItems : smallItems;
    const slot = 360 / Math.max(ring.length, 1);
    const jitter = (stableUnit(`${item.productId}:angle`) * 2 - 1) * slot * .08;
    const angle = ring.indexOf(item) * slot + (large ? 0 : 15) + jitter;
    const radians = (angle * Math.PI) / 180;
    const baseDistance = large
      ? 320 + stableUnit(`${item.productId}:distance`) * 12
      : 165 + stableUnit(`${item.productId}:distance`) * 12;
    const distance = baseDistance * settings.scatterSpread;
    placements.set(item.productId, {
      x: Math.sin(radians) * distance,
      y: -Math.cos(radians) * distance * 0.78,
      rotation: (stableUnit(`${item.productId}:tilt`) * 2 - 1) * settings.tiltDeg,
    });
  });
  const boxes = ordered.map((item) => {
    const point = placements.get(item.productId)!;
    const size = defaultChipSize(item.product, item.className);
    const radians = point.rotation * Math.PI / 180;
    const cos = Math.abs(Math.cos(radians)), sin = Math.abs(Math.sin(radians));
    const w = item.w ?? size.w, h = item.h ?? size.h;
    return { point, halfW: (w * cos + h * sin) / 2 + 6, halfH: (w * sin + h * cos) / 2 + 6 };
  });
  // Relax colliding boxes once per layout change, never during animation.
  for (let iteration = 0; iteration < 70; iteration += 1) {
    let collisions = 0;
    for (let a = 0; a < boxes.length; a += 1) {
      for (let b = a + 1; b < boxes.length; b += 1) {
        const first = boxes[a], second = boxes[b];
        const dx = second.point.x - first.point.x, dy = second.point.y - first.point.y;
        const overlapX = first.halfW + second.halfW - Math.abs(dx);
        const overlapY = first.halfH + second.halfH - Math.abs(dy);
        if (overlapX <= 0 || overlapY <= 0) continue;
        collisions += 1;
        if (overlapX < overlapY) {
          const shift = (overlapX / 2 + .05) * (dx < 0 ? -1 : 1);
          first.point.x -= shift; second.point.x += shift;
        } else {
          const shift = (overlapY / 2 + .05) * (dy < 0 ? -1 : 1);
          first.point.y -= shift; second.point.y += shift;
        }
      }
    }
    if (!collisions) break;
  }
  return placements;
}

export function interpolatePlacement(
  item: Pick<ShowcaseItem, "bx" | "by">,
  scatter: ScatterPlacement | undefined,
  progress: number,
): ScatterPlacement {
  const target = scatter ?? { x: item.bx, y: item.by, rotation: 0 };
  return {
    x: item.bx + (target.x - item.bx) * progress,
    y: item.by + (target.y - item.by) * progress,
    rotation: target.rotation * progress,
  };
}

export interface ShowcaseFramePlacement extends ScatterPlacement { scale: number }

/** Fit actual rotated bounds on every frame. No DOM measurement or competing camera transition. */
export function buildShowcaseFrame(
  items: ShowcaseItem[],
  scatter: Map<string, ScatterPlacement>,
  width: number,
  height: number,
  progress: number,
): Map<string, ShowcaseFramePlacement> {
  const frame = new Map<string, ShowcaseFramePlacement>();
  if (!items.length || width <= 0 || height <= 0) return frame;
  const positions = items.map((item) => {
    const point = interpolatePlacement(item, scatter.get(item.productId), clamp(progress, 0, 1));
    const size = defaultChipSize(item.product, item.className);
    const radians = point.rotation * Math.PI / 180;
    const cos = Math.abs(Math.cos(radians)), sin = Math.abs(Math.sin(radians));
    const w = item.w ?? size.w, h = item.h ?? size.h;
    return { item, point, halfW: (w * cos + h * sin) / 2, halfH: (w * sin + h * cos) / 2 };
  });
  const minX = Math.min(...positions.map(({ point, halfW }) => point.x - halfW));
  const maxX = Math.max(...positions.map(({ point, halfW }) => point.x + halfW));
  const minY = Math.min(...positions.map(({ point, halfH }) => point.y - halfH));
  const maxY = Math.max(...positions.map(({ point, halfH }) => point.y + halfH));
  const padding = Math.min(32, width * .06, height * .06);
  const scale = Math.min(1.3, (width - padding * 2) / Math.max(1, maxX - minX), (height - padding * 2) / Math.max(1, maxY - minY));
  for (const { item, point } of positions) {
    frame.set(item.productId, {
      x: width / 2 + (point.x - (minX + maxX) / 2) * scale,
      y: height / 2 + (point.y - (minY + maxY) / 2) * scale,
      rotation: point.rotation,
      scale,
    });
  }
  return frame;
}
