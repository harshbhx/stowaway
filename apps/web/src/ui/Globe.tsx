// The globe: land as a field of dots (public/graph/land.json, from Natural Earth), turned to face one place,
// with the routes into it drawn as arcs from the places species ride in from. One canvas, no library.
// It turns to a new place, draws its routes in, then sends a slow light along each route. Drag to turn it.
// With reduced motion it jumps and holds still. Colours come from CSS variables, so both modes work.
// `horizon` draws it as the start page's fold does: as wide as the canvas, its top near the canvas's top edge, so a
// canvas shorter than it is wide shows the globe rising from below, cropped.
import { useEffect, useMemo, useRef } from "react";
import { useJson, type PlaceRow } from "../lib/data";
import { mapPoint } from "../lib/mapPoint";

export interface GlobeRoute {
  from: number; // place id
  weight: number; // any scale; the heaviest route is drawn thickest
}

type V3 = [number, number, number];
const RAD = Math.PI / 180;
const vec = (lon: number, lat: number): V3 => [Math.cos(lat * RAD) * Math.cos(lon * RAD), Math.cos(lat * RAD) * Math.sin(lon * RAD), Math.sin(lat * RAD)];
const ease = (t: number) => 1 - (1 - t) ** 3;
const reduced = () => typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Points along the great circle from a to b, lifted off the surface towards the middle. */
function greatCircle(a: V3, b: V3, n = 48): [V3, number][] {
  const w = Math.acos(Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2])));
  if (w < 1e-6) return [[a, 1]];
  const lift = 0.06 + 0.22 * Math.min(w, 1.8) / 1.8;
  const out: [V3, number][] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const s1 = Math.sin((1 - t) * w) / Math.sin(w), s2 = Math.sin(t * w) / Math.sin(w);
    out.push([[s1 * a[0] + s2 * b[0], s1 * a[1] + s2 * b[1], s1 * a[2] + s2 * b[2]], 1 + lift * Math.sin(Math.PI * t)]);
  }
  return out;
}

interface View { lon: number; lat: number }

/** Orthographic projection of a unit vector (optionally lifted by h) for a view centred on (lon, lat). */
function project([x, y, z]: V3, v: View, h = 1): [number, number, number] {
  const l0 = v.lon * RAD, p0 = v.lat * RAD;
  const cl = Math.cos(l0), sl = Math.sin(l0), cp = Math.cos(p0), sp = Math.sin(p0);
  // rotate so the view centre is (1, 0, 0)
  const x1 = x * cl + y * sl, y1 = -x * sl + y * cl;
  const depth = x1 * cp + z * sp;
  const up = -x1 * sp + z * cp;
  return [y1 * h, -up * h, depth];
}

export function Globe({ places, target, routes, label, tilt = 8, horizon = false }: { places: PlaceRow[] | null; target: number | null; routes: GlobeRoute[]; label: string; /** degrees the place sits above the centre */ tilt?: number; /** size the globe by the canvas's width and sit it at the top, for a canvas that crops it */ horizon?: boolean }) {
  const land = useJson<number[]>("land.json");
  const canvas = useRef<HTMLCanvasElement>(null);
  const state = useRef({ view: { lon: 20, lat: 20 } as View, from: { lon: 20, lat: 20 } as View, to: { lon: 20, lat: 20 } as View, turnAt: 0, drawAt: 0, drag: null as null | { x: number; y: number; view: View } });
  const dots = useMemo(() => {
    if (!land) return null;
    const out: V3[] = [];
    for (let i = 0; i < land.length; i += 2) out.push(vec(land[i] / 10, land[i + 1] / 10));
    return out;
  }, [land]);
  const byId = useMemo(() => new Map((places ?? []).map((p) => [p.id, p])), [places]);
  const t = target != null ? byId.get(target) : undefined;
  const arcs = useMemo(() => {
    if (!t) return [];
    const max = Math.max(...routes.map((r) => r.weight), 1e-9);
    return routes
      .map((r) => ({ src: byId.get(r.from), w: r.weight / max }))
      .filter((r): r is { src: PlaceRow; w: number } => !!r.src && r.src.id !== t.id)
      .map((r) => ({ w: r.w, src: vec(...mapPoint(r.src)), pts: greatCircle(vec(...mapPoint(r.src)), vec(...mapPoint(t))) }));
  }, [routes, t, byId]);

  // turn to the target: the place sits a little above centre so the routes into it have room below
  useEffect(() => {
    if (!t) return;
    const s = state.current;
    s.from = { ...s.view };
    const [tLon, tLat] = mapPoint(t);
    let lon = tLon;
    while (lon - s.from.lon > 180) lon -= 360;
    while (lon - s.from.lon < -180) lon += 360;
    s.to = { lon, lat: Math.max(-60, Math.min(60, tLat - tilt)) };
    s.turnAt = performance.now();
  }, [t, tilt]);
  useEffect(() => {
    state.current.drawAt = performance.now();
  }, [arcs]);

  useEffect(() => {
    const el = canvas.current;
    if (!el || !dots) return;
    const ctx = el.getContext("2d");
    if (!ctx) return;
    const still = reduced();
    let raf = 0;
    let visible = true;
    const css = getComputedStyle(el);
    const col = (name: string, fallback: string) => css.getPropertyValue(name).trim() || fallback;

    const frame = (now: number) => {
      const s = state.current;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = el.clientWidth, h = el.clientHeight;
      if (el.width !== Math.round(w * dpr) || el.height !== Math.round(h * dpr)) {
        el.width = Math.round(w * dpr);
        el.height = Math.round(h * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      if (!s.drag) {
        const k = still ? 1 : ease(Math.min(1, (now - s.turnAt) / 1400));
        s.view = { lon: s.from.lon + (s.to.lon - s.from.lon) * k, lat: s.from.lat + (s.to.lat - s.from.lat) * k };
      }
      const R = horizon ? w * 0.46 : Math.min(w, h) * 0.39, cx = w / 2, cy = horizon ? R + w * 0.04 : h / 2;
      const dot = col("--globe-dot", "#8a8f98"), arc = col("--globe-arc", "#828fff");

      // sphere and rim: depth from a surface step and a hairline, no glow around it
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, Math.PI * 2);
      ctx.fillStyle = col("--globe-sphere", "#0f1011");
      ctx.fill();
      ctx.strokeStyle = col("--globe-rim", "#23252a");
      ctx.lineWidth = 1;
      ctx.stroke();

      // land
      ctx.fillStyle = dot;
      const r0 = Math.max(0.9, R / 260);
      for (const d of dots) {
        const [x, y, z] = project(d, s.view);
        if (z <= 0.02) continue;
        ctx.globalAlpha = 0.16 + 0.6 * z;
        ctx.fillRect(cx + x * R - r0, cy + y * R - r0, r0 * 2, r0 * 2);
      }
      ctx.globalAlpha = 1;

      // routes: drawn in over 900 ms (staggered), then a light travels each one
      const drawn = still ? 1 : Math.min(1, (now - s.drawAt) / 900);
      arcs.forEach((a, i) => {
        const k = still ? 1 : ease(Math.max(0, Math.min(1, drawn * 1.6 - i * 0.06)));
        if (k <= 0) return;
        const n = Math.max(2, Math.round(a.pts.length * k));
        ctx.beginPath();
        let on = false;
        for (let j = 0; j < n; j++) {
          const [p, lift] = a.pts[j];
          const [x, y, z] = project(p, s.view, lift);
          const show = z > 0 || (Math.hypot(x, y) > 1 && z > -0.06);
          if (show && on) ctx.lineTo(cx + x * R, cy + y * R);
          else if (show) ctx.moveTo(cx + x * R, cy + y * R);
          on = show;
        }
        ctx.strokeStyle = arc;
        ctx.globalAlpha = 0.35 + 0.6 * a.w;
        ctx.lineWidth = 1 + 1.6 * a.w;
        ctx.lineCap = "round";
        ctx.stroke();
        ctx.globalAlpha = 1;
        const [sx, sy, sz] = project(a.src, s.view);
        if (sz > 0) {
          ctx.fillStyle = col("--globe-src", "#d0d6e0");
          ctx.beginPath();
          ctx.arc(cx + sx * R, cy + sy * R, 2.2 + 1.4 * a.w, 0, Math.PI * 2);
          ctx.fill();
        }
        if (!still && k >= 1) {
          const u = ((now / 2600 + i * 0.37) % 1);
          const [p, lift] = a.pts[Math.floor(u * (a.pts.length - 1))];
          const [x, y, z] = project(p, s.view, lift);
          if (z > 0 || (Math.hypot(x, y) > 1 && z > -0.06)) {
            const g = ctx.createRadialGradient(cx + x * R, cy + y * R, 0, cx + x * R, cy + y * R, 6);
            g.addColorStop(0, "#ffffffcc");
            g.addColorStop(1, "#ffffff00");
            ctx.fillStyle = g;
            ctx.fillRect(cx + x * R - 6, cy + y * R - 6, 12, 12);
          }
        }
      });

      // the place itself
      if (t) {
        const [x, y, z] = project(vec(...mapPoint(t)), s.view);
        if (z > 0) {
          const pulse = still ? 0.5 : (now / 1600) % 1;
          ctx.beginPath();
          ctx.arc(cx + x * R, cy + y * R, 5 + 14 * pulse, 0, Math.PI * 2);
          ctx.strokeStyle = arc;
          ctx.globalAlpha = 0.7 * (1 - pulse);
          ctx.lineWidth = 1.5;
          ctx.stroke();
          ctx.globalAlpha = 1;
          ctx.beginPath();
          ctx.arc(cx + x * R, cy + y * R, 4.5, 0, Math.PI * 2);
          ctx.fillStyle = col("--globe-target", "#f7f8f8");
          ctx.fill();
        }
      }
      if (visible && !still) raf = requestAnimationFrame(frame);
    };

    const io = new IntersectionObserver(([e]) => {
      const was = visible;
      visible = e.isIntersecting && !document.hidden;
      if (visible && !was) raf = requestAnimationFrame(frame);
    });
    io.observe(el);
    const ro = new ResizeObserver(() => still && requestAnimationFrame(frame));
    ro.observe(el);
    raf = requestAnimationFrame(frame);
    // with reduced motion there is no loop: redraw when the target or the routes change, or after a drag
    const redraw = () => still && requestAnimationFrame(frame);
    el.addEventListener("globe:redraw", redraw);
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
      el.removeEventListener("globe:redraw", redraw);
    };
  }, [dots, arcs, t, horizon]);

  const onDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const s = state.current;
    s.drag = { x: e.clientX, y: e.clientY, view: { ...s.view } };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const s = state.current;
    if (!s.drag) return;
    const k = 180 / Math.max(240, e.currentTarget.clientWidth);
    s.view = { lon: s.drag.view.lon - (e.clientX - s.drag.x) * k, lat: Math.max(-70, Math.min(70, s.drag.view.lat + (e.clientY - s.drag.y) * k)) };
    e.currentTarget.dispatchEvent(new Event("globe:redraw"));
  };
  const onUp = () => {
    const s = state.current;
    if (!s.drag) return;
    s.drag = null;
    s.from = s.to = { ...s.view };
  };

  return (
    <canvas
      ref={canvas}
      className="globe"
      data-ready={land ? "true" : undefined}
      role="img"
      aria-label={label}
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerCancel={onUp}
    />
  );
}
