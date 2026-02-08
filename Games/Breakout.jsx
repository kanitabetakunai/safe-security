import React, { useState, useRef, useEffect } from "react";

const ROWS = 4;
const COLS = 8;
const PADDLE_W = 80;
const BALL_R = 6;
const BRICK_W = 36;
const BRICK_H = 16;
const W = 320;
const H = 400;
const ITEM_DROP_CHANCE = 0.35;
const ITEM_FALL = 2.2;
const ITEM_SIZE = 14;

const ITEM_TYPES = [
  { type: "wide", label: "WIDE", color: "#22c55e", duration: 10000 },
  { type: "score", label: "+100", color: "#eab308", duration: 0 },
  { type: "slow", label: "SLOW", color: "#3b82f6", duration: 5000 },
];

function getBrickCenter(r) {
  return {
    x: 2 + r.col * (BRICK_W + 4) + BRICK_W / 2,
    y: 24 + r.row * (BRICK_H + 4) + BRICK_H / 2,
  };
}

export default function Breakout() {
  const [paddleX, setPaddleX] = useState(160);
  const [paddleW, setPaddleW] = useState(PADDLE_W);
  const [ball, setBall] = useState({ x: 160, y: 280, vx: 2, vy: -3 });
  const [bricks, setBricks] = useState(() =>
    Array.from({ length: ROWS * COLS }, (_, i) => ({ id: i, row: Math.floor(i / COLS), col: i % COLS }))
  );
  const [items, setItems] = useState([]);
  const [score, setScore] = useState(0);
  const [state, setState] = useState("ready");
  const containerRef = useRef(null);
  const gameAreaRef = useRef(null);
  const rafRef = useRef(0);
  const ballRef = useRef(ball);
  const bricksRef = useRef(bricks);
  const paddleRef = useRef({ x: paddleX, w: paddleW });
  const itemsRef = useRef(items);
  const wideUntilRef = useRef(0);
  const slowUntilRef = useRef(0);
  const itemIdRef = useRef(0);

  ballRef.current = ball;
  bricksRef.current = bricks;
  paddleRef.current = { x: paddleX, w: paddleW };
  itemsRef.current = items;

  useEffect(() => {
    if (state !== "playing") return;
    const loop = () => {
      const now = Date.now();
      const b = ballRef.current;
      const br = bricksRef.current;
      const px = paddleRef.current.x;
      const pw = paddleRef.current.w;
      let { x, y, vx, vy } = b;
      const speedMul = now < slowUntilRef.current ? 0.5 : 1;
      x += vx * speedMul;
      y += vy * speedMul;
      if (x <= BALL_R || x >= W - BALL_R) vx = -vx;
      if (y <= BALL_R) vy = -vy;
      if (y >= H - 20 - BALL_R) {
        if (x >= px - pw / 2 && x <= px + pw / 2) {
          vy = -Math.abs(vy);
          vx += (x - px) * 0.04;
        } else {
          setState("over");
          return;
        }
      }
      let newBr = br;
      for (const r of br) {
        const bc = getBrickCenter(r);
        const dx = Math.abs(x - bc.x);
        const dy = Math.abs(y - bc.y);
        if (dx < BRICK_W / 2 + BALL_R && dy < BRICK_H / 2 + BALL_R) {
          if (dx > dy) vx = -vx;
          else vy = -vy;
          newBr = br.filter((z) => z.id !== r.id);
          if (Math.random() < ITEM_DROP_CHANCE) {
            const it = ITEM_TYPES[Math.floor(Math.random() * ITEM_TYPES.length)];
            setItems((prev) => [
              ...prev,
              { id: ++itemIdRef.current, x: bc.x, y: bc.y, type: it.type, label: it.label, color: it.color },
            ]);
          }
          break;
        }
      }
      setBall({ x, y, vx, vy });
      setBricks(newBr);
      rafRef.current = requestAnimationFrame(loop);
    };
    rafRef.current = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafRef.current);
  }, [state]);

  useEffect(() => {
    if (state !== "playing") return;
    const t = setInterval(() => {
      const now = Date.now();
      if (now >= wideUntilRef.current) setPaddleW(PADDLE_W);
      setItems((prev) => {
        const next = prev
          .map((it) => ({ ...it, y: it.y + ITEM_FALL }))
          .filter((it) => {
            if (it.y < H - 30) return true;
            const px = paddleRef.current.x;
            const pw = paddleRef.current.w;
            if (it.x >= px - pw / 2 - ITEM_SIZE && it.x <= px + pw / 2 + ITEM_SIZE) {
              if (it.type === "wide") {
                wideUntilRef.current = now + 10000;
                setPaddleW(120);
              } else if (it.type === "score") setScore((s) => s + 100);
              else if (it.type === "slow") slowUntilRef.current = now + 5000;
              return false;
            }
            return false;
          });
        return next;
      });
    }, 50);
    return () => clearInterval(t);
  }, [state]);

  const getGameX = (e) => {
    const gameEl = gameAreaRef.current || containerRef.current;
    const rect = gameEl?.getBoundingClientRect();
    if (!rect) return paddleX;
    const touch = e.touches ? e.touches[0] : e;
    const clientX = touch.clientX ?? touch.pageX;
    const xInGame = clientX - rect.left;
    return Math.max(paddleW / 2, Math.min(W - paddleW / 2, xInGame));
  };

  const onMove = (e) => {
    if (state !== "playing") return;
    e.preventDefault?.();
    setPaddleX(getGameX(e));
  };

  const onDown = (e) => {
    if (state !== "playing") return;
    e.preventDefault?.();
    setPaddleX(getGameX(e));
  };

  const start = () => {
    setBall({ x: 160, y: 280, vx: 2, vy: -3 });
    setPaddleX(160);
    setPaddleW(PADDLE_W);
    setItems([]);
    setScore(0);
    wideUntilRef.current = 0;
    slowUntilRef.current = 0;
    setBricks(Array.from({ length: ROWS * COLS }, (_, i) => ({ id: i, row: Math.floor(i / COLS), col: i % COLS })));
    setState("playing");
  };

  useEffect(() => {
    if (state === "playing" && bricks.length === 0) setState("win");
  }, [state, bricks.length]);

  if (state === "ready") {
    return (
      <div
        onClick={start}
        style={{
          minHeight: "100vh",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          background: "#1e293b",
          color: "#e2e8f0",
          fontFamily: "system-ui, sans-serif",
          cursor: "pointer",
        }}
      >
        <div style={{ fontSize: 22 }}>ブロックくずし</div>
        <div style={{ fontSize: 14, marginTop: 8 }}>パドルでボールを跳ね返してブロックを壊そう</div>
        <div style={{ fontSize: 13, marginTop: 6 }}>ブロックを壊すとアイテムが落ちるよ</div>
        <div style={{ fontSize: 13, marginTop: 24 }}>タップでスタート（マウス／タッチでパドル操作）</div>
      </div>
    );
  }

  if (state === "over") {
    return (
      <div
        onClick={start}
        style={{
          minHeight: "100vh",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          background: "#1e293b",
          color: "#e2e8f0",
          fontFamily: "system-ui, sans-serif",
          cursor: "pointer",
        }}
      >
        <div style={{ fontSize: 22, color: "#f87171" }}>ゲームオーバー</div>
        <div style={{ fontSize: 16, marginTop: 8 }}>スコア: {score}</div>
        <div style={{ fontSize: 13, marginTop: 24 }}>タップでもう一度</div>
      </div>
    );
  }

  if (state === "win") {
    return (
      <div
        onClick={start}
        style={{
          minHeight: "100vh",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          background: "#1e293b",
          color: "#86efac",
          fontFamily: "system-ui, sans-serif",
          cursor: "pointer",
        }}
      >
        <div style={{ fontSize: 22 }}>クリア！</div>
        <div style={{ fontSize: 16, marginTop: 8 }}>スコア: {score}</div>
        <div style={{ fontSize: 13, marginTop: 24 }}>タップでもう一度</div>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      onPointerMove={onMove}
      onPointerDown={onDown}
      onTouchMove={onMove}
      onTouchStart={onDown}
      style={{
        padding: 20,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        background: "#1e293b",
        minHeight: "100vh",
        touchAction: "none",
      }}
    >
      <div style={{ width: W, marginBottom: 8, color: "#e2e8f0", fontSize: 14 }}>スコア: {score}</div>
      <div
        ref={gameAreaRef}
        style={{
          width: W,
          height: H,
          position: "relative",
          background: "#0f172a",
          borderRadius: 8,
          overflow: "hidden",
          touchAction: "none",
        }}
      >
        <div
          style={{
            position: "absolute",
            left: ball.x - BALL_R,
            top: ball.y - BALL_R,
            width: BALL_R * 2,
            height: BALL_R * 2,
            borderRadius: "50%",
            background: "#f8fafc",
          }}
        />
        {bricks.map((b) => (
          <div
            key={b.id}
            style={{
              position: "absolute",
              left: 2 + b.col * (BRICK_W + 4),
              top: 24 + b.row * (BRICK_H + 4),
              width: BRICK_W,
              height: BRICK_H,
              background: ["#ef4444", "#f59e0b", "#22c55e", "#3b82f6"][b.row],
              borderRadius: 4,
            }}
          />
        ))}
        {items.map((it) => (
          <div
            key={it.id}
            style={{
              position: "absolute",
              left: it.x - ITEM_SIZE / 2,
              top: it.y - ITEM_SIZE / 2,
              width: ITEM_SIZE,
              height: ITEM_SIZE,
              borderRadius: 4,
              background: it.color,
              fontSize: 8,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "#fff",
              fontWeight: 700,
            }}
          >
            {it.label}
          </div>
        ))}
        <div
          style={{
            position: "absolute",
            left: paddleX - paddleW / 2,
            top: H - 24,
            width: paddleW,
            height: 12,
            background: "#94a3b8",
            borderRadius: 6,
          }}
        />
      </div>
    </div>
  );
}
