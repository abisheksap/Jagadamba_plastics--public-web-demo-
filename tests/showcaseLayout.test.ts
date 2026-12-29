import { describe, expect, it } from "vitest";
import { buildScatterPlacements, buildShowcaseFrame, defaultChipSize, resolveShowcaseItems } from "../src/components/showcaseLayout";
import type { HeroChipLayout, Product } from "../src/data/types";

const products: Product[] = [
  { id: "tank", name: "Jagadamba Water Tank", category: "Water Tank", image: "/images/tank.png", description: "", variants: [], featured: true, sortOrder: 1 },
  { id: "pipe", name: "PVC Pipe (Commercial)", category: "PVC Pipe", image: "/images/pipe.png", description: "", variants: [], featured: true, sortOrder: 2 },
  { id: "fitting", name: "CPVC Elbow 90", category: "CPVC Fittings", image: "/images/elbow.png", description: "", variants: [], featured: true, sortOrder: 3 },
];

describe("home product arranger layout", () => {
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
