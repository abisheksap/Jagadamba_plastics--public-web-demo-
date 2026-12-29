export interface ProductModel { src: string; label: string; viewFrom?: [number, number, number] }

// Only products with a shipped mesh get a 3D control.
const MODELS: Record<string, ProductModel> = {
  'water-tank': { src: '/models/green-tank.glb', label: 'Green water tank' },
  'cpvc-elbow-90': { src: '/models/cpvc-elbow-90.glb', label: '90° CPVC elbow', viewFrom: [1, .5, 1.4] },
  'cpvc-coupler': { src: '/models/cpvc-coupler.glb', label: 'CPVC socket coupler', viewFrom: [1.25, .55, 1.25] },
};
export const PILOT_MODEL_IDS = ['water-tank', 'cpvc-elbow-90', 'cpvc-coupler'];
export function productModelFor(product: { id: string }): ProductModel | undefined {
  return MODELS[product.id];
}
