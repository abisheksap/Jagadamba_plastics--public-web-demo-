import { IMAGE_MANIFEST } from "./imageManifest";
import { SEED_PRODUCTS } from "./seedCatalog";
import type { Product } from "./types";

const SHIPPED_IMAGES = new Set(IMAGE_MANIFEST.map(normalizeShippedPath));
const SEED_IMAGES = new Map(SEED_PRODUCTS.map((product) => [product.id, product.image]));

function normalizeShippedPath(path: string): string {
  const withoutPublicPrefix = path.replace(/^\/public(?=\/)/, "");
  return withoutPublicPrefix.startsWith("/") ? withoutPublicPrefix : `/${withoutPublicPrefix}`;
}

function isExternalImage(path: string): boolean {
  return /^(?:[a-z][a-z\d+.-]*:)?\/\//i.test(path) || /^(?:data|blob):/i.test(path);
}

/**
 * Resolve the best public image for a product without changing the stored CMS value.
 * Uploaded Convex files and external/data URLs pass through unchanged. Legacy
 * local paths (including removed JPGs and `/public/...` values) are normalized to
 * shipped PNG assets, with the generated catalog image as the final safe fallback.
 */
export function productImageFor(product: Pick<Product, "id" | "image"> & Partial<Pick<Product, "name" | "category">>): string {
  const source = product.image?.trim() ?? "";
  if (!source || isExternalImage(source)) return source || SEED_IMAGES.get(product.id) || "";

  const normalized = normalizeShippedPath(source.split("?")[0]);
  // The earlier catalogue mapped this product to a brass elbow photograph.
  const coupler=product.id==='cpvc-coupler' || (product.name?.trim().toLowerCase()==='cpvc coupler' && product.category==='CPVC Fittings');
  if (coupler && ["/images/products-v2/cpvc-coupler.png", "/images/orbit/cpvc-coupler.png"].includes(normalized)) {
    return "/images/products-v2/cpvc-socket-coupler.png";
  }
  // Only correct known shipped references; uploaded photos pass through.
  const repairs=[
    {id:'pvc-bend-87-5',name:'PVC Bend 87.5°',from:'pvc-bend-87-5.png',to:'pvc-bend-87-5-b.png'},
    {id:'pvc-door-bend-87-5',name:'PVC Door Bend 87.5°',from:'pvc-bend-87-5-b.png',to:'pvc-bend-87-5.png'},
    {id:'pvc-reducer',name:'PVC Reducer',from:'pvc-coupler.png',to:'pvc-socket-plug.png'},
  ];
  for(const repair of repairs) {
    const sameProduct=product.id===repair.id || (product.name===repair.name && product.category==='PVC Fittings');
    if(sameProduct && normalized===`/images/products-v2/${repair.from}`) return `/images/products-v2/${repair.to}`;
  }
  if (SHIPPED_IMAGES.has(normalized)) return normalized;

  const filename = normalized.split("/").pop() ?? "";
  const stem = filename.replace(/\.[^.]+$/, "");
  if (stem) {
    const catalogPng = `/images/products-v2/${stem}.png`;
    if (SHIPPED_IMAGES.has(catalogPng)) return catalogPng;
  }

  return SEED_IMAGES.get(product.id) ?? normalized;
}
