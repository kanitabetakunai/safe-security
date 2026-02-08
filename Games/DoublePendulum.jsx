import React, { useRef, useEffect, useState } from "react";

const G = 9.81;
const M1 = 1;
const M2 = 1;
const L1 = 1;
const L2 = 1;
const DT = 1 / 60;
const SCALE = 120;
/** シミュレーション速度（1より小さいとゆっくり） */
const TIME_SCALE = 0.35;
/** 空気抵抗（角速度に比例して減速） */
const DAMPING = 0.08;

function integrate(state, dt) {
  dt = dt * TIME_SCALE;
  const [t1, t2, w1, w2] = state;
  const d = 2 * M1 + M2 - M2 * Math.cos(2 * t1 - 2 * t2);
  const t1dd =
    (-G * (2 * M1 + M2) * Math.sin(t1) -
      M2 * G * Math.sin(t1 - 2 * t2) -
      2 *
        Math.sin(t1 - t2) *
        M2 *
        (w2 * w2 * L2 + w1 * w1 * L1 * Math.cos(t1 - t2))) /
    (L1 * d);
  const t2dd =
    (2 *
      Math.sin(t1 - t2) *
      (w1 * w1 * L1 * (M1 + M2) +
        G * (M1 + M2) * Math.cos(t1) +
        w2 * w2 * L2 * M2 * Math.cos(t1 - t2))) /
    (L2 * d);
  const w1New = w1 + t1dd * dt - DAMPING * w1 * dt;
  const w2New = w2 + t2dd * dt - DAMPING * w2 * dt;
  return [t1 + w1 * dt, t2 + w2 * dt, w1New, w2New];
}

export default function DoublePendulum() {
  const canvasRef = useRef(null);
  const stateRef = useRef([Math.PI / 2, Math.PI / 2, 0, 0]);
  const dragRef = useRef(null);
  const animRef = useRef(null);
  const prevDragRef = useRef({ t1: 0, t2: 0 });
  const playingRef = useRef(true);
  const [playing, setPlaying] = useState(true);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    let width = 300;
    let height = 400;

    const setSize = () => {
      const dpr = window.devicePixelRatio || 1;
      const rect = canvas.getBoundingClientRect();
      width = rect.width;
      height = rect.height;
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      ctx.scale(dpr, dpr);
    };
    setSize();
    window.addEventListener("resize", setSize);

    const cx = width / 2;
    const cy = 80;

    const draw = () => {
      const [t1, t2] = stateRef.current;
      const x1 = cx + L1 * SCALE * Math.sin(t1);
      const y1 = cy + L1 * SCALE * Math.cos(t1);
      const x2 = x1 + L2 * SCALE * Math.sin(t2);
      const y2 = y1 + L2 * SCALE * Math.cos(t2);

      ctx.clearRect(0, 0, width, height);

      ctx.strokeStyle = "#475569";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(cx - 20, cy);
      ctx.lineTo(cx + 20, cy);
      ctx.stroke();

      ctx.strokeStyle = "#0ea5e9";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(x1, y1);
      ctx.stroke();

      ctx.strokeStyle = "#06b6d4";
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();

      ctx.fillStyle = "#1e293b";
      ctx.beginPath();
      ctx.arc(cx, cy, 6, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#0ea5e9";
      ctx.beginPath();
      ctx.arc(x1, y1, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#0369a1";
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = "#06b6d4";
      ctx.beginPath();
      ctx.arc(x2, y2, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#0891b2";
      ctx.stroke();
    };

    const step = () => {
      if (playingRef.current && !dragRef.current) {
        stateRef.current = integrate(stateRef.current, DT);
      }
      draw();
      animRef.current = requestAnimationFrame(step);
    };
    animRef.current = requestAnimationFrame(step);

    const hitTest = (x, y) => {
      const [t1, t2] = stateRef.current;
      const x1 = cx + L1 * SCALE * Math.sin(t1);
      const y1 = cy + L1 * SCALE * Math.cos(t1);
      const x2 = x1 + L2 * SCALE * Math.sin(t2);
      const y2 = y1 + L2 * SCALE * Math.cos(t2);
      const r = 28;
      if ((x - x2) ** 2 + (y - y2) ** 2 < r * r) return "m2";
      if ((x - x1) ** 2 + (y - y1) ** 2 < r * r) return "m1";
      return null;
    };

    const getClientCoords = (e) => {
      const rect = canvas.getBoundingClientRect();
      return {
        x: ((e.clientX ?? e.touches?.[0]?.clientX) - rect.left) * (width / rect.width),
        y: ((e.clientY ?? e.touches?.[0]?.clientY) - rect.top) * (height / rect.height),
      };
    };

    const r1 = L1 * SCALE;
    const r2 = L2 * SCALE;

    /** 指(px,py)の方向にm1を置いたときの角度 t1 */
    const pointerToT1 = (px, py) => {
      const dx = px - cx;
      const dy = py - cy;
      const d = Math.hypot(dx, dy) || 1;
      return Math.atan2(dx, dy);
    };

    /** 指(px,py)にm2を合わせる (x1,y1) を円-円の交点で求めて t1,t2 を返す */
    const pointerToT1T2 = (px, py) => {
      const [t1cur, t2cur] = stateRef.current;
      const x1cur = cx + r1 * Math.sin(t1cur);
      const y1cur = cy + r1 * Math.cos(t1cur);
      const ax = cx;
      const ay = cy;
      const bx = px;
      const by = py;
      const d = Math.hypot(bx - ax, by - ay) || 1;
      if (d >= r1 + r2) {
        const t1 = Math.atan2(bx - ax, by - ay);
        const t2 = t1;
        return [t1, t2];
      }
      if (d <= Math.abs(r1 - r2)) {
        const t1 = Math.atan2(bx - ax, by - ay);
        const t2 = t1;
        return [t1, t2];
      }
      const x1 = (d * d + r1 * r1 - r2 * r2) / (2 * d);
      const h = Math.sqrt(Math.max(0, r1 * r1 - x1 * x1));
      const ux = (bx - ax) / d;
      const uy = (by - ay) / d;
      const perpX = -uy;
      const perpY = ux;
      const p1x = ax + ux * x1 + perpX * h;
      const p1y = ay + uy * x1 + perpY * h;
      const p2x = ax + ux * x1 - perpX * h;
      const p2y = ay + uy * x1 - perpY * h;
      const dist1 = (p1x - x1cur) ** 2 + (p1y - y1cur) ** 2;
      const dist2 = (p2x - x1cur) ** 2 + (p2y - y1cur) ** 2;
      const x1p = dist1 <= dist2 ? p1x : p2x;
      const y1p = dist1 <= dist2 ? p1y : p2y;
      const t1 = Math.atan2(x1p - ax, y1p - ay);
      const t2 = Math.atan2(px - x1p, py - y1p);
      return [t1, t2];
    };

    const onDown = (e) => {
      e.preventDefault();
      const { x, y } = getClientCoords(e);
      const hit = hitTest(x, y);
      if (hit) dragRef.current = { hit, lastX: x, lastY: y };
    };

    const onMove = (e) => {
      if (!dragRef.current) return;
      e.preventDefault();
      const { x, y } = getClientCoords(e);
      const [t1, t2, w1, w2] = stateRef.current;
      prevDragRef.current = { t1, t2 };
      if (dragRef.current.hit === "m1") {
        const t1new = pointerToT1(x, y);
        stateRef.current = [t1new, t2, (t1new - t1) * 18, w2];
      } else if (dragRef.current.hit === "m2") {
        const [t1new, t2new] = pointerToT1T2(x, y);
        stateRef.current = [t1new, t2new, (t1new - t1) * 18, (t2new - t2) * 18];
      }
      dragRef.current.lastX = x;
      dragRef.current.lastY = y;
    };

    const onUp = () => {
      if (dragRef.current) {
        const [t1, t2] = stateRef.current;
        if (playingRef.current) {
          const prev = prevDragRef.current;
          const v1 = (t1 - prev.t1) * 12;
          const v2 = (t2 - prev.t2) * 12;
          stateRef.current = [t1, t2, v1, v2];
        } else {
          stateRef.current = [t1, t2, 0, 0];
        }
      }
      dragRef.current = null;
    };

    canvas.addEventListener("mousedown", onDown);
    canvas.addEventListener("mousemove", onMove);
    canvas.addEventListener("mouseup", onUp);
    canvas.addEventListener("mouseleave", onUp);
    canvas.addEventListener("touchstart", onDown, { passive: false });
    canvas.addEventListener("touchmove", onMove, { passive: false });
    canvas.addEventListener("touchend", onUp);

    return () => {
      window.removeEventListener("resize", setSize);
      if (animRef.current) cancelAnimationFrame(animRef.current);
      canvas.removeEventListener("mousedown", onDown);
      canvas.removeEventListener("mousemove", onMove);
      canvas.removeEventListener("mouseup", onUp);
      canvas.removeEventListener("mouseleave", onUp);
      canvas.removeEventListener("touchstart", onDown);
      canvas.removeEventListener("touchmove", onMove);
      canvas.removeEventListener("touchend", onUp);
    };
  }, []);

  return (
    <div
      style={{
        minHeight: "100vh",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        padding: 20,
        background: "linear-gradient(180deg, #f8fafc 0%, #e2e8f0 100%)",
        fontFamily: "system-ui, sans-serif",
      }}
    >
      <div style={{ fontSize: 18, marginBottom: 8, color: "#334155" }}>二重振り子</div>
      <div style={{ fontSize: 13, color: "#64748b", marginBottom: 12 }}>
        青い玉をドラッグして動かせる · 停止中は位置を調節できる
      </div>
      <canvas
        ref={canvasRef}
        style={{
          width: "100%",
          maxWidth: 320,
          height: 420,
          display: "block",
          borderRadius: 12,
          background: "#fff",
          boxShadow: "0 4px 20px rgba(0,0,0,0.08)",
          touchAction: "none",
        }}
      />
      <button
        type="button"
        onClick={() => {
          playingRef.current = !playingRef.current;
          setPlaying((p) => !p);
        }}
        style={{
          marginTop: 16,
          padding: "10px 24px",
          fontSize: 16,
          fontWeight: 600,
          color: "#fff",
          background: playing ? "#64748b" : "#0ea5e9",
          border: "none",
          borderRadius: 10,
          cursor: "pointer",
          boxShadow: "0 2px 8px rgba(0,0,0,0.15)",
        }}
      >
        {playing ? "停止" : "再生"}
      </button>
    </div>
  );
}
