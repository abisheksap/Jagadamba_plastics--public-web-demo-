import type { ImgHTMLAttributes } from 'react';
import { SHOWCASE_IMAGES } from '../data/showcaseImages';

/** The same real product photographs, sized and compressed for the screen. */
export function ProductImage({ src, alt, loading='lazy', decoding='async', fetchPriority, ...props }: ImgHTMLAttributes<HTMLImageElement>) {
  const optimized=src ? SHOWCASE_IMAGES[src] : undefined;
  return <img {...props} {...(fetchPriority ? {fetchpriority:fetchPriority} : {})} src={optimized?.src ?? src} alt={alt} loading={loading} decoding={decoding}/>;
}
