import React, { useState, useRef, useEffect } from "react";

const BASKET_W = 70;
const ITEM_R = 18;
const FALL_SPEED = 3.2;
const SPAWN_INTERVAL = 650;
const GAME_MS = 20000;
const W = 300;
const H = 400;
const LIVES = 3;
const BASKET_TOP = H - 34;
const BASKET_BOTTOM = H - 10;

export default function Catch() {
  const [basketX, setBasketX] = useState(W / 2);
  const [items, setItems] = useState([]);
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(LIVES);
  const [state, setState] = useState("ready");
  const [timeLeft, setTimeLeft] = useState(GAME_MS / 1000);
  const idRef = useRef(0);
  const endAtRef = useRef(0);
  const containerRef = useRef(null);
  const gameAreaRef = useRef(null);
  const playingRef = useRef(false);
  const basketRef = useRef(W / 2);
  const rafRef = useRef(0);
  playingRef.current = state === "playing";
  basketRef.current = basketX;

  useEffect(() => {
    if (state !== "playing") return;
    endAtRef.current = Date.now() + GAME_MS;
    const spawn = () => {
      if (!playingRef.current || Date.now() >= endAtRef.current) return;
      setItems((prev) => [
        ...prev,
        {
          id: ++idRef.current,
          x: ITEM_R + Math.random() * (W - ITEM_R * 2),
          y: -ITEM_R,
          good: Math.random() < 0.8,
        },
      ]);
      setTimeout(spawn, SPAWN_INTERVAL + Math.random() * 250);
    };
    spawn();
  }, [state]);

  useEffect(() => {
    if (state !== "playing") return;
    const raf = () => {
      const bx = basketRef.current;
      setItems((prev) => {
        const next = prev
          .map((it) => ({ ...it, y: it.y + FALL_SPEED }))
          .filter((it) => {
            const itemBottom = it.y + ITEM_R;
            const itemTop = it.y - ITEM_R;
            if (itemTop > H) return false;
            if (itemBottom >= BASKET_TOP && itemTop <= BASKET_BOTTOM) {
              const inX = it.x >= bx - BASKET_W / 2 && it.x <= bx + BASKET_W / 2;
              if (inX) {
                if (it.good) setScore((s) => s + 1);
                else setLives((l) => (l <= 1 ? 0 : l - 1));
                return false;
              }
            }
            if (itemBottom > BASKET_BOTTOM + 5) {
              if (it.good) setLives((l) => (l <= 1 ? 0 : l - 1));
              return false;
            }
            return true;
          });
        return next;
      });
      rafRef.current = requestAnimationFrame(raf);
    };
    rafRef.current = requestAnimationFrame(raf);
    return () => cancelAnimationFrame(rafRef.current);
  }, [state]);

  useEffect(() => {
    if (state !== "playing") return;
    const t = setInterval(() => {
      const left = Math.max(0, (endAtRef.current - Date.now()) / 1000);
      setTimeLeft(left);
      if (left <= 0) setState("result");
    }, 100);
    return () => clearInterval(t);
  }, [state]);

  const getGameX = (e) => {
    const el = gameAreaRef.current || containerRef.current;
    const rect = el?.getBoundingClientRect();
    if (!rect) return basketX;
    const touch = e.touches ? e.touches[0] : e;
    const clientX = touch.clientX ?? touch.pageX;
    const xInGame = clientX - rect.left;
    return Math.max(BASKET_W / 2, Math.min(W - BASKET_W / 2, xInGame));
  };

  const onMove = (e) => {
    if (state !== "playing") return;
    e.preventDefault?.();
    setBasketX(getGameX(e));
  };

  const onDown = (e) => {
    if (state !== "playing") return;
    e.preventDefault?.();
    setBasketX(getGameX(e));
  };

  const start = () => {
    setScore(0);
    setLives(LIVES);
    setItems([]);
    setTimeLeft(GAME_MS / 1000);
    setBasketX(W / 2);
    setState("playing");
  };

  useEffect(() => {
    if (state === "playing" && lives === 0) setState("over");
  }, [state, lives]);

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
          background: "linear-gradient(180deg, #1e3a5f 0%, #0d1b2a 100%)",
          color: "#e0e0e0",
          fontFamily: "system-ui, sans-serif",
          cursor: "pointer",
        }}
      >
        <div style={{ fontSize: 22 }}>キャッチ</div>
        <div style={{ fontSize: 14, marginTop: 8 }}>果物をキャッチしてスコア。爆弾は避けて</div>
        <div style={{ fontSize: 13, marginTop: 6 }}>ライフ {LIVES}。果物を取りこぼすか爆弾で減る</div>
        <div style={{ fontSize: 13, marginTop: 24 }}>タップでスタート（マウス／タッチでかご移動）</div>
      </div>
    );
  }

  if (state === "over" || state === "result") {
    return (
      <div
        onClick={start}
        style={{
          minHeight: "100vh",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          background: "linear-gradient(180deg, #1e3a5f 0%, #0d1b2a 100%)",
          color: "#e0e0e0",
          fontFamily: "system-ui, sans-serif",
          cursor: "pointer",
        }}
      >
        <div style={{ fontSize: 22, color: state === "over" ? "#f87171" : "#86efac" }}>
          {state === "over" ? "ゲームオーバー" : "タイムアップ！"}
        </div>
        <div style={{ fontSize: 18, marginTop: 8 }}>スコア: {score}</div>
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
        minHeight: "100vh",
        padding: 20,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        background: "linear-gradient(180deg, #1e3a5f 0%, #0d1b2a 100%)",
        fontFamily: "system-ui, sans-serif",
        touchAction: "none",
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", width: W, marginBottom: 8, color: "#e0e0e0", fontSize: 14 }}>
        <span>スコア: {score}</span>
        <span>❤️×{lives}</span>
        <span>残り {timeLeft.toFixed(1)}秒</span>
      </div>
      <div
        ref={gameAreaRef}
        style={{
          width: W,
          height: H,
          position: "relative",
          background: "rgba(0,0,0,0.25)",
          borderRadius: 12,
          overflow: "hidden",
          touchAction: "none",
        }}
      >
        {items.map((it) => (
          <div
            key={it.id}
            style={{
              position: "absolute",
              left: it.x - ITEM_R,
              top: it.y - ITEM_R,
              width: ITEM_R * 2,
              height: ITEM_R * 2,
              borderRadius: "50%",
              background: it.good ? "#22c55e" : "#ef4444",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 20,
              boxShadow: "0 2px 8px rgba(0,0,0,0.3)",
            }}
          >
            {it.good ? "🍎" : "💣"}
          </div>
        ))}
        <div
          style={{
            position: "absolute",
            left: basketX - BASKET_W / 2,
            bottom: 10,
            width: BASKET_W,
            height: 24,
            background: "#94a3b8",
            borderRadius: 8,
            border: "2px solid #64748b",
            boxShadow: "0 2px 6px rgba(0,0,0,0.3)",
          }}
        />
      </div>
    </div>
  );
}
