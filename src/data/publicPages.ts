export const loadAbout = () => import('../pages/About');
export const loadProducts = () => import('../pages/Products');
export const loadGallery = () => import('../pages/Gallery');
export const loadReviews = () => import('../pages/Reviews');
export const loadContact = () => import('../pages/Contact');

const loaders: Record<string, () => Promise<unknown>> = {
  about:loadAbout, products:loadProducts, gallery:loadGallery, reviews:loadReviews, contact:loadContact,
};
const pending=new Map<string,Promise<unknown>>();

/** Warm only a destination the visitor is about to use. Never preload admin or 3D. */
export function prefetchPublicPage(path: string) {
  const key=path.split('/')[1]?.split(/[?#]/)[0];
  if(!loaders[key] || pending.has(key)) return;
  const promise=loaders[key]().catch(()=>{pending.delete(key);});
  pending.set(key,promise);
}
