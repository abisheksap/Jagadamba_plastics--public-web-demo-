import { ProductImage } from "./ProductImage";
/** Futuristic shared UI pieces: ticker, count-up stat cards, product atlas, pipeline band. */
import { useEffect, useId, useRef, useState } from "react";
import { Link } from "react-router-dom";

const ArrowUpRight = ({ size = 16 }: { size?: number }) => <span aria-hidden="true" style={{ fontSize: size }}>↗</span>;
import type { Product, SiteTickerItem } from "../data/types";
import { DEFAULT_CONTENT, PRODUCT_GROUPS } from "../data/types";

/** "OUR CRAFT" -> "Our craft" (admin text may be typed in capitals). */
function sentenceCase(text: string): string {
  const lower = text.trim().toLowerCase();
  return lower.charAt(0).toUpperCase() + lower.slice(1);
}

const FALLBACK_TICKER_ITEMS = DEFAULT_CONTENT.tickerItems ?? [];

function useViewportActivity<T extends HTMLElement>() {
  const ref=useRef<T>(null);
  const [active,setActive]=useState(false);
  useEffect(()=>{
    const element=ref.current;
    if(!element) return;
    let inView=false;
    const update=()=>setActive(inView && !document.hidden);
    const observer=new IntersectionObserver(entries=>{inView=entries.some(entry=>entry.isIntersecting);update();},{rootMargin:'80px'});
    observer.observe(element);
    document.addEventListener('visibilitychange',update);
    return ()=>{observer.disconnect();document.removeEventListener('visibilitychange',update);};
  },[]);
  return [ref,active] as const;
}

function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(() => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false);
  useEffect(() => {
    const query = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    if (!query) return;
    const update = () => setReduced(query.matches);
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  return reduced;
}

export function Ticker({ items = FALLBACK_TICKER_ITEMS }: { items?: SiteTickerItem[] }) {
  const [tickerRef,inView]=useViewportActivity<HTMLDivElement>();
  const reducedMotion = usePrefersReducedMotion();
  const [paused, setPaused] = useState(false);
  const safeItems = items.length ? items : FALLBACK_TICKER_ITEMS;
  const doubled = [...safeItems, ...safeItems];
  const motionPaused = paused || reducedMotion || !inView;
  return (
    <div ref={tickerRef} className={`ticker${motionPaused ? " is-paused" : ""}`} role="region" aria-label="Company highlights">
      <div className="ticker-track" role="list">
        {doubled.map((item, i) => (
          <span key={`${item.label}-${item.highlight}-${i}`} className="ticker-item" role="listitem" aria-hidden={i >= safeItems.length}>
            <span className="tk-joint" aria-hidden="true" />
            {item.label} <b>{item.highlight}</b>
          </span>
        ))}
      </div>
      {!reducedMotion && (
        <button
          className="ticker-pause"
          type="button"
          onClick={() => setPaused((value) => !value)}
          aria-pressed={paused}
          aria-label={paused ? "Play highlights" : "Pause highlights"}
          title={paused ? "Play highlights" : "Pause highlights"}
        >
          {paused ? (
            <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path d="M8 5.5v13l11-6.5Z" fill="currentColor" /></svg>
          ) : (
            <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" fill="currentColor" /></svg>
          )}
        </button>
      )}
    </div>
  );
}

/* ---------- count-up hook ---------- */
function useCountUp(target: number, active: boolean, reducedMotion: boolean, duration = 1400) {
  const [value, setValue] = useState(0);
  useEffect(() => {
    if (reducedMotion) {
      setValue(target);
      return;
    }
    if (!active) return;
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(2, -10 * t);
      setValue(Math.round(eased * target));
      if (t < 1) raf = requestAnimationFrame(tick);
      else setValue(target);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, active, reducedMotion, duration]);
  return value;
}

export interface FutureStat {
  target: number;
  suffix?: string;
  prefix?: string;
  label: string;
}

function StatCard({ stat, active, reducedMotion }: { stat: FutureStat; active: boolean; reducedMotion: boolean }) {
  const value = useCountUp(stat.target, active, reducedMotion);
  return (
    <div className="glass-card stat-card-future">
      <div className="num mono">
        {stat.prefix}
        {String(value)}
        {stat.suffix && <span className="suffix">{stat.suffix}</span>}
      </div>
      <div className="lbl">{stat.label}</div>
    </div>
  );
}

export function StatsBand({ stats }: { stats: FutureStat[] }) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [active, setActive] = useState(false);
  const reducedMotion = usePrefersReducedMotion();

  useEffect(() => {
    if (reducedMotion || !("IntersectionObserver" in window)) {
      setActive(true);
      return;
    }
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setActive(true);
          io.disconnect();
        }
      },
      { threshold: 0.3 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [reducedMotion]);

  return (
    <div className="stat-cards-future" ref={ref}>
      {stats.map((s) => (
        <StatCard key={s.label} stat={s} active={active} reducedMotion={reducedMotion} />
      ))}
    </div>
  );
}

/* ---------- grouped CMS-driven product atlas ---------- */
export function ProductPulse({ products }: { products: Product[] }) {
  const groups = PRODUCT_GROUPS.map((group) => {
    const matches = products.filter((product) => group.categories.includes(product.category));
    if (group.id === "tanks") matches.sort((a, b) => Number(b.name.toLowerCase().includes("black")) - Number(a.name.toLowerCase().includes("black")));
    if (group.id === "fittings") matches.sort((a, b) => Number(b.name.toLowerCase().includes("elbow")) - Number(a.name.toLowerCase().includes("elbow")));
    return { ...group, items: matches.slice(0, 4) };
  }).filter((group) => group.items.length > 0);

  if (!groups.length) return null;

  return (
    <section className="product-atlas" aria-label="Jagadamba product families">
      <div className="wrap product-atlas-head">
        <div>
          <div className="kicker-future">Product atlas</div>
          <h2>
            Find the right <span className="grad">waterway.</span>
          </h2>
        </div>
        <p>
          Three product families, one organized catalog. Explore pipes, fittings and tanks by how
          they work together on site.
        </p>
      </div>
      <div className="wrap product-atlas-grid">
        {groups.map((group) => (
          <Link key={group.id} to={`/products?group=${group.id}`} className={`atlas-card atlas-${group.accent}`}>
            <div className="atlas-card-top">
              <span className="atlas-eyebrow">{group.eyebrow}</span>
              <span className="atlas-arrow">↗</span>
            </div>
            <div className="atlas-visual" aria-hidden="true">
              <span className="atlas-ring atlas-ring-a" />
              <span className="atlas-ring atlas-ring-b" />
              {group.items.slice(0, 3).map((product, index) => (
                <span key={product.id} className={`atlas-product atlas-product-${index + 1}`}>
                  <ProductImage src={product.image} alt="" loading="lazy" />
                </span>
              ))}
            </div>
            <div className="atlas-copy">
              <h3>{group.label}</h3>
              <p>{group.description}</p>
              <div className="atlas-categories">{group.categories.join(" · ")}</div>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}

function flowCategoryLabel(product: Product): string {
  return product.category.replace(" Pipe", "").replace(" Fittings", "").toUpperCase();
}

/* ---------- pipeline flow band ---------- */
export function BrandStory({ products = [], brandLabel = DEFAULT_CONTENT.brandStoryLabel ?? "JAGADAMBA" }: { products?: Product[]; brandLabel?: string }) {
  const [storyRef,inView]=useViewportActivity<HTMLElement>();
  const stories = [
    { kicker: "OUR WORLD", title: "Water moves differently in every place.", copy: "From a family kitchen tap to a district borewell, Nepal's builders need systems that are practical, repairable and ready for real working conditions.", image: "/images/products-v2/borewell-casing-pipe.png", tag: "BUILT FOR NEPAL" },
    { kicker: "OUR STANDARD", title: "Every joint has to earn trust.", copy: "Dimensions, pressure checks and material consistency are checked before a batch leaves our Bharatpur line — because a small detail protects a whole network.", image: "/images/products-v2/cpvc-elbow-90.png", tag: "QUALITY YOU CAN SEE" },
    { kicker: "OUR CRAFT", title: "Made close to the work.", copy: "Our team combines extrusion, moulding and testing in one Chitwan manufacturing community, turning feedback from the field into better products.", image: "/images/products-v2/pvc-pipe-bundle.png", tag: "BHARATPUR, CHITWAN" },
    { kicker: "OUR REACH", title: "One network, many local partners.", copy: "From Province 1 to Province 7, dealers and contractors carry Jagadamba products because availability and after-sales support matter as much as the pipe itself.", image: "/images/products-v2/black-tank.png", tag: "NATIONWIDE PARTNERS" },
  ];
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const [interacting, setInteracting] = useState(false);
  const reducedMotion = usePrefersReducedMotion();
  useEffect(() => {
    if (paused || interacting || reducedMotion || !inView) return;
    const timer = window.setInterval(() => setActive((current) => (current + 1) % stories.length), 5200);
    return () => window.clearInterval(timer);
  }, [paused, interacting, reducedMotion, stories.length, inView]);
  const story = stories[active];
  const supporting = products.filter((product) => ["PVC Fittings", "CPVC Fittings", "Water Tank"].includes(product.category)).slice(0, 3);
  return <section ref={storyRef} className="brand-story" aria-label="Our world, standard, craft and reach" onMouseEnter={() => setInteracting(true)} onMouseLeave={() => setInteracting(false)} onFocusCapture={() => setInteracting(true)} onBlurCapture={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setInteracting(false); }}>
    <div className="wrap brand-story-grid">
      <div className="brand-story-copy"><div className="kicker-future">{sentenceCase(story.kicker)}</div><h2>{story.title}</h2><p>{story.copy}</p><div className="brand-story-controls"><div className="brand-story-dots">{stories.map((item, i) => <button type="button" key={item.kicker} className={i === active ? "active" : ""} onClick={() => setActive(i)} aria-label={`Show ${item.kicker.toLowerCase()}`} aria-current={i === active ? "step" : undefined} />)}</div><button className="story-pause" type="button" onClick={() => setPaused((value) => !value)} aria-pressed={paused || reducedMotion} disabled={reducedMotion}>{reducedMotion ? "Motion reduced" : paused ? "Play story" : "Pause story"}</button></div><span className="brand-story-tag">{story.tag}</span></div>
      <div className="brand-story-visual"><div className="story-pipe-line" /><ProductImage loading="lazy" decoding="async" key={story.image} src={story.image} alt={story.title} /><div className="story-caption"><span>{brandLabel.toUpperCase()} / 0{active + 1}</span><b>{story.tag}</b></div></div>
    </div>
    <div className="wrap story-support-strip">{supporting.map((product) => <Link key={product.id} to={`/products/${product.id}`}><ProductImage src={product.image} alt="" loading="lazy" /><span>{product.category}</span><ArrowUpRight size={14} /></Link>)}</div>
  </section>;
}

export function ProcessFlow({ products = [] }: { products?: Product[] }) {
  const nodes = ["EXTRUDE", "MOULD", "TEST", "CERTIFY", "DISPATCH"];
  const nodeId = useId();
  const flowProducts = products.slice(0, nodes.length);
  return (
    <div className="flow-band" aria-label="Manufacturing flow with featured products">
      <div className="flow-band-glow" />
      <svg viewBox="0 0 1200 120" preserveAspectRatio="xMidYMid meet">
        <defs>
          <linearGradient
            id={`${nodeId}-pulse`}
            gradientUnits="userSpaceOnUse"
            x1="0"
            y1="0"
            x2="1200"
            y2="0"
          >
            <stop offset="0%" stopColor="#59d2e8" stopOpacity="0.25" />
            <stop offset="45%" stopColor="#59d2e8" />
            <stop offset="100%" stopColor="#e02129" />
          </linearGradient>
        </defs>
        <path className="flow-line" d="M0 60 H1200" />
        {nodes.map((n, i) => {
          const x = 130 + i * 220;
          return (
            <g key={n}>
              <path
                className="flow-pulse"
                d="M0 60 H1200"
                style={{ animationDelay: `${(i * 0.85).toFixed(2)}s`, stroke: `url(#${nodeId}-pulse)` }}
              />
              <circle className="flow-node" cx={x} cy={60} r={6} />
              <circle
                className="flow-node-halo"
                cx={x}
                cy={60}
                r={11}
                style={{ animationDelay: `${(i * 0.42).toFixed(2)}s` }}
              />
              <text className="flow-node-label" x={x} y={96} textAnchor="middle">
                {n}
              </text>
              <text className="flow-node-step" x={x} y={30} textAnchor="middle">
                {String(i + 1).padStart(2, "0")}
              </text>
            </g>
          );
        })}
        {flowProducts.map((product, i) => {
          const x = 130 + i * 220;
          return (
            <a
              key={product.id}
              href={`/products/${product.id}`}
              className="flow-product-link"
              aria-label={`View ${product.name}`}
            >
              <g className="flow-product-node">
                <circle className="flow-product-ring" cx={x} cy={60} r={21} />
                <image
                  className="flow-product-image"
                  href={product.image}
                  x={x - 16}
                  y={44}
                  width="32"
                  height="32"
                  preserveAspectRatio="xMidYMid meet"
                />
                <text className="flow-product-category" x={x} y={17} textAnchor="middle">
                  {flowCategoryLabel(product)}
                </text>
              </g>
            </a>
          );
        })}
      </svg>
    </div>
  );
}
