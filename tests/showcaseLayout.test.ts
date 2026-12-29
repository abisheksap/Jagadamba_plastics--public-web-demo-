import { describe, expect, it } from "vitest";
import { arrangeHeroChips, buildScatterPlacements, buildShowcaseFrame, defaultChipSize, resolveShowcaseItems } from "../src/components/showcaseLayout";
import { SEED_PRODUCTS } from "../src/data/seedCatalog";
import { SHOWCASE_IMAGES } from "../src/data/showcaseImages";
import type { HeroChipLayout, Product } from "../src/data/types";

const products: Product[] = [
  { id: "tank", name: "Jagadamba Water Tank", category: "Water Tank", image: "/images/tank.png", description: "", variants: [], featured: true, sortOrder: 1 },
  { id: "pipe", name: "PVC Pipe (Commercial)", category: "PVC Pipe", image: "/images/pipe.png", description: "", variants: [], featured: true, sortOrder: 2 },
  { id: "fitting", name: "CPVC Elbow 90", category: "CPVC Fittings", image: "/images/elbow.png", description: "", variants: [], featured: true, sortOrder: 3 },
];

describe("home product arranger layout", () => {
  it("poses the catalogue in curved seated rows with visible, layered silhouettes", () => {
    const items = resolveShowcaseItems(SEED_PRODUCTS);
    expect(items.length).toBeGreaterThanOrEqual(19);
    expect(items.map(item=>item.product.name)).toEqual(expect.arrayContaining(['HDPE PE100 Pipe','CPVC Reducer Bush','PVC End Cap']));
    let overlappingPairs=0;
    for (let a=0; a<items.length; a++) {
      const first=items[a], firstSize={w:first.w!,h:first.h!};
      for (let b=a+1; b<items.length; b++) {
        const second=items[b], secondSize={w:second.w!,h:second.h!};
        const overlapX=Math.max(0,Math.min(first.bx+firstSize.w/2,second.bx+secondSize.w/2)-Math.max(first.bx-firstSize.w/2,second.bx-secondSize.w/2));
        const overlapY=Math.max(0,Math.min(first.by+firstSize.h/2,second.by+secondSize.h/2)-Math.max(first.by-firstSize.h/2,second.by-secondSize.h/2));
        if(overlapX*overlapY>0) overlappingPairs++;
        expect(overlapX*overlapY/Math.min(firstSize.w*firstSize.h,secondSize.w*secondSize.h)).toBeLessThan(.6);
      }
    }
    expect(overlappingPairs).toBeGreaterThan(5);
    const tanks=items.filter(item=>item.product.category==='Water Tank');
    expect(tanks.every(item=>Math.abs(item.bx)<=72 && item.z===2)).toBe(true);
    const seated=items.filter(item=>item.className==='chip-round');
    expect(new Set(seated.map(item=>item.z))).toEqual(new Set([3,4]));
    for(const depth of [3,4]) {
      const row=seated.filter(item=>item.z===depth).sort((a,b)=>a.bx-b.bx);
      const baselines=row.map(item=>item.by+item.h!/2);
      expect(baselines[Math.floor(row.length/2)]-baselines[0]).toBeGreaterThan(8);
      expect(Math.abs(row[0].bx-row[0].w!/2+row.at(-1)!.bx+row.at(-1)!.w!/2)).toBeLessThan(1);
    }
  });

  it('migrates untouched automatic rows while keeping a hand-edited arrangement',()=>{
    const chips=[{productId:'tank',bx:0,by:-105,z:2},{productId:'pipe',bx:-192,by:-101,z:1},{productId:'fitting',bx:0,by:38,z:3}];
    const layout:HeroChipLayout={version:1,imageBounds:'trimmed',chips};
    expect(resolveShowcaseItems(products,layout)[0].by).toBe(-90);
    const custom={...layout,chips:chips.map((chip,index)=>index===0?{...chip,bx:9}:chip)};
    expect(resolveShowcaseItems(products,custom).map(({productId,bx,by,z})=>({productId,bx,by,z}))).toEqual(custom.chips);
    const layered={...layout,chips:chips.map((chip,index)=>index===0?{...chip,z:8}:chip)};
    expect(resolveShowcaseItems(products,layered).map(({productId,bx,by,z})=>({productId,bx,by,z}))).toEqual(layered.chips);
  });

  it("sizes the trimmed silhouette without stretching its aspect ratio", () => {
    for(const product of SEED_PRODUCTS) {
      const image=SHOWCASE_IMAGES[product.image];
      if(!image) continue;
      const size=defaultChipSize(product);
      expect(Math.abs(size.w/size.h-image.width/image.height)).toBeLessThan(.08);
    }
  });

  it("auto-arranges only the chosen products with proportional recommended sizes", () => {
    const selected=SEED_PRODUCTS.filter(product=>['water-tank','cpvc-coupler','cpvc-elbow-90'].includes(product.id));
    const arranged=arrangeHeroChips(selected);
    expect(arranged.map(chip=>chip.productId).sort()).toEqual(selected.map(p=>p.id).sort());
    for(const chip of arranged) {
      const size=defaultChipSize(selected.find(product=>product.id===chip.productId)!);
      expect(chip.w).toBeGreaterThan(0);
      expect(chip.h).toBeGreaterThan(0);
      expect(Math.abs(chip.w!/chip.h!-size.w/size.h)).toBeLessThan(.04);
    }
  });

  it("upgrades the old shipped composition but preserves saved custom positions", () => {
    const oldSlots: Array<[string,number,number]>=[['jagadamba water tank',-40,-160],['black tank',44,-150],['borewell',110,-130],['ug drainage',138,-110],['ns upvc',-116,-140],['cpvc pipe sdr',-156,-120],['cpvc elbow 90',-59,50],['cpvc union',-213,24]];
    const chips=oldSlots.map(([name,bx,by])=>({productId:SEED_PRODUCTS.find(p=>p.name.toLowerCase().includes(name))!.id,bx,by,z:1}));
    const actual=SEED_PRODUCTS.slice(0,8).map((p,index)=>({productId:p.id,bx:index*31,by:40,z:1}));
    expect(resolveShowcaseItems(SEED_PRODUCTS,{version:1,imageBounds:'trimmed',chips:actual}).map(({productId,bx,by,z})=>({productId,bx,by,z}))).toEqual(actual);
    expect(resolveShowcaseItems(SEED_PRODUCTS,{version:1,chips})[0].by).not.toBe(-160);
  });

  it("uses the same default sizes for tanks, pipes, and fittings", () => {
    expect(defaultChipSize(products[0])).toEqual({ w: 122, h: 158 });
    expect(defaultChipSize(products[1])).toEqual({ w: 56, h: 150 });
    expect(defaultChipSize(products[2])).toEqual({ w: 76, h: 76 });
  });

  it("resolves every saved product into the public homepage group", () => {
    const layout: HeroChipLayout = {
      version: 1,
      chips: products.map((product, index) => ({
        productId: product.id,
        bx: index * 20 - 20,
        by: index * 10 - 10,
        z: index + 1,
        w: 80 + index,
        h: 90 + index,
      })),
    };

    const items = resolveShowcaseItems(products, layout);
    expect(items.map((item) => item.productId)).toEqual(products.map((product) => product.id));
    expect(items[0]).toMatchObject({ bx: -20, by: -10, w: 80, h: 90 });
    expect(items.every((item) => !item.productId.includes("missing"))).toBe(true);
  });

  it("ignores saved chips whose product has been removed", () => {
    const layout: HeroChipLayout = {
      version: 1,
      chips: [
        { productId: "tank", bx: 0, by: 0, z: 1 },
        { productId: "missing", bx: 10, by: 10, z: 1 },
      ],
    };

    expect(resolveShowcaseItems(products, layout).map((item) => item.productId)).toEqual(["tank"]);
  });

  it("honors an intentionally empty saved arrangement", () => {
    expect(resolveShowcaseItems(products, { version: 1, chips: [] })).toEqual([]);
  });

  it("expands a full collection into deterministic, separated product bounds", () => {
    const catalog = Array.from({ length: 20 }, (_, index) => ({ ...products[index % 3], id: `product-${index}` }));
    const items = resolveShowcaseItems(catalog, { version: 1, chips: catalog.map((product, index) => ({ productId: product.id, bx: index * 12 - 100, by: index * 8 - 50, z: 1 })) });
    const scatter = buildScatterPlacements(items);
    expect(scatter).toEqual(buildScatterPlacements(items));
    const boxes = items.map((item) => {
      const point = scatter.get(item.productId)!;
      const size = defaultChipSize(item.product);
      const angle = point.rotation * Math.PI / 180;
      return { ...point, w: size.w * Math.abs(Math.cos(angle)) + size.h * Math.abs(Math.sin(angle)), h: size.w * Math.abs(Math.sin(angle)) + size.h * Math.abs(Math.cos(angle)) };
    });
    for (let a = 0; a < boxes.length; a += 1) {
      for (let b = a + 1; b < boxes.length; b += 1) {
        const first = boxes[a], second = boxes[b];
        expect(Math.abs(first.x - second.x) >= (first.w + second.w) / 2 || Math.abs(first.y - second.y) >= (first.h + second.h) / 2).toBe(true);
      }
    }
  });

  it("keeps custom-sized products inside the frame throughout hover and return", () => {
    const items = resolveShowcaseItems(products, {
      version: 1,
      chips: [
        { productId: "tank", bx: -420, by: -220, z: 1, w: 260, h: 340 },
        { productId: "pipe", bx: 380, by: 210, z: 2, w: 100, h: 320 },
        { productId: "fitting", bx: 75, by: -25, z: 3, w: 180, h: 160 },
      ],
    });
    const scattered = buildScatterPlacements(items, { scatterSpread: 1.35, tiltDeg: 55 });
    for (const [width, height] of [[288, 320], [540, 500], [760, 620]]) {
      for (const progress of [0, .1, .25, .5, .75, .9, 1]) {
        const frame = buildShowcaseFrame(items, scattered, width, height, progress);
        for (const item of items) {
          const position = frame.get(item.productId)!;
          const size = defaultChipSize(item.product);
          const radians = position.rotation * Math.PI / 180;
          const w = ((item.w ?? size.w) * Math.abs(Math.cos(radians)) + (item.h ?? size.h) * Math.abs(Math.sin(radians))) * position.scale;
          const h = ((item.w ?? size.w) * Math.abs(Math.sin(radians)) + (item.h ?? size.h) * Math.abs(Math.cos(radians))) * position.scale;
          expect(position.x - w / 2).toBeGreaterThanOrEqual(0);
          expect(position.x + w / 2).toBeLessThanOrEqual(width);
          expect(position.y - h / 2).toBeGreaterThanOrEqual(0);
          expect(position.y + h / 2).toBeLessThanOrEqual(height);
        }
      }
    }
  });

  it("centers grouped and scattered bounds on the same viewport", () => {
    const items = resolveShowcaseItems(products);
    const scatter = buildScatterPlacements(items);
    for (const progress of [0, 1]) {
      const frame = buildShowcaseFrame(items, scatter, 600, 500, progress);
      expect(frame.size).toBe(items.length);
      expect([...frame.values()].every((point) => Number.isFinite(point.x + point.y + point.scale))).toBe(true);
    }
    expect(buildShowcaseFrame([], new Map(), 600, 500, 0).size).toBe(0);
  });
});
