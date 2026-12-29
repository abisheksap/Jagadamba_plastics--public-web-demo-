import { useEffect, useId, useMemo, useRef, useState } from "react";
import type { CSSProperties } from "react";
import { Link } from "react-router-dom";
import { useSiteData } from "../data/SiteDataProvider";
import type { HeroChipLayout } from "../data/types";
import { buildScatterPlacements, buildShowcaseFrame, defaultChipSize, normalizeShowcaseMotion, resolveShowcaseItems } from "./showcaseLayout";

export function ProductShowcase({ layoutOverride }: { layoutOverride?: HeroChipLayout }) {
  const { products, heroLayout } = useSiteData();
  const layout = layoutOverride ?? heroLayout;
  const viewportRef = useRef<HTMLDivElement>(null);
  const progressRef = useRef(0);
  const [progress, setProgress] = useState(0);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [size, setSize] = useState({ width: 600, height: 430 });
  const orbitId = useId();
  const engaged = hovered || focused || expanded;
  const motion = useMemo(() => normalizeShowcaseMotion(layout?.motion), [layout?.motion]);
  const items = useMemo(() => resolveShowcaseItems(products, layout), [products, layout]);
  const scatter = useMemo(() => buildScatterPlacements(items, motion), [items, motion]);
  const frame = useMemo(() => buildShowcaseFrame(items, scatter, size.width, size.height, progress), [items, scatter, size, progress]);

  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReducedMotion(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport) return;
    const measure = () => setSize({ width: viewport.clientWidth, height: viewport.clientHeight });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(viewport);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const target = engaged ? 1 : 0;
    if (reducedMotion) { progressRef.current = target; setProgress(target); return; }
    const start = progressRef.current;
    if (Math.abs(start - target) < .001) return;
    const startedAt = performance.now();
    const duration = Math.max(80, motion.durationMs * Math.abs(target - start));
    let raf = 0;
    const animate = (now: number) => {
      const elapsed = Math.min(1, (now - startedAt) / duration);
      const eased = elapsed < .5 ? 4 * elapsed ** 3 : 1 - (-2 * elapsed + 2) ** 3 / 2;
      progressRef.current = start + (target - start) * eased;
      setProgress(progressRef.current);
      if (elapsed < 1) raf = requestAnimationFrame(animate);
    };
    raf = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(raf);
  }, [engaged, motion.durationMs, reducedMotion]);

  return (
    <div className={`hero-visual-col showcase-component${engaged ? " is-engaged" : ""}`}>
      <div className="showcase-heading">
        <div><span className="showcase-heading-label">Pipes, fittings & water tanks</span><span className="showcase-heading-title">One family. Every connection.</span></div>
      </div>
      <div ref={viewportRef} className="hero-visual showcase-viewport" data-layout-source={layout !== undefined ? "admin" : "default"} data-layout-mode={engaged ? "scattered" : "grouped"} data-progress={progress.toFixed(3)}
        onPointerEnter={(e) => { if (e.pointerType !== "touch") setHovered(true); }}
        onPointerLeave={() => setHovered(false)}
        onFocusCapture={() => setFocused(true)}
        onBlurCapture={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setFocused(false); }}>
        <div className="showcase-stage">
          <div className={`showcase-orbit ${engaged ? "scattered" : "grouped"}`} id={orbitId} aria-label={`${items.length} products in ${engaged ? "expanded" : "grouped"} view`}>
            <div className="showcase-pool" aria-hidden="true"><div className="glow" /><div className="ripple" /><div className="ripple r2" /></div>
            {items.map((item) => {
              const point = frame.get(item.productId);
              if (!point) return null;
              const defaultSize = defaultChipSize(item.product, item.className);
              const style = { "--tx": `${point.x}px`, "--ty": `${point.y}px`, "--rot": `${point.rotation}deg`, "--chip-scale": point.scale, "--z": item.z, width: item.w ?? defaultSize.w, height: item.h ?? defaultSize.h } as CSSProperties;
              return <Link key={item.productId} to={`/products/${item.productId}`} className={`orbit-chip ${item.className}`} style={style} aria-label={`View ${item.product.name}`}>
                <span className="chip-disc"><img src={item.product.image} alt="" width={item.w ?? defaultSize.w} height={item.h ?? defaultSize.h} loading="eager" decoding="async" /></span>
                <span className="chip-label">{item.product.name}</span>
              </Link>;
            })}
          </div>
        </div>
        {items.length === 0 && <p className="showcase-empty">Our collection is being updated. <Link to="/products">Explore all products</Link></p>}
      </div>
      <div className="showcase-footer">
        <span><i aria-hidden="true" />{items.length} products. Made to work together.</span>
        <button type="button" onClick={() => setExpanded((value) => !value)} aria-expanded={expanded} aria-controls={orbitId}>{expanded ? "Regroup products" : "Expand collection"}<span aria-hidden="true">{expanded ? "−" : "+"}</span></button>
      </div>
    </div>
  );
}
