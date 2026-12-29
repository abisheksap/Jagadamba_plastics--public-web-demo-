export interface ProductModel { src: string; label: string; viewFrom?: [number, number, number] }

// Only products with a shipped mesh get a 3D control.
const MODELS: Record<string, ProductModel> = {
  'water-tank': { src: '/models/green-tank.glb', label: 'Green water tank' },
  'cpvc-elbow-90': { src: '/models/cpvc-elbow-90.glb', label: '90° CPVC elbow', viewFrom: [1, .5, 1.4] },
  'cpvc-coupler': { src: '/models/cpvc-coupler.glb', label: 'CPVC socket coupler', viewFrom: [1.25, .55, 1.25] },
};
export const PILOT_MODEL_IDS = ['water-tank', 'cpvc-elbow-90', 'cpvc-coupler'];
const CATALOG_IDENTITIES: Record<string, {name:string;category:string}> = {
  'water-tank':{name:'jagadamba water tank',category:'Water Tank'},
  'cpvc-elbow-90':{name:'cpvc elbow 90',category:'CPVC Fittings'},
  'cpvc-coupler':{name:'cpvc coupler',category:'CPVC Fittings'},
};
export function productModelFor(product: { id: string; name?:string; category?:string }): ProductModel | undefined {
  if(MODELS[product.id]) return MODELS[product.id];
  // Convex assigns fresh database IDs when the catalogue is seeded. Match only
  // these exact catalogue identities, keeping similar fittings out of the pilot.
  const name=product.name?.trim().toLowerCase().replace(/°/g,'').replace(/\s+/g,' ');
  const key=PILOT_MODEL_IDS.find(id=>CATALOG_IDENTITIES[id].name===name && CATALOG_IDENTITIES[id].category===product.category);
  return key ? MODELS[key] : undefined;
}
