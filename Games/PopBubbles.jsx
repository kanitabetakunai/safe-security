import React, { useState, useRef, useCallback, useEffect } from "react";
import { migrateToSecureNumber, setSecureNumber, removeSecureStorage } from "../src/utils/storage.js";

const BUBBLE_COUNT = 12;
const PB_TIME_KEY = "popbubbles_best_time_ms";
const GRID_COLS = 4;
const BUBBLE_SIZE = 64;
const GAP = 12;

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function usePopSound() {
  const ctxRef = useRef(null);
  const play = useCallback(() => {
    try {
      if (!ctxRef.current) ctxRef.current = new (window.AudioContext || window.webkitAudioContext)();
      const ctx = ctxRef.current;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.frequency.setValueAtTime(280, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(80, ctx.currentTime + 0.08);
      osc.type = "sine";
      gain.gain.setValueAtTime(0.25, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.08);
      osc.start(ctx.currentTime);
      osc.stop(ctx.currentTime + 0.1);
    } catch (_) {}
  }, []);
  return play;
}

export default function PopBubbles() {
  const [state, setState] = useState("ready");
  const [bubbles, setBubbles] = useState([]);
  const [popped, setPopped] = useState(new Set());
  const [score, setScore] = useState(0);
  const [resultTimeMs, setResultTimeMs] = useState(null);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [popEffects, setPopEffects] = useState([]);
  const [wrongMessage, setWrongMessage] = useState(null);
  const [pbTimeMs, setPbTimeMs] = useState(null);
  useEffect(() => {
    migrateToSecureNumber(PB_TIME_KEY, 0).then((v) => {
      if (v <= 0) {
        removeSecureStorage(PB_TIME_KEY);
        setPbTimeMs(null);
      } else {
        setPbTimeMs(v);
      }
    });
  }, []);
  const startTimeRef = useRef(null);
  const timerRef = useRef(null);
  const playPopSound = usePopSound();

  const makeBubbles = useCallback(() => {
    const nums = shuffle(Array.from({ length: BUBBLE_COUNT }, (_, i) => i + 1));
    const totalW = GRID_COLS * BUBBLE_SIZE + (GRID_COLS - 1) * GAP;
    const totalH = Math.ceil(BUBBLE_COUNT / GRID_COLS) * BUBBLE_SIZE + (Math.ceil(BUBBLE_COUNT / GRID_COLS) - 1) * GAP;
    return nums.map((num, i) => {
      const col = i % GRID_COLS;
      const row = Math.floor(i / GRID_COLS);
      return {
        id: i,
        num,
        x: col * (BUBBLE_SIZE + GAP),
        y: row * (BUBBLE_SIZE + GAP),
        r: BUBBLE_SIZE / 2,
        totalW,
        totalH,
      };
    });
  }, []);

  const start = () => {
    setState("playing");
    setBubbles(makeBubbles());
    setPopped(new Set());
    setScore(0);
    setResultTimeMs(null);
    setElapsedMs(0);
    setPopEffects([]);
    setWrongMessage(null);
    startTimeRef.current = null;
  };

  const addPopEffect = useCallback((cx, cy) => {
    const id = Date.now() + Math.random();
    setPopEffects((prev) => [...prev, { id, cx, cy }]);
    setTimeout(() => setPopEffects((prev) => prev.filter((e) => e.id !== id)), 400);
  }, []);

  const nextRequired = score + 1;

  const pop = (b) => {
    if (state !== "playing" || popped.has(b.id) || wrongMessage) return;
    if (b.num !== nextRequired) {
      setWrongMessage(nextRequired);
      return;
    }

    if (startTimeRef.current == null) startTimeRef.current = Date.now();
    playPopSound();
    addPopEffect(b.x + b.r, b.y + b.r);

    setPopped((s) => new Set([...s, b.id]));
    setScore((n) => n + 1);

    if (score + 1 >= BUBBLE_COUNT) {
      const timeMs = Date.now() - startTimeRef.current;
      setResultTimeMs(timeMs);
      setState("result");
      setPbTimeMs((prev) => {
        const best = prev === null ? timeMs : Math.min(prev, timeMs);
        if (best > 0 && (prev === null || best < prev)) {
          void setSecureNumber(PB_TIME_KEY, best);
        }
        return best;
      });
    }
  };

  useEffect(() => {
    if (wrongMessage == null) return;
    const t = setTimeout(() => {
      setState("over");
    }, 2200);
    return () => clearTimeout(t);
  }, [wrongMessage]);

  useEffect(() => {
    if (state !== "playing" || startTimeRef.current == null) return;
    timerRef.current = setInterval(() => setElapsedMs(Date.now() - startTimeRef.current), 50);
    return () => clearInterval(timerRef.current);
  }, [state, score]);

  const displayTime = (ms) => (ms == null ? "—" : (ms / 1000).toFixed(2) + "秒");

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
          background: "linear-gradient(180deg, #0f172a 0%, #020617 100%)",
          color: "#e2e8f0",
          fontFamily: "system-ui, sans-serif",
          cursor: "pointer",
        }}
      >
        <div style={{ fontSize: 22 }}>数字の小さい順にタップ</div>
        <div style={{ fontSize: 15, opacity: 0.85, marginTop: 10 }}>1 → 2 → 3 … の順で泡を割ろう</div>
        {pbTimeMs != null && (
          <div style={{ fontSize: 14, opacity: 0.8, marginTop: 20 }}>ベスト: {displayTime(pbTimeMs)}</div>
        )}
        <div style={{ fontSize: 13, opacity: 0.6, marginTop: 16 }}>タップしてスタート</div>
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
          background: "linear-gradient(180deg, #0f172a 0%, #020617 100%)",
          color: "#e2e8f0",
          fontFamily: "system-ui, sans-serif",
          cursor: "pointer",
        }}
      >
        <div style={{ fontSize: 22, color: "#f87171" }}>ゲームオーバー</div>
        {wrongMessage != null && (
          <div style={{ fontSize: 18, marginTop: 12 }}>一番小さい数字は <strong>{wrongMessage}</strong> でした</div>
        )}
        <div style={{ fontSize: 13, opacity: 0.8, marginTop: 24 }}>タップしてもう一度</div>
      </div>
    );
  }

  if (state === "result") {
    return (
      <div
        onClick={start}
        style={{
          minHeight: "100vh",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          background: "linear-gradient(180deg, #0f172a 0%, #020617 100%)",
          color: "#e2e8f0",
          fontFamily: "system-ui, sans-serif",
          cursor: "pointer",
        }}
      >
        <style>{`
          @keyframes result-pop {
            0% { transform: scale(0); opacity: 0; }
            70% { transform: scale(1.15); opacity: 1; }
            100% { transform: scale(1); opacity: 1; }
          }
        `}</style>
        <div style={{ fontSize: 20 }}>クリア！</div>
        <div style={{ fontSize: 48, fontWeight: 800, animation: "result-pop 0.4s ease-out" }}>
          {displayTime(resultTimeMs)}
        </div>
        {pbTimeMs != null && (
          <div style={{ fontSize: 14, opacity: 0.9, marginTop: 8 }}>
            ベスト: {displayTime(pbTimeMs)}
            {resultTimeMs != null && resultTimeMs <= pbTimeMs && (
              <span style={{ color: "#7dd3fc", marginLeft: 8 }}>ベスト更新！</span>
            )}
          </div>
        )}
        <div style={{ fontSize: 13, opacity: 0.8, marginTop: 24 }}>タップでもう一度</div>
      </div>
    );
  }

  const totalW = bubbles[0]?.totalW ?? 0;
  const totalH = bubbles[0]?.totalH ?? 0;

  return (
    <div
      style={{
        minHeight: "100vh",
        position: "relative",
        background: "linear-gradient(180deg, #0f172a 0%, #020617 100%)",
        overflow: "hidden",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <style>{`
        @keyframes bubble-pop {
          0% { transform: scale(1); opacity: 1; }
          40% { transform: scale(1.4); opacity: 0.9; }
          100% { transform: scale(2); opacity: 0; }
        }
        @keyframes pop-ring {
          0% { transform: translate(-50%,-50%) scale(0.3); opacity: 1; }
          100% { transform: translate(-50%,-50%) scale(2.2); opacity: 0; }
        }
      `}</style>

      <div
        style={{
          position: "absolute",
          top: 16,
          left: 16,
          right: 16,
          display: "flex",
          justifyContent: "space-between",
          color: "#e2e8f0",
          fontSize: 16,
          fontFamily: "system-ui, sans-serif",
          zIndex: 10,
        }}
      >
        <span>次: 小さい順に {nextRequired} / {BUBBLE_COUNT}</span>
        {startTimeRef.current != null && <span>{displayTime(elapsedMs)}</span>}
      </div>

      {wrongMessage != null && (
        <div
          style={{
            position: "absolute",
            top: "50%",
            left: "50%",
            transform: "translate(-50%, -50%)",
            zIndex: 20,
            background: "rgba(15,23,42,0.95)",
            padding: "20px 32px",
            borderRadius: 16,
            border: "2px solid #f87171",
            color: "#f87171",
            fontSize: 20,
            fontWeight: 700,
            textAlign: "center",
            animation: "result-pop 0.3s ease-out",
            pointerEvents: "none",
          }}
        >
          一番小さい数字は <strong style={{ fontSize: 28 }}>{wrongMessage}</strong> でした
        </div>
      )}

      <div
        style={{
          position: "relative",
          width: totalW,
          height: totalH,
        }}
      >
        {popEffects.map((e) => (
          <div
            key={e.id}
            style={{
              position: "absolute",
              left: e.cx - 24,
              top: e.cy - 24,
              width: 48,
              height: 48,
              pointerEvents: "none",
            }}
          >
            <div
              style={{
                position: "absolute",
                left: "50%",
                top: "50%",
                width: 48,
                height: 48,
                marginLeft: -24,
                marginTop: -24,
                borderRadius: "50%",
                border: "4px solid rgba(255,255,255,0.9)",
                boxShadow: "0 0 24px rgba(147,197,253,0.8)",
                animation: "pop-ring 0.4s ease-out forwards",
              }}
            />
          </div>
        ))}
        {bubbles.map((b) => {
          const isPopped = popped.has(b.id);
          const isNext = b.num === nextRequired;
          return (
            <button
              key={b.id}
              type="button"
              onClick={() => pop(b)}
              disabled={isPopped || !isNext || wrongMessage != null}
              style={{
                position: "absolute",
                left: b.x,
                top: b.y,
                width: BUBBLE_SIZE,
                height: BUBBLE_SIZE,
                borderRadius: "50%",
                border: "none",
                background: isPopped
                  ? "transparent"
                  : "radial-gradient(120% 120% at 30% 30%, rgba(255,255,255,0.5), rgba(147,197,253,0.4))",
                boxShadow: isPopped ? "none" : "inset 0 -4px 12px rgba(0,0,0,0.12), 0 0 24px rgba(147,197,253,0.3)",
                cursor: isNext && !wrongMessage ? "pointer" : "default",
                pointerEvents: isPopped || wrongMessage ? "none" : isNext ? "auto" : "none",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: 22,
                fontWeight: 800,
                color: "rgba(15,23,42,0.8)",
                animation: isPopped ? "bubble-pop 0.3s ease-out forwards" : "none",
                opacity: isPopped ? 0 : 1,
              }}
            >
              {!isPopped && b.num}
            </button>
          );
        })}
      </div>
    </div>
  );
}

