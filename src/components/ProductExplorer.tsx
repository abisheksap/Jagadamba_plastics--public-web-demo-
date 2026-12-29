import { ProductImage } from "./ProductImage";
import { useId, useState } from "react";
import type { KeyboardEvent } from "react";
import { Link } from "react-router-dom";
import { useSiteData } from "../data/SiteDataProvider";
import { useQuote } from "../data/QuoteProvider";
import { priceSummary } from "../data/pricing";
import { PRODUCT_GROUPS, productGroupFor } from "../data/types";
import type { Product, ProductGroupId } from "../data/types";
import { Product3DButton } from "./Product3D";

const FILTERS = [{ id: "all", label: "All products" }, ...PRODUCT_GROUPS] as const;

export function DirectionArrow({ diagonal = false }: { diagonal?: boolean }) {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={diagonal ? "M6 18 18 6M6 6h12v12" : "M4 12h16m-6-6 6 6-6 6"} />
    </svg>
  );
}

function previewProducts(products: Product[], group: ProductGroupId | "all") {
  const sorted = [...products].sort((a, b) => Number(b.featured) - Number(a.featured) || a.sortOrder - b.sortOrder);
  if (group !== "all") return sorted.filter((p) => productGroupFor(p.category).id === group).slice(0, 4);
  const representatives = PRODUCT_GROUPS.flatMap((g) => {
    const product = sorted.find((p) => productGroupFor(p.category).id === g.id);
    return product ? [product] : [];
  });
  return [...representatives, ...sorted.filter((p) => !representatives.some((item) => item.id === p.id))].slice(0, 4);
}

export function ProductExplorer() {
  const { products, settings } = useSiteData();
  const quote = useQuote();
  const id = useId();
  const [group, setGroup] = useState<ProductGroupId | "all">("all");
  const [announcement, setAnnouncement] = useState("");
  const shown = previewProducts(products, group);
  const total = group === "all" ? products.length : products.filter((p) => productGroupFor(p.category).id === group).length;
  const catalogPath = group === "all" ? "/products" : `/products?group=${group}`;

  const navigateTabs = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const key = event.key;
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(key)) return;
    event.preventDefault();
    const next = key === "Home" ? 0
      : key === "End" ? FILTERS.length - 1
      : (index + (key === "ArrowRight" ? 1 : -1) + FILTERS.length) % FILTERS.length;
    setGroup(FILTERS[next].id);
    document.getElementById(`${id}-tab-${FILTERS[next].id}`)?.focus();
  };

  return (
    <section className="product-explorer section-pad" id="product-range" aria-labelledby={`${id}-title`}>
      <div className="wrap">
        <div className="explorer-heading">
          <div>
            <span className="section-caption">Our product range</span>
            <h2 id={`${id}-title`}>The right fit.<br /><span>For every project.</span></h2>
          </div>
          <div className="explorer-intro">
            <p>From the first connection to the last drop. Explore pipes, fittings and water storage made for the way Nepal builds.</p>
            <Link className="text-link" to="/products">Explore the full catalog <DirectionArrow diagonal /></Link>
          </div>
        </div>
        <div className="explorer-toolbar">
          <div className="explorer-tabs" role="tablist" aria-label="Product families">
            {FILTERS.map((filter, index) => (
              <button
                key={filter.id}
                id={`${id}-tab-${filter.id}`}
                type="button"
                role="tab"
                aria-selected={group === filter.id}
                aria-controls={`${id}-panel`}
                tabIndex={group === filter.id ? 0 : -1}
                onClick={() => setGroup(filter.id)}
                onKeyDown={(event) => navigateTabs(event, index)}
              >
                {filter.label}{filter.id === "all" && <span>{products.length}</span>}
              </button>
            ))}
          </div>
          <span className="explorer-count" aria-live="polite">{total} products to explore</span>
        </div>
        <div id={`${id}-panel`} role="tabpanel" aria-labelledby={`${id}-tab-${group}`} tabIndex={0}>
          <div className="explorer-grid" key={group}>
            {shown.map((product, index) => {
              const selected = quote.has(product.id);
              const full = quote.items.length >= 30 && !selected;
              const price = priceSummary(product, settings.showPrices !== false);
              return (
                <article className="explorer-product" key={product.id} style={{ animationDelay: `${index * 65}ms` }}>
                  <Link className="explorer-media" to={`/products/${product.id}`} aria-label={`View ${product.name}`}>
                    <span className="explorer-category">{product.category}</span>
                    <ProductImage src={product.image} alt={product.name} loading="lazy" decoding="async" width="320" height="260" />
                    <span className="explorer-image-arrow"><DirectionArrow diagonal /></span>
                  </Link>
                  <div className="explorer-product-info">
                    <h3><Link to={`/products/${product.id}`}>{product.name}</Link></h3>
                    <p>{product.tagline}</p>
                    <div className="explorer-product-meta">
                      <span>{product.variants.length} sizes & variants</span>
                      {price && <strong>{price}</strong>}
                    </div>
                  </div>
                  <Product3DButton product={product} />
                  <button
                    className={`explorer-add${selected ? " is-added" : ""}`}
                    type="button"
                    aria-label={`${selected ? "Remove" : "Add"} ${product.name} ${selected ? "from" : "to"} quote`}
                    aria-pressed={selected}
                    disabled={full}
                    onClick={() => {
                      quote.toggle(product);
                      setAnnouncement(`${product.name} ${selected ? "removed from" : "added to"} your quote.`);
                    }}
                  >
                    <span>{selected ? "Added to quote" : full ? "Quote list full" : "Add to quote"}</span>
                    <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true">
                      <path d={selected ? "m5 12 4 4L19 6" : "M12 5v14M5 12h14"} />
                    </svg>
                  </button>
                </article>
              );
            })}
          </div>
          {shown.length === 0 && <p className="empty-state">We’re updating this range. <Link to="/contact">Ask our team about availability.</Link></p>}
        </div>
        <div className="explorer-bottom">
          <p>Choose your products. Build your quote. We’ll take it from there.</p>
          <Link className="text-link" to={quote.items.length ? "/contact#quote" : catalogPath}>
            {quote.items.length ? `Review your quote (${quote.items.length})` : `View all ${total} products`} <DirectionArrow />
          </Link>
        </div>
        <span className="sr-only" role="status">{announcement}</span>
      </div>
    </section>
  );
}
