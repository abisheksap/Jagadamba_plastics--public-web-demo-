import { useEffect } from 'react';
import { prefetchPublicPage } from '../data/publicPages';

export function RoutePrefetch() {
  useEffect(()=>{
    const connection=(navigator as Navigator & { connection?: {saveData?:boolean;effectiveType?:string} }).connection;
    if(connection?.saveData || /(^|-)2g$/.test(connection?.effectiveType??'')) return;
    const warm=(event:Event)=>{
      if(!(event.target instanceof Element)) return;
      const anchor=event.target.closest<HTMLAnchorElement>('a[href]');
      if(!anchor || anchor.origin!==location.origin || anchor.target==='_blank' || anchor.hasAttribute('download')) return;
      prefetchPublicPage(anchor.pathname);
    };
    const events=['pointerover','focusin','touchstart'] as const;
    events.forEach(event=>document.addEventListener(event,warm,{passive:true}));
    return ()=>events.forEach(event=>document.removeEventListener(event,warm));
  },[]);
  return null;
}
