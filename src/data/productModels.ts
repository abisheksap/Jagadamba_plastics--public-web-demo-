import { PRODUCT_MODEL_CATALOG } from './productModelCatalog';

export interface ProductModel { src: string; label: string; reference: string; viewFrom?: [number, number, number] }

const MODELS: Record<string, ProductModel> = Object.fromEntries(PRODUCT_MODEL_CATALOG.map(entry=>[entry.id,{src:entry.src,label:entry.label,reference:entry.reference,viewFrom:[...entry.viewFrom] as [number,number,number]}]));
export const PILOT_MODEL_IDS = ['water-tank', 'cpvc-elbow-90', 'cpvc-coupler'];
export const PRODUCT_MODEL_IDS = PRODUCT_MODEL_CATALOG.map(entry=>entry.id);
export const FEATURED_MODEL_IDS = [...PILOT_MODEL_IDS,'black-tank','borewell-casing-pipe','pvc-coupler'];
const normalize=(name:string)=>name.trim().toLowerCase().replace(/°/g,'').replace(/\s+/g,' ');

export function productModelFor(product: { id: string; name?:string; category?:string; image?:string }): ProductModel | undefined {
  const entry=product.name && product.category
    ? PRODUCT_MODEL_CATALOG.find(item=>normalize(item.label)===normalize(product.name!) && item.category===product.category)
    : PRODUCT_MODEL_CATALOG.find(item=>item.id===product.id);
  if(!entry) return undefined;
  // A changed/uploaded photo may represent a different product. Never pair it
  // automatically with an old mesh, or use a similar-looking catalogue entry.
  if(product.image && ![entry.reference,entry.reference.replace('/products-v2/','/products/')].includes(product.image)) return undefined;
  return MODELS[entry.id];
}
