import React, { useState, useRef, useEffect, useCallback } from "react";

const W = 12;
const H = 10;
const TICK_MS = 150;

export default function Snake() {
  const [snake, setSnake] = useState([{ x: Math.floor(W / 2), y: Math.floor(H / 2) }]);
  const [dir, setDir] = useState("R");
  const [apple, setApple] = useState(() => randApple([{ x: Math.floor(W / 2), y: Math.floor(H / 2) }]));
  const [state, setState] = useState("ready");
  const [score, setScore] = useState(0);
  const dirRef = useRef("R");
  const appleRef = useRef(apple);
  appleRef.current = apple;

  function randApple(blocked) {
    const list = [];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (!blocked.some((b) => b.x === x && b.y === y)) list.push({ x, y });
    }
    return list.length ? list[Math.floor(Math.random() * list.length)] : { x: 0, y: 0 };
  }

  const tick = useCallback(() => {
    setSnake((s) => {
      const d = dirRef.current;
      const head = s[0];
      let nx = head.x + (d === "L" ? -1 : d === "R" ? 1 : 0);
      let ny = head.y + (d === "U" ? -1 : d === "D" ? 1 : 0);
      if (nx < 0 || nx >= W || ny < 0 || ny >= H) {
        setState("over");
        return s;
      }
      if (s.some((p) => p.x === nx && p.y === ny)) {
        setState("over");
        return s;
      }
      const next = [{ x: nx, y: ny }, ...s];
      const ap = appleRef.current;
      if (ap.x === nx && ap.y === ny) {
        setScore((sc) => sc + 1);
        setApple(randApple(next));
        return next;
      }
      return next.slice(0, -1);
    });
  }, []);

  useEffect(() => {
    if (state !== "playing") return;
    const id = setInterval(tick, TICK_MS);
    return () => clearInterval(id);
  }, [state, tick]);

  useEffect(() => {
    const onKey = (e) => {
      if (state === "ready" && (e.key === " " || e.key === "Enter" || e.key.startsWith("Arrow"))) {
        e.preventDefault();
        setState("playing");
        dirRef.current = "R";
        return;
      }
      if (state !== "playing" && state !== "ready") return;
      e.preventDefault();
      const map = { ArrowLeft: "L", ArrowRight: "R", ArrowUp: "U", ArrowDown: "D" };
      const d = map[e.key];
      if (!d) return;
      const opp = { L: "R", R: "L", U: "D", D: "U" };
      if (d !== opp[dirRef.current]) dirRef.current = d;
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [state]);

  const turnLeft = () => {
    if (state === "ready") {
      setState("playing");
      dirRef.current = "R";
      return;
    }
    if (state === "over") return;
    const next = { R: "U", U: "L", L: "D", D: "R" };
    dirRef.current = next[dirRef.current];
  };

  const turnRight = () => {
    if (state === "ready") {
      setState("playing");
      dirRef.current = "R";
      return;
    }
    if (state === "over") return;
    const next = { R: "D", D: "L", L: "U", U: "R" };
    dirRef.current = next[dirRef.current];
  };

  const start = () => {
    setSnake([{ x: Math.floor(W / 2), y: Math.floor(H / 2) }]);
    setDir("R");
    dirRef.current = "R";
    setApple(randApple([{ x: Math.floor(W / 2), y: Math.floor(H / 2) }]));
    setState("playing");
    setScore(0);
  };

  if (state === "ready") {
    return (
      <div
        onClick={() => { setState("playing"); dirRef.current = "R"; }}
        style={{
          minHeight: "100vh",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          background: "#0f172a",
          color: "#e2e8f0",
          fontFamily: "system-ui, sans-serif",
          cursor: "pointer",
        }}
      >
        <div style={{ fontSize: 22 }}>スネーク</div>
        <div style={{ fontSize: 14, marginTop: 8 }}>りんごを食べて成長。壁・自分に当たったら終了</div>
        <div style={{ fontSize: 13, marginTop: 24 }}>タップでスタート → 左下・右下ボタンで曲がる</div>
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
          background: "#0f172a",
          color: "#e2e8f0",
          fontFamily: "system-ui, sans-serif",
          cursor: "pointer",
        }}
      >
        <div style={{ fontSize: 22, color: "#f87171" }}>ゲームオーバー</div>
        <div style={{ fontSize: 18, marginTop: 8 }}>スコア: {score}</div>
        <div style={{ fontSize: 13, marginTop: 24 }}>タップでもう一度</div>
      </div>
    );
  }

  const cellSize = Math.min(28, Math.floor((typeof window !== "undefined" ? window.innerWidth : 360) / W) - 2);

  return (
    <div
      style={{
        minHeight: "100vh",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        padding: 12,
        background: "#0f172a",
        color: "#e2e8f0",
        fontFamily: "system-ui, sans-serif",
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", width: W * (cellSize + 2), marginBottom: 8 }}>
        <span>スコア: {score}</span>
      </div>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: `repeat(${W}, ${cellSize}px)`,
          gridTemplateRows: `repeat(${H}, ${cellSize}px)`,
          gap: 1,
          background: "#1e293b",
          padding: 4,
          borderRadius: 8,
        }}
      >
        {Array.from({ length: H * W }, (_, i) => {
          const x = i % W;
          const y = Math.floor(i / W);
          const isSnake = snake.some((p) => p.x === x && p.y === y);
          const isHead = snake[0].x === x && snake[0].y === y;
          const isApple = apple.x === x && apple.y === y;
          return (
            <div
              key={i}
              style={{
                width: cellSize,
                height: cellSize,
                borderRadius: 2,
                background: isApple ? "#22c55e" : isHead ? "#38bdf8" : isSnake ? "#0ea5e9" : "#334155",
              }}
            />
          );
        })}
      </div>
      <div
        style={{
          marginTop: 16,
          display: "flex",
          gap: 24,
          alignItems: "center",
        }}
      >
        <button
          onClick={turnLeft}
          style={{
            padding: "20px 28px",
            fontSize: 24,
            borderRadius: 12,
            border: "2px solid rgba(255,255,255,0.3)",
            background: "rgba(255,255,255,0.1)",
            color: "#fff",
            cursor: "pointer",
          }}
        >
          ↶ 左
        </button>
        <button
          onClick={turnRight}
          style={{
            padding: "20px 28px",
            fontSize: 24,
            borderRadius: 12,
            border: "2px solid rgba(255,255,255,0.3)",
            background: "rgba(255,255,255,0.1)",
            color: "#fff",
            cursor: "pointer",
          }}
        >
          右 ↷
        </button>
      </div>
    </div>
  );
}
