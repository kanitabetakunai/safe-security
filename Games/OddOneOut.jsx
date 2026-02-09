import React, { useState, useMemo, useRef, useEffect, useCallback } from "react";
import { migrateToSecureNumber, setSecureNumber } from "../src/utils/storage.js";

const BASE_REQUIRED = 10;
const PB_TIME_KEY = "oddoneout_best_time_ms";

function useOddOneOutSounds() {
  const ctxRef = useRef(null);
  const playCorrect = useCallback(() => {
    try {
      if (!ctxRef.current) ctxRef.current = new (window.AudioContext || window.webkitAudioContext)();
      const ctx = ctxRef.current;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.type = "sine";
      osc.frequency.setValueAtTime(523, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(784, ctx.currentTime + 0.1);
      gain.gain.setValueAtTime(0.2, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.12);
      osc.start(ctx.currentTime);
      osc.stop(ctx.currentTime + 0.14);
    } catch (_) {}
  }, []);
  const playWrong = useCallback(() => {
    try {
      if (!ctxRef.current) ctxRef.current = new (window.AudioContext || window.webkitAudioContext)();
      const ctx = ctxRef.current;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.type = "triangle";
      osc.frequency.setValueAtTime(120, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(60, ctx.currentTime + 0.12);
      gain.gain.setValueAtTime(0.15, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.14);
      osc.start(ctx.currentTime);
      osc.stop(ctx.currentTime + 0.16);
    } catch (_) {}
  }, []);
  return { playCorrect, playWrong };
}

// difficulty: 'easy' 分かりやすい | 'normal' 普通 | 'hard' わかりにくい
function randomColorPair(difficulty) {
  const h = Math.floor(Math.random() * 360);
  const s = 50 + Math.floor(Math.random() * 35);
  const l = 45 + Math.floor(Math.random() * 25);
  const main = `hsl(${h}, ${s}%, ${l}%)`;

  let odd;
  if (difficulty === "easy") {
    const h2 = (h + 80 + Math.floor(Math.random() * 100)) % 360;
    odd = `hsl(${h2}, ${s}%, ${l}%)`;
  } else if (difficulty === "hard") {
    const sShift = (Math.random() - 0.5) * 12;
    const lShift = (Math.random() - 0.5) * 10;
    odd = `hsl(${h}, ${Math.max(35, Math.min(95, s + sShift))}%, ${Math.max(40, Math.min(75, l + lShift))}%)`;
  } else {
    const sShift = (Math.random() - 0.5) * 24;
    const lShift = (Math.random() - 0.5) * 20;
    odd = `hsl(${h}, ${Math.max(30, Math.min(95, s + sShift))}%, ${Math.max(35, Math.min(80, l + lShift))}%)`;
  }
  return { main, odd };
}

export default function OddOneOut() {
  const [score, setScore] = useState(0);
  const [mistakes, setMistakes] = useState(0);
  const [roundKey, setRoundKey] = useState(0);
  const [state, setState] = useState("play");
  const [feedback, setFeedback] = useState(null);
  const [startTimeMs, setStartTimeMs] = useState(null);
  const [lastTimeMs, setLastTimeMs] = useState(null);
  const timerRef = useRef(null);
  const startTimeRef = useRef(null);
  const feedbackTimeoutRef = useRef(null);
  const { playCorrect, playWrong } = useOddOneOutSounds();
  const [pbTimeMs, setPbTimeMs] = useState(null);
  useEffect(() => {
    migrateToSecureNumber(PB_TIME_KEY, 0).then((v) => setPbTimeMs(v > 0 ? v : null));
  }, []);

  const requiredToWin = BASE_REQUIRED + mistakes;

  const difficulty = useMemo(() => {
    const r = Math.random();
    if (r < 0.35) return "easy";
    if (r < 0.7) return "normal";
    return "hard";
  }, [roundKey]);

  const boxCount = useMemo(() => 3 + Math.floor(Math.random() * 4), [roundKey]);
  const { mainColor, oddColor, oddIndex } = useMemo(() => {
    const { main, odd } = randomColorPair(difficulty);
    const idx = Math.floor(Math.random() * boxCount);
    return { mainColor: main, oddColor: odd, oddIndex: idx };
  }, [roundKey, boxCount, difficulty]);

  const boxes = useMemo(() => {
    return Array.from({ length: boxCount }, (_, i) =>
      i === oddIndex ? oddColor : mainColor
    );
  }, [boxCount, oddIndex, mainColor, oddColor]);

  useEffect(() => {
    if (state !== "play" || startTimeMs == null) return;
    timerRef.current = setInterval(() => {
      setLastTimeMs(Date.now() - startTimeMs);
    }, 100);
    return () => clearInterval(timerRef.current);
  }, [state, startTimeMs]);

  const clearFeedback = () => {
    if (feedbackTimeoutRef.current) clearTimeout(feedbackTimeoutRef.current);
    feedbackTimeoutRef.current = setTimeout(() => {
      setFeedback(null);
      feedbackTimeoutRef.current = null;
    }, 400);
  };

  const handleTap = (index) => {
    if (state === "result") return;
    const now = Date.now();
    if (startTimeRef.current == null) {
      startTimeRef.current = now;
      setStartTimeMs(now);
    }

    if (index === oddIndex) {
      playCorrect();
      setFeedback("correct");
      clearFeedback();
      const newScore = score + 1;
      setScore((s) => s + 1);
      if (newScore >= requiredToWin) {
        const elapsed = now - startTimeRef.current;
        setLastTimeMs(elapsed);
        setState("result");
        setPbTimeMs((prev) => {
          const best = prev === null ? elapsed : Math.min(prev, elapsed);
          if (best < prev || prev === null) void setSecureNumber(PB_TIME_KEY, best);
          return best;
        });
        return;
      }
      setRoundKey((k) => k + 1);
    } else {
      playWrong();
      setFeedback("wrong");
      clearFeedback();
      setMistakes((m) => m + 1);
      setRoundKey((k) => k + 1);
    }
  };

  const retry = () => {
    setScore(0);
    setMistakes(0);
    setRoundKey(0);
    setState("play");
    setFeedback(null);
    startTimeRef.current = null;
    setStartTimeMs(null);
    setLastTimeMs(null);
  };

  const displayTime = (ms) => {
    if (ms == null) return "—";
    return `${(ms / 1000).toFixed(1)}秒`;
  };

  if (state === "result") {
    return (
      <div
        style={{
          height: "100vh",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          background: "linear-gradient(180deg, #1e3a5f 0%, #0d1b2a 100%)",
          color: "#e0e0e0",
          fontFamily: "system-ui, sans-serif",
        }}
      >
        <div style={{ fontSize: 24 }}>クリア！</div>
        <div style={{ fontSize: 18, marginTop: 8 }}>正解: {score} / 必要: {requiredToWin}</div>
        <div style={{ fontSize: 32, fontWeight: 800, marginTop: 16 }}>{displayTime(lastTimeMs)}</div>
        {pbTimeMs != null && (
          <div style={{ fontSize: 14, opacity: 0.8, marginTop: 8 }}>
            ベスト: {displayTime(pbTimeMs)}
            {lastTimeMs != null && lastTimeMs <= pbTimeMs && (
              <span style={{ color: "#7dd3fc", marginLeft: 8 }}>ベスト更新！</span>
            )}
          </div>
        )}
        <button
          onClick={retry}
          style={{
            marginTop: 24,
            padding: "12px 24px",
            fontSize: 16,
            cursor: "pointer",
            borderRadius: 12,
            border: "1px solid rgba(255,255,255,0.3)",
            background: "rgba(255,255,255,0.1)",
            color: "#fff",
          }}
        >
          もう一度
        </button>
      </div>
    );
  }

  return (
    <div
      style={{
        height: "100vh",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        padding: 20,
        background: "linear-gradient(180deg, #1e3a5f 0%, #0d1b2a 100%)",
        color: "#e0e0e0",
        fontFamily: "system-ui, sans-serif",
        position: "relative",
        overflow: "hidden",
      }}
    >
      <style>{`
        @keyframes oddoneout-flash {
          0% { opacity: 0; }
          20% { opacity: 0.5; }
          100% { opacity: 0; }
        }
        @keyframes oddoneout-shake {
          0%, 100% { transform: translateX(0); }
          25% { transform: translateX(-6px); }
          50% { transform: translateX(6px); }
          75% { transform: translateX(-4px); }
        }
      `}</style>

      {feedback === "correct" && (
        <div
          style={{
            position: "absolute",
            inset: 0,
            background: "rgba(34,197,94,0.25)",
            pointerEvents: "none",
            animation: "oddoneout-flash 0.4s ease-out forwards",
            zIndex: 5,
          }}
        />
      )}
      {feedback === "wrong" && (
        <div
          style={{
            position: "absolute",
            inset: 0,
            background: "rgba(220,38,38,0.25)",
            pointerEvents: "none",
            animation: "oddoneout-flash 0.4s ease-out forwards",
            zIndex: 5,
          }}
        />
      )}

      <div style={{ fontSize: 16, marginBottom: 8 }}>
        {score} / {requiredToWin} — 1つだけ違う色をタップ
      </div>
      {startTimeMs != null && (
        <div style={{ fontSize: 14, opacity: 0.8, marginBottom: 8 }}>経過: {displayTime(lastTimeMs ?? 0)}</div>
      )}
      {pbTimeMs != null && (
        <div style={{ fontSize: 12, opacity: 0.6, marginBottom: 8 }}>ベスト: {displayTime(pbTimeMs)}</div>
      )}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fill, minmax(80px, 1fr))",
          gap: 12,
          maxWidth: 320,
          width: "100%",
          animation: feedback === "wrong" ? "oddoneout-shake 0.4s ease-out" : undefined,
        }}
      >
        {boxes.map((color, i) => (
          <button
            key={`${roundKey}-${i}`}
            onClick={() => handleTap(i)}
            style={{
              aspectRatio: "1",
              minHeight: 72,
              borderRadius: 12,
              backgroundColor: color,
              border: "none",
              cursor: "pointer",
              boxShadow: "0 4px 12px rgba(0,0,0,0.3)",
            }}
          />
        ))}
      </div>
    </div>
  );
}
