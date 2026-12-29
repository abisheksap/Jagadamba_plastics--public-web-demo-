import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { PointerEvent as ReactPointerEvent } from "react";
import { adminCredential } from "../data/adminAuth";
import { useAdminOps, useSiteData } from "../data/SiteDataProvider";
import type { HeroChip, HeroChipLayout, Product } from "../data/types";
import { SHOWCASE_STAGE, SHOWCASE_MOTION_BOUNDS, arrangeHeroChips, defaultChipSize, normalizeHeroChip, normalizeShowcaseMotion, resolveShowcaseItems } from "../components/showcaseLayout";
import { ProductShowcase } from "../components/ProductShowcase";
import { showcaseImageFor } from "../data/showcaseImages";

interface WorkChip extends HeroChip {
  product: Product;
}

const CANVAS_W = SHOWCASE_STAGE.width;
const CANVAS_H = SHOWCASE_STAGE.height;
const ANCHOR = { x: SHOWCASE_STAGE.anchorX, y: SHOWCASE_STAGE.anchorY };
const defaultSize = (chip: WorkChip) => defaultChipSize(chip.product);
const seedLayout = (products: Product[]): WorkChip[] => resolveShowcaseItems(products);

export default function AdminArranger() {
  const { products, heroLayout, mode } = useSiteData();
  const ops = useAdminOps(adminCredential());
  const [chips, setChips] = useState<WorkChip[]>(() => resolveShowcaseItems(products, heroLayout));
  const [motion, setMotion] = useState(() => normalizeShowcaseMotion(heroLayout?.motion));
  const [canvasScale, setCanvasScale] = useState(1);
  const canvasWrapRef = useRef<HTMLDivElement>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [step, setStep] = useState(4);
  const [snap, setSnap] = useState(0);
  const [guides, setGuides] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");
  const [showAdd, setShowAdd] = useState(false);
  const canvasRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{
    id: string;
    startX: number;
    startY: number;
    orig: Map<string, { bx: number; by: number }>;
  } | null>(null);

  // initialize (or refresh when the catalog gains products)
  useEffect(() => {
    setChips((cur) => {
      const byId = new Map<string, Product>(products.map((p) => [p.id, p]));
      if (dirty) {
        // keep current work, but re-bind products that still exist
        return cur.filter((c) => byId.has(c.productId)).map((c) => ({ ...c, product: byId.get(c.productId)! }));
      }
      return resolveShowcaseItems(products, heroLayout);
    });
    if (!dirty) setMotion(normalizeShowcaseMotion(heroLayout?.motion));
  }, [products, heroLayout, dirty]);

  useEffect(() => {
    const wrapper = canvasWrapRef.current;
    if (!wrapper) return;
    const measure = () => setCanvasScale(Math.min(1, wrapper.clientWidth / CANVAS_W));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(wrapper);
    return () => observer.disconnect();
  }, []);

  const previewLayout = useMemo<HeroChipLayout>(() => ({
    version: 1, imageBounds: "trimmed", composition: "family-arc", motion, chips: chips.flatMap((chip) => {
      const normalized = normalizeHeroChip(chip);
      return normalized ? [normalized] : [];
    }),
  }), [chips, motion]);

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ""; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const selectedChips = useMemo(() => chips.filter((c) => selected.includes(c.productId)), [chips, selected]);

  const mutate = useCallback((fn: (chips: WorkChip[]) => WorkChip[]) => {
    setChips((cur) => fn(cur).flatMap((chip) => {
      const normalized = normalizeHeroChip(chip);
      return normalized ? [{ ...normalized, product: chip.product }] : [];
    }));
    setDirty(true);
  }, []);

  const patchSelected = useCallback(
    (patch: (c: WorkChip) => Partial<WorkChip>) => {
      mutate((cur) =>
        cur.map((c) => (selected.includes(c.productId) ? { ...c, ...patch(c) } : c)),
      );
    },
    [mutate, selected],
  );

  /* ---------- selection ---------- */
  const toggleSelect = (id: string, additive: boolean) => {
    setSelected((cur) =>
      additive ? (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]) : [id],
    );
  };
  const clearSel = () => setSelected([]);

  /* ---------- move / align / distribute ---------- */
  const nudge = (dx: number, dy: number) => {
    if (!selectedChips.length) return;
    patchSelected((c) => ({
      bx: c.bx + dx,
      by: c.by + dy,
    }));
  };

  const align = (axis: "x" | "y", mode: "min" | "center" | "max") => {
    if (selectedChips.length < 1) return;
    const boxes = selectedChips.map((c) => {
      const size = defaultSize(c);
      const w = c.w ?? size.w;
      const h = c.h ?? size.h;
      return { id: c.productId, l: ANCHOR.x + c.bx - w / 2, r: ANCHOR.x + c.bx + w / 2, t: ANCHOR.y + c.by - h / 2, b: ANCHOR.y + c.by + h / 2, w, h };
    });
    const minX = Math.min(...boxes.map((b) => b.l));
    const maxX = Math.max(...boxes.map((b) => b.r));
    const minY = Math.min(...boxes.map((b) => b.t));
    const maxY = Math.max(...boxes.map((b) => b.b));
    mutate((cur) =>
      cur.map((c) => {
        const b = boxes.find((x) => x.id === c.productId);
        if (!b) return c;
        let nl = b.l;
        let nt = b.t;
        if (axis === "x") {
          nl = mode === "min" ? minX : mode === "max" ? maxX - b.w : (minX + maxX) / 2 - b.w / 2;
        } else {
          nt = mode === "min" ? minY : mode === "max" ? maxY - b.h : (minY + maxY) / 2 - b.h / 2;
        }
        const snapped = snap > 0
          ? { l: Math.round(nl / snap) * snap, t: Math.round(nt / snap) * snap }
          : { l: nl, t: nt };
        return {
          ...c,
          bx: Math.round((snapped.l + b.w / 2 - ANCHOR.x) * 10) / 10,
          by: Math.round((snapped.t + b.h / 2 - ANCHOR.y) * 10) / 10,
        };
      }),
    );
  };

  const spread = (factor: number) => {
    if (selectedChips.length < 2) return;
    const cx = selectedChips.reduce((t, c) => t + c.bx, 0) / selectedChips.length;
    const cy = selectedChips.reduce((t, c) => t + c.by, 0) / selectedChips.length;
    patchSelected((c) => ({
      bx: Math.round((cx + (c.bx - cx) * factor) * 10) / 10,
      by: Math.round((cy + (c.by - cy) * factor) * 10) / 10,
    }));
  };

  const zOrder = (mode: "up" | "down" | "front" | "back") => {
    if (!selectedChips.length) return;
    const zs = chips.map((chip) => chip.z);
    const lo = Math.min(...zs);
    const hi = Math.max(...zs);
    patchSelected((c) => ({
      z: mode === "up" ? c.z + 1 : mode === "down" ? c.z - 1 : mode === "front" ? hi + 1 : lo - 1,
    }));
  };

  const resize = (dw: number, dh: number) => {
    patchSelected((c) => {
      const size = defaultSize(c);
      const w = c.w ?? size.w;
      const h = c.h ?? size.h;
      return { w: Math.max(30, Math.round(w + dw)), h: Math.max(30, Math.round(h + dh)) };
    });
  };

  const scaleBoth = (delta: number) => resize(delta, delta);

  const resetSize = () => {
    patchSelected(() => ({ w: undefined, h: undefined }));
  };

  /* ---------- add / remove ---------- */
  const addProduct = (p: Product) => {
    if (chips.some((c) => c.productId === p.id)) return;
    // place in a free spot on the back ring so it never lands dead-centre
    const ang = (chips.length / 12) * Math.PI * 2;
    const chip: WorkChip = {
      productId: p.id,
      bx: Math.round(Math.cos(ang) * 260),
      by: Math.round(Math.sin(ang) * 60),
      z: 1,
      product: p,
    };
    mutate((cur) => [...cur, chip]);
    setSelected([p.id]);
    setShowAdd(false);
    setMsg(`Added ${p.name} — drag it into place, then Save arrangement.`);
  };

  const removeSelected = () => {
    if (!selectedChips.length) return;
    const names = selectedChips.map((c) => c.product.name).join(", ");
    mutate((cur) => cur.filter((c) => !selected.includes(c.productId)));
    setSelected([]);
    setMsg(`Removed from the home group: ${names} (the product itself stays in the catalog).`);
  };

  /* ---------- drag ---------- */
  const onChipPointerDown = (e: ReactPointerEvent, chip: WorkChip) => {
    if (e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    if (!selected.includes(chip.productId)) toggleSelect(chip.productId, e.shiftKey);
    else if (e.shiftKey) toggleSelect(chip.productId, true);
    const orig = new Map<string, { bx: number; by: number }>();
    const moving = selected.includes(chip.productId)
      ? selectedChips.some((c) => c.productId === chip.productId)
        ? selectedChips
        : [chip]
      : [chip];
    moving.forEach((c) => orig.set(c.productId, { bx: c.bx, by: c.by }));
    dragRef.current = { id: chip.productId, startX: e.clientX, startY: e.clientY, orig };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };

  const onChipPointerMove = (e: ReactPointerEvent) => {
    const drag = dragRef.current;
    if (!drag) return;
    const canvas = canvasRef.current;
    const scale = canvas ? CANVAS_W / canvas.getBoundingClientRect().width : 1;
    let dx = (e.clientX - drag.startX) * scale;
    let dy = (e.clientY - drag.startY) * scale;
    if (snap > 0) {
      dx = Math.round(dx / snap) * snap;
      dy = Math.round(dy / snap) * snap;
    }
    setChips((cur) =>
      cur.map((c) => {
        const o = drag.orig.get(c.productId);
        if (!o) return c;
        return { ...c, ...normalizeHeroChip({ ...c, bx: Math.round(o.bx + dx), by: Math.round(o.by + dy) }) };
      }),
    );
    setDirty(true);
  };

  const onChipPointerUp = () => {
    dragRef.current = null;
  };

  /* ---------- save / reset ---------- */
  const onSave = async () => {
    setBusy(true);
    setError("");
    try {
      const layout: HeroChipLayout = {
        version: 1,
        imageBounds: "trimmed",
        composition: "family-arc",
        chips: previewLayout.chips,
        motion,
        updatedBy: "admin",
      };
      await ops.saveHeroLayout(layout);
      setDirty(false);
      setMsg("Arrangement saved — the home page now uses it.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed");
    } finally {
      setBusy(false);
      setTimeout(() => setMsg(""), 4000);
    }
  };

  const onReset = async () => {
    if (!confirm("Reset the home group to the default family layout?")) return;
    setBusy(true);
    try {
      await ops.clearHeroLayout();
      setChips(seedLayout(products));
      setMotion(normalizeShowcaseMotion());
      setSelected([]);
      setDirty(false);
      setMsg("Arrangement reset to the default layout.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Reset failed");
    } finally {
      setBusy(false);
      setTimeout(() => setMsg(""), 4000);
    }
  };

  const notInGroup = products.filter((p) => !chips.some((c) => c.productId === p.id));

  return (
    <>
      <header className="admin-head">
        <div>
          <h1>Home product group</h1>
          <div className="sub">
            Drag products to arrange the hero family shot · shift-click to multi-select ·{" "}
            {mode === "convex" ? "synced live via Convex" : "saved in this browser"}.
          </div>
        </div>
        <div style={{ display: "flex", gap: 10 }}>
          <button className="admin-btn" disabled={busy || !chips.length} onClick={() => {
            const arranged = arrangeHeroChips(chips.map(chip => chip.product));
            const byId = new Map(chips.map(chip => [chip.productId, chip.product]));
            mutate(() => arranged.map(chip => ({ ...chip, product: byId.get(chip.productId)! })));
            setMsg("Family portrait arranged in curved rows. Review the live preview, then save your arrangement.");
          }}>Arrange family portrait</button>
          <button className="admin-btn" onClick={() => setShowAdd((v) => !v)}>
            + Add product to group
          </button>
          <button className="admin-btn" onClick={onReset} disabled={busy}>
            Reset layout
          </button>
          <button className="admin-btn primary" onClick={onSave} disabled={busy || !dirty}>
            {busy ? "Saving…" : dirty ? "Save arrangement" : "Saved"}
          </button>
        </div>
      </header>

      {error && (
        <div className="admin-card" role="alert" style={{ borderColor: "#e02129" }}>
          <span style={{ color: "var(--red)" }}>{error}</span>
        </div>
      )}
      {msg && (
        <div className="admin-card" role="status" style={{ borderColor: "#2e7d55" }}>
          <span style={{ color: "var(--text-hi)" }}>{msg}</span>
        </div>
      )}

      {/* ADD PRODUCT PICKER — the piece the old controller was missing */}
      {showAdd && (
        <div className="admin-card">
          <h3>Add a product to the home group</h3>
          <p className="pill-note" style={{ marginBottom: 10 }}>
            {notInGroup.length === 0
              ? "Every product in the catalog is already in the group."
              : `${notInGroup.length} product${notInGroup.length === 1 ? "" : "s"} not yet in the group — click to add.`}
          </p>
          <div className="add-chip-grid">
            {products.map((p) => {
              const added = chips.some((c) => c.productId === p.id);
              return (
                <button key={p.id} className={`add-chip${added ? " added" : ""}`} onClick={() => addProduct(p)}>
                  <img loading="lazy" decoding="async" src={p.image} alt="" />
                  <span>
                    {p.name}
                    <span className="ac-cat">{p.category}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div className="admin-card arrange-editor">
        <div className="admin-toolbar">
          <span className="pill-note">STEP</span>
          {[1, 4, 10, 25].map((v) => (
            <button key={v} className={`admin-btn small${step === v ? " primary" : ""}`} onClick={() => setStep(v)}>
              {v}
            </button>
          ))}
          <span className="pill-note" style={{ marginLeft: 10 }}>
            SNAP
          </span>
          <input
            type="number"
            min={0}
            step={2}
            value={snap}
            onChange={(e) => setSnap(Math.max(0, Number(e.target.value) || 0))}
            style={{ width: 64 }}
            aria-label="Snap to grid"
            name="snap"
          />
          <button
            className={`admin-btn small${guides ? " primary" : ""}`}
            onClick={() => setGuides((v) => !v)}
          >
            Guides
          </button>
          <span className="pill-note" style={{ marginLeft: "auto" }}>
            {selected.length ? `${selected.length} selected` : "nothing selected"}
          </span>
        </div>

        <div ref={canvasWrapRef} className="arrange-canvas-wrap" style={{ height: CANVAS_H * canvasScale }}>
        <div
          ref={canvasRef}
          className={`arrange-canvas${guides ? " center-guide middle-guide" : ""}`}
          style={{ width: CANVAS_W, height: CANVAS_H, transform: `scale(${canvasScale})`, transformOrigin: "top left" }}
          onPointerDown={(e) => {
            if (e.target === e.currentTarget) clearSel();
          }}
        >
          {chips.map((c) => {
            const size = defaultSize(c);
            const w = c.w ?? size.w;
            const h = c.h ?? size.h;
            return (
              <button
                type="button"
                key={c.productId}
                className={`arrange-chip${selected.includes(c.productId) ? " selected" : ""}`}
                style={{
                  left: ANCHOR.x + c.bx,
                  top: ANCHOR.y + c.by,
                  width: w,
                  height: h,
                  zIndex: Math.max(1, Math.min(40, 20 + c.z)),
                }}
                onPointerDown={(e) => onChipPointerDown(e, c)}
                onPointerMove={onChipPointerMove}
                onPointerUp={onChipPointerUp}
                onPointerCancel={onChipPointerUp}
                onLostPointerCapture={onChipPointerUp}
                tabIndex={0}
                aria-label={`Select ${c.product.name}`}
                aria-pressed={selected.includes(c.productId)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") { event.preventDefault(); toggleSelect(c.productId, event.shiftKey); }
                  const delta = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[event.key];
                  if (delta && selected.includes(c.productId)) { event.preventDefault(); nudge(delta[0], delta[1]); }
                }}
              >
                <span className="disc">
                  <img
                    className="arrange-product-image"
                    src={showcaseImageFor(c.product)}
                    alt={c.product.name}
                    width={w}
                    height={h}
                    draggable={false}
                  />
                </span>
                <span className="chip-name">{c.product.name}</span>
              </button>
            );
          })}
        </div>
        </div>
        <p className="pill-note" style={{ marginTop: 8 }}>
          Drag to move. Shift-click to select multiple products. Use arrow keys to nudge a selected product.
        </p>
      </div>
      <div className="admin-card">
        <h3>Selected products</h3>
        {selectedChips.length === 0 ? (
          <div className="empty-state">Click a product on the canvas to select it. Shift-click adds to the selection.</div>
        ) : (
          <div className="admin-toolbar">
            <button className="admin-btn small" aria-label="Move selected products left" onClick={() => nudge(-step, 0)}>
              ←
            </button>
            <button className="admin-btn small" aria-label="Move selected products up" onClick={() => nudge(0, -step)}>
              ↑
            </button>
            <button className="admin-btn small" aria-label="Move selected products down" onClick={() => nudge(0, step)}>
              ↓
            </button>
            <button className="admin-btn small" aria-label="Move selected products right" onClick={() => nudge(step, 0)}>
              →
            </button>
            <span className="pill-note" style={{ marginLeft: 8 }}>
              MOVE
            </span>
            <button className="admin-btn small" onClick={() => align("x", "min")}>
              Left
            </button>
            <button className="admin-btn small" onClick={() => align("x", "center")}>
              Centre
            </button>
            <button className="admin-btn small" onClick={() => align("x", "max")}>
              Right
            </button>
            <button className="admin-btn small" onClick={() => align("y", "min")}>
              Top
            </button>
            <button className="admin-btn small" onClick={() => align("y", "center")}>
              Middle
            </button>
            <button className="admin-btn small" onClick={() => align("y", "max")}>
              Bottom
            </button>
            <span className="pill-note" style={{ marginLeft: 8 }}>
              SPREAD
            </span>
            <button className="admin-btn small" onClick={() => spread(0.92)}>
              Closer
            </button>
            <button className="admin-btn small" onClick={() => spread(1.08)}>
              Wider
            </button>
            <span className="pill-note" style={{ marginLeft: 8 }}>
              DEPTH
            </span>
            <button className="admin-btn small" onClick={() => zOrder("up")}>
              Up
            </button>
            <button className="admin-btn small" onClick={() => zOrder("down")}>
              Down
            </button>
            <button className="admin-btn small" onClick={() => zOrder("front")}>
              Bring front
            </button>
            <button className="admin-btn small" onClick={() => zOrder("back")}>
              Send back
            </button>
            <span className="pill-note" style={{ marginLeft: 8 }}>
              SIZE
            </span>
            <button className="admin-btn small" onClick={() => scaleBoth(-6)}>
              Scale−
            </button>
            <button className="admin-btn small" onClick={() => scaleBoth(6)}>
              Scale+
            </button>
            <button className="admin-btn small" onClick={() => resize(-6, 0)}>
              W−
            </button>
            <button className="admin-btn small" onClick={() => resize(6, 0)}>
              W+
            </button>
            <button className="admin-btn small" onClick={() => resize(0, -6)}>
              H−
            </button>
            <button className="admin-btn small" onClick={() => resize(0, 6)}>
              H+
            </button>
            <button className="admin-btn small" onClick={resetSize}>
              Reset
            </button>
            <button className="admin-btn small danger" onClick={removeSelected} style={{ marginLeft: "auto" }}>
              Remove from group
            </button>
          </div>
        )}
      </div>
      <div className="admin-card arrange-preview">
        <h3>Animation & live preview</h3>
        <p className="pill-note">Preview your unsaved changes. Hover over the products or use Expand collection to check the motion.</p>
        <div className="arrange-motion-controls">
          {(["scatterSpread", "durationMs", "tiltDeg"] as const).map((key) => (
            <label key={key}>
              <span>{key === "scatterSpread" ? "Expansion" : key === "durationMs" ? "Duration" : "Product tilt"}<b>{motion[key]}{key === "durationMs" ? " ms" : key === "tiltDeg" ? "°" : "×"}</b></span>
              <input type="range" name={key} {...SHOWCASE_MOTION_BOUNDS[key]} value={motion[key]} onChange={(event) => { setMotion((current) => ({ ...current, [key]: Number(event.target.value) })); setDirty(true); }} />
            </label>
          ))}
        </div>
        <ProductShowcase layoutOverride={previewLayout} />
      </div>

    </>
  );
}
