import React, { useState, useRef, useEffect } from "react";
import { migrateToSecureNumber, setSecureNumber } from "../src/utils/storage.js";

const GRAVITY = 0.32;
const FLAP = -5.8;
const PIPE_W = 56;
const GAP = 128;
const PIPE_SPEED = 2.6;
const PIPE_SPAWN = 200;
const BIRD_X = 70;

export default function Flappy() {
  const [bird, setBird] = useState({ y: 200, vy: 0 });
  const [pipes, setPipes] = useState([]);
  const [state, setState] = useState("ready");
  const [score, setScore] = useState(0);
  const [scorePop, setScorePop] = useState(false);
  const [shake, setShake] = useState(0);
  const [best, setBest] = useState(0);
  useEffect(() => {
    migrateToSecureNumber("flappy_best", 0).then(setBest);
  }, []);
  const rafRef = useRef(0);
  const lastRef = useRef(0);
  const pipeIdRef = useRef(0);
  const birdRef = useRef(bird);
  const pipesRef = useRef(pipes);
  const scoreRef = useRef(score);
  const scrollRef = useRef(0);
  birdRef.current = bird;
  pipesRef.current = pipes;
  scoreRef.current = score;

  useEffect(() => {
    if (state !== "playing") return;
    const loop = (t) => {
      const dt = Math.min(0.05, (t - lastRef.current) / 1000);
      lastRef.current = t;
      scrollRef.current += PIPE_SPEED * dt * 60;
      const b = birdRef.current;
      const ps = pipesRef.current;
      const ny = b.y + b.vy * dt * 60;
      const nvy = b.vy + GRAVITY * dt * 60;
      const newBird = { y: ny, vy: nvy };
      if (ny < 14 || ny > 386) {
        setShake(1);
        setState("over");
        setBest((prev) => {
          const v = Math.max(prev, scoreRef.current);
          if (v > prev) void setSecureNumber("flappy_best", v);
          return v;
        });
        return;
      }
      for (const p of ps) {
        if (p.x + PIPE_W < BIRD_X - 22 || p.x > BIRD_X + 22) continue;
        const top = p.gapY - p.gap / 2;
        const bot = p.gapY + p.gap / 2;
        if (ny - 14 < top || ny + 14 > bot) {
          setShake(1);
          setState("over");
          setBest((prev) => {
            const v = Math.max(prev, scoreRef.current);
            if (v > prev) void setSecureNumber("flappy_best", v);
            return v;
          });
          return;
        }
      }
      let newPipes = ps
        .map((p) => ({ ...p, x: p.x - PIPE_SPEED }))
        .filter((p) => p.x > -PIPE_W);
      const last = newPipes[newPipes.length - 1];
      if (!last || last.x < PIPE_SPAWN) {
        newPipes.push({
          id: ++pipeIdRef.current,
          x: 320,
          gapY: 90 + Math.random() * 140,
          gap: GAP,
          passed: false,
        });
      }
      let newScore = scoreRef.current;
      newPipes = newPipes.map((p) => {
        if (!p.passed && p.x + PIPE_W < BIRD_X) {
          newScore++;
          setScorePop(true);
          setTimeout(() => setScorePop(false), 200);
          return { ...p, passed: true };
        }
        return p;
      });
      birdRef.current = newBird;
      pipesRef.current = newPipes;
      scoreRef.current = newScore;
      setBird(newBird);
      setPipes(newPipes);
      setScore(newScore);
      rafRef.current = requestAnimationFrame(loop);
    };
    lastRef.current = performance.now();
    rafRef.current = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafRef.current);
  }, [state]);

  const flap = () => {
    if (state === "ready") {
      setState("playing");
      setBird({ y: 200, vy: FLAP });
      birdRef.current = { y: 200, vy: FLAP };
      setPipes([]);
      pipesRef.current = [];
      setScore(0);
      scoreRef.current = 0;
      scrollRef.current = 0;
      lastRef.current = performance.now();
      return;
    }
    if (state === "over") return;
    setBird((b) => ({ ...b, vy: FLAP }));
  };

  const birdRotate = state === "playing" ? Math.max(-28, Math.min(90, bird.vy * 8)) : 0;

  if (state === "ready") {
    return (
      <div
        onClick={flap}
        style={{
          height: "100vh",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          background: "linear-gradient(180deg, #67d4fe 0%, #0ea5e9 50%, #0284c7 100%)",
          fontFamily: "system-ui, sans-serif",
          cursor: "pointer",
          overflow: "hidden",
        }}
      >
        <style>{`
          @keyframes flappy-float {
            0%, 100% { transform: translateY(0); }
            50% { transform: translateY(-8px); }
          }
          @keyframes flappy-pulse {
            0%, 100% { opacity: 1; transform: scale(1); }
            50% { opacity: 0.85; transform: scale(1.05); }
          }
        `}</style>
        <div
          style={{
            width: 36,
            height: 36,
            borderRadius: "50%",
            background: "linear-gradient(145deg, #fde047 0%, #f59e0b 100%)",
            border: "3px solid #b45309",
            boxShadow: "0 4px 12px rgba(0,0,0,0.2)",
            animation: "flappy-float 1.2s ease-in-out infinite",
            marginBottom: 24,
          }}
        />
        <div style={{ fontSize: 24, fontWeight: 800, color: "#1e293b", textShadow: "0 1px 2px rgba(255,255,255,0.5)" }}>
          フラッピー
        </div>
        <div style={{ fontSize: 15, marginTop: 8, color: "#334155" }}>タップで上昇。穴を抜けよう</div>
        {best > 0 && (
          <div style={{ fontSize: 15, marginTop: 20, color: "#1e293b", fontWeight: 600 }}>ベスト: {best}</div>
        )}
        <div style={{ marginTop: 28, fontSize: 14, color: "#475569", animation: "flappy-pulse 1.5s ease-in-out infinite" }}>
          タップしてスタート
        </div>
      </div>
    );
  }

  if (state === "over") {
    return (
      <div
        onClick={() => {
          setState("ready");
          setBird({ y: 200, vy: 0 });
          setPipes([]);
          setShake(0);
        }}
        style={{
          height: "100vh",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          background: "linear-gradient(180deg, #67d4fe 0%, #0ea5e9 50%, #0284c7 100%)",
          fontFamily: "system-ui, sans-serif",
          cursor: "pointer",
          transform: shake ? "translateX(4px)" : "none",
          transition: "transform 0.05s",
        }}
      >
        <div style={{ fontSize: 26, fontWeight: 800, color: "#1e293b" }}>ゲームオーバー</div>
        <div style={{ fontSize: 48, fontWeight: 800, marginTop: 12, color: "#1e293b" }}>{score}</div>
        <div style={{ fontSize: 15, marginTop: 6, color: "#475569" }}>
          ベスト: {best}
          {score >= best && score > 0 && <span style={{ marginLeft: 8, color: "#16a34a" }}>NEW!</span>}
        </div>
        <div style={{ fontSize: 14, marginTop: 28, color: "#64748b" }}>タップしてもう一度</div>
      </div>
    );
  }

  const scroll = scrollRef.current % 320;

  return (
    <div
      onClick={flap}
      style={{
        height: "100vh",
        position: "relative",
        overflow: "hidden",
        background: "linear-gradient(180deg, #67d4fe 0%, #0ea5e9 45%, #0284c7 70%, #0c4a6e 100%)",
        cursor: "pointer",
      }}
    >
      <style>{`
        @keyframes flappy-score-pop {
          0% { transform: scale(1.4); opacity: 1; }
          100% { transform: scale(1); opacity: 0.9; }
        }
      `}</style>
      {/* 雲 */}
      <div
        style={{
          position: "absolute",
          left: -scroll * 0.3,
          top: 40,
          width: 120,
          height: 36,
          borderRadius: 999,
          background: "rgba(255,255,255,0.5)",
        }}
      />
      <div
        style={{
          position: "absolute",
          left: 200 - (scroll * 0.5) % 240,
          top: 100,
          width: 80,
          height: 28,
          borderRadius: 999,
          background: "rgba(255,255,255,0.4)",
        }}
      />
      <div
        style={{
          position: "absolute",
          left: 280 - (scroll * 0.4) % 280,
          top: 260,
          width: 100,
          height: 32,
          borderRadius: 999,
          background: "rgba(255,255,255,0.35)",
        }}
      />

      {/* スコア */}
      <div
        style={{
          position: "absolute",
          top: 20,
          left: "50%",
          transform: "translateX(-50%)",
          fontSize: 36,
          fontWeight: 800,
          color: "#1e293b",
          textShadow: "0 2px 0 rgba(255,255,255,0.6)",
          zIndex: 10,
          animation: scorePop ? "flappy-score-pop 0.2s ease-out" : "none",
        }}
      >
        {score}
      </div>

      {/* 鳥 */}
      <div
        style={{
          position: "absolute",
          left: BIRD_X - 18,
          top: bird.y - 18,
          width: 36,
          height: 36,
          borderRadius: "50%",
          background: "linear-gradient(145deg, #fde047 0%, #f59e0b 100%)",
          border: "3px solid #b45309",
          boxShadow: "0 4px 12px rgba(0,0,0,0.25)",
          transform: `rotate(${birdRotate}deg)`,
          transition: "transform 0.08s ease-out",
        }}
      />

      {/* パイプ */}
      {pipes.map((p) => (
        <React.Fragment key={p.id}>
          <div
            style={{
              position: "absolute",
              left: p.x,
              top: 0,
              width: PIPE_W,
              height: p.gapY - p.gap / 2,
              background: "linear-gradient(90deg, #15803d 0%, #16a34a 50%, #22c55e 100%)",
              border: "3px solid #14532d",
              borderBottom: "none",
              boxShadow: "inset 0 2px 0 rgba(255,255,255,0.2)",
            }}
          />
          <div
            style={{
              position: "absolute",
              left: p.x - 4,
              top: p.gapY - p.gap / 2 - 24,
              width: PIPE_W + 8,
              height: 24,
              background: "linear-gradient(180deg, #166534 0%, #15803d 100%)",
              border: "3px solid #14532d",
              borderRadius: "4px 4px 0 0",
              boxShadow: "0 2px 4px rgba(0,0,0,0.3)",
            }}
          />
          <div
            style={{
              position: "absolute",
              left: p.x,
              top: p.gapY + p.gap / 2,
              width: PIPE_W,
              bottom: 0,
              height: 400 - (p.gapY + p.gap / 2),
              background: "linear-gradient(90deg, #15803d 0%, #16a34a 50%, #22c55e 100%)",
              border: "3px solid #14532d",
              borderTop: "none",
              boxShadow: "inset 0 -2px 0 rgba(0,0,0,0.15)",
            }}
          />
          <div
            style={{
              position: "absolute",
              left: p.x - 4,
              top: p.gapY + p.gap / 2,
              width: PIPE_W + 8,
              height: 24,
              background: "linear-gradient(0deg, #166534 0%, #15803d 100%)",
              border: "3px solid #14532d",
              borderRadius: "0 0 4px 4px",
              boxShadow: "0 -2px 4px rgba(0,0,0,0.3)",
            }}
          />
        </React.Fragment>
      ))}

      {/* 地面（ループスクロール） */}
      <div
        style={{
          position: "absolute",
          bottom: 0,
          left: -scroll,
          width: 320,
          height: 36,
          background: "linear-gradient(180deg, #84cc16 0%, #65a30d 50%, #4d7c0f 100%)",
          borderTop: "4px solid #365314",
          boxShadow: "0 -4px 0 rgba(0,0,0,0.2)",
        }}
      />
      <div
        style={{
          position: "absolute",
          bottom: 0,
          left: 320 - scroll,
          width: 320,
          height: 36,
          background: "linear-gradient(180deg, #84cc16 0%, #65a30d 50%, #4d7c0f 100%)",
          borderTop: "4px solid #365314",
          boxShadow: "0 -4px 0 rgba(0,0,0,0.2)",
        }}
      />
    </div>
  );
}
