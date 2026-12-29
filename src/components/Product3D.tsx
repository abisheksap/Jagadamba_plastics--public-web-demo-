import { Component, lazy, Suspense, useEffect, useId, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { FEATURED_MODEL_IDS, productModelFor } from '../data/productModels';
import { useSiteData } from '../data/SiteDataProvider';
import type { Product } from '../data/types';
import { ProductImage } from './ProductImage';
import './product3d.css';

const ModelCanvas = lazy(() => import('./ProductModelCanvas'));
function CubeIcon() {
  return <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" aria-hidden="true"><path d="m12 3 8 4.5v9L12 21l-8-4.5v-9Z"/><path d="m4 7.5 8 4.6 8-4.6M12 12v9M8 5.2l8 4.6"/></svg>;
}
class ViewerBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    return this.state.failed ? <div className="model-module-error" role="status"><p>The 3D viewer couldn’t open. Refresh to try again.</p><button type="button" onClick={()=>window.location.reload()}>Refresh page</button></div> : this.props.children;
  }
}
function Viewer({ product }: { product: Product }) {
  const model=productModelFor(product);
  const [detail,setDetail]=useState(false);
  if(!model) return null;
  const active=detail && model.detail?{...model,...model.detail}:model;
  const canvas=<ViewerBoundary><Suspense fallback={<div className="model-loading" role="status">Opening 3D viewer…</div>}>
    <ModelCanvas model={active} name={product.name} image={product.image} />
  </Suspense></ViewerBoundary>;
  return model.detail?<div className="model-viewer-shell"><div className="model-view-options" role="group" aria-label="Pipe visualization">
    <button type="button" aria-pressed={!detail} onClick={()=>setDetail(false)}>Pipe bundle</button>
    <button type="button" aria-pressed={detail} onClick={()=>setDetail(true)}>{model.detail.label}</button>
  </div>{canvas}</div>:canvas;
}
const modelNote = 'Illustrative 3D model. Refer to product specifications for sizes.';

export function Product3DButton({ product }: { product: Product }) {
  const [open,setOpen]=useState(false);
  const dialog=useRef<HTMLDialogElement>(null);
  const trigger=useRef<HTMLButtonElement>(null);
  const title=useId();
  const model=productModelFor(product);
  useEffect(()=>{
    if(!open || !dialog.current) return;
    const current=dialog.current, overflow=document.body.style.overflow;
    current.showModal(); document.body.style.overflow='hidden';
    return ()=>{ current.close(); document.body.style.overflow=overflow; trigger.current?.focus(); };
  },[open]);
  if(!model) return null;
  return <>
    <button type="button" ref={trigger} className="product-3d-trigger" aria-label={'View '+product.name+' in 3D'} aria-haspopup="dialog" onClick={()=>setOpen(true)}><CubeIcon/>View in 3D</button>
    {open && createPortal(<dialog className="product-3d-dialog" ref={dialog} aria-labelledby={title} onCancel={()=>setOpen(false)} onClose={()=>setOpen(false)} onKeyDown={event=>{
      if(event.key!=='Tab') return;
      const focusable=Array.from(event.currentTarget.querySelectorAll<HTMLElement>('button:not([disabled]), [href], [tabindex]:not([tabindex="-1"])')).filter(element=>element.getClientRects().length>0);
      const first=focusable[0], last=focusable[focusable.length-1];
      if(!first || !last) return;
      if(event.shiftKey && document.activeElement===first) { event.preventDefault(); last.focus(); }
      else if(!event.shiftKey && document.activeElement===last) { event.preventDefault(); first.focus(); }
    }} onClick={event=>{
      if(event.target!==event.currentTarget) return;
      const bounds=event.currentTarget.getBoundingClientRect();
      if(event.clientX<bounds.left || event.clientX>bounds.right || event.clientY<bounds.top || event.clientY>bounds.bottom) setOpen(false);
    }}>
      <header><div><span>Explore in 3D</span><h2 id={title}>{product.name}</h2></div><button type="button" className="model-close" aria-label="Close 3D view" autoFocus onClick={()=>setOpen(false)}>×</button></header>
      <Viewer product={product}/><p className="model-note">{modelNote}</p>
    </dialog>,document.body)}
  </>;
}

export function ProductMedia({ product, priority=false }: { product: Product; priority?: boolean }) {
  const [view,setView]=useState<'photo'|'model'>('photo');
  const model=productModelFor(product);
  return <div className={'product-media-studio'+(view==='model'?' is-model':'')}>
    {model && <div className="product-media-toolbar"><span><CubeIcon/>Explore the product</span><div role="group" aria-label="Product view">
      <button type="button" aria-pressed={view==='photo'} onClick={()=>setView('photo')}>Photo</button>
      <button type="button" aria-pressed={view==='model'} onClick={()=>setView('model')}>3D view</button>
    </div></div>}
    <div className="product-media-content">{view==='model' && model ? <Viewer product={product}/> : <>
      <ProductImage className="product-studio-photo" src={product.image} alt={product.name} loading={priority?'eager':'lazy'} fetchPriority={priority?'high':'auto'}/>
      {model && <button type="button" className="model-photo-cta" onClick={()=>setView('model')}><CubeIcon/>View in 3D<span aria-hidden="true">↗</span></button>}
    </>}</div>
    {model && <p className="model-note">{view==='model'?modelNote:'Choose 3D view to rotate and inspect this product.'}</p>}
  </div>;
}

export function Product3DFeature() {
  const {products}=useSiteData();
  const available=products.filter(item=>productModelFor(item));
  const featured=FEATURED_MODEL_IDS.flatMap(id=>{ const model=productModelFor({id}); const p=available.find(item=>productModelFor(item)===model); return p?[p]:[]; });
  const categories=[...new Set(available.map(item=>item.category))];
  const [selected,setSelected]=useState('');
  const pickerId=useId();
  const product=available.find(item=>item.id===selected)??featured[0]??available[0];
  if(!product) return null;
  return <section id="product-3d" className="product-3d-feature" aria-labelledby="product-3d-title"><div className="wrap product-3d-feature-grid">
    <div className="product-3d-feature-copy"><span className="model-feature-label"><CubeIcon/>Interactive product studio</span><h2 id="product-3d-title">Real products.<br/>A new perspective.</h2><p>Explore {available.length} products in 3D. Start with the original photo, then rotate and zoom to see the product from another angle.</p>
      <div className="model-catalogue-picker"><label htmlFor={pickerId}>Choose a product</label><select id={pickerId} value={product.id} onChange={event=>setSelected(event.target.value)}>{categories.map(category=><optgroup key={category} label={category}>{available.filter(item=>item.category===category).map(item=><option key={item.id} value={item.id}>{item.name}</option>)}</optgroup>)}</select></div>
      <div className="model-product-picker" role="group" aria-label="Featured products to explore">{featured.map(item=><button type="button" key={item.id} aria-pressed={product.id===item.id} onClick={()=>setSelected(item.id)}><ProductImage src={item.image} alt=""/><span>{productModelFor(item)?.label}</span></button>)}</div>
      <Link className="model-detail-link" to={'/products/'+product.id}>View sizes & specifications <span aria-hidden="true">↗</span></Link>
    </div><ProductMedia product={product} key={product.id}/>
  </div></section>;
}
