import React, { useState, useMemo, useEffect } from "react";

const ROUNDS_PER_LEVEL = 5;
const MAX_LEVEL = 3;
const LEVEL_CLEAR_MS = 1400;

function getRange(level) {
  if (level === 1) return { min: 1, max: 9 };
  if (level === 2) return { min: 10, max: 99 };
  return { min: 100, max: 999 };
}

function makeQuestion(level) {
  const { min, max } = getRange(level);
  const targetMin = min + min;
  const targetMax = max + max;
  const target = targetMin + Math.floor(Math.random() * (targetMax - targetMin + 1));
  const aMin = Math.max(min, target - max);
  const aMax = Math.min(max, target - min);
  if (aMin > aMax) return makeQuestion(level);
  const correctA = aMin + Math.floor(Math.random() * (aMax - aMin + 1));
  const correctB = target - correctA;
  const correctStr = `${correctA} + ${correctB}`;

  const wrongOpts = new Set();
  while (wrongOpts.size < 3) {
    const a = min + Math.floor(Math.random() * (max - min + 1));
    const b = min + Math.floor(Math.random() * (max - min + 1));
    if (a + b === target) continue;
    wrongOpts.add(`${a} + ${b}`);
  }
  const opts = [correctStr, ...wrongOpts].sort(() => Math.random() - 0.5);
  return { target, correctStr, opts };
}

export default function QuickMathReverse() {
  const [level, setLevel] = useState(1);
  const [round, setRound] = useState(0);
  const [score, setScore] = useState(0);
  const [state, setState] = useState("play");
  const [showLevelClear, setShowLevelClear] = useState(false);
  const [clearedLevel, setClearedLevel] = useState(0);
  const question = useMemo(() => makeQuestion(level), [level, round]);

  useEffect(() => {
    if (!showLevelClear) return;
    const t = setTimeout(() => {
      setShowLevelClear(false);
      setLevel((l) => l + 1);
      setRound(0);
    }, LEVEL_CLEAR_MS);
    return () => clearTimeout(t);
  }, [showLevelClear]);

  const choose = (expr) => {
    if (expr === question.correctStr) setScore((s) => s + 1);
    const nextRound = round + 1;
    setRound(nextRound);
    if (nextRound >= ROUNDS_PER_LEVEL) {
      if (level >= MAX_LEVEL) {
        setState("result");
      } else {
        setClearedLevel(level);
        setShowLevelClear(true);
      }
    }
  };

  const retry = () => {
    setLevel(1);
    setRound(0);
    setScore(0);
    setState("play");
    setShowLevelClear(false);
  };

  if (state === "result") {
    return (
      <div
        onClick={retry}
        style={{
          minHeight: "100vh",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          background: "linear-gradient(180deg, #2e1b4b 0%, #1a0f2e 100%)",
          color: "#e2e8f0",
          fontFamily: "system-ui, sans-serif",
          cursor: "pointer",
        }}
      >
        <div style={{ fontSize: 24 }}>ぜんぶクリア！</div>
        <div style={{ fontSize: 48, fontWeight: 800 }}>{score} 点</div>
        <div style={{ fontSize: 14, opacity: 0.8, marginTop: 8 }}>
          答えから式を選ぶ（1桁→2桁→3桁）
        </div>
        <div style={{ fontSize: 13, marginTop: 24 }}>タップでもう一度</div>
      </div>
    );
  }

  if (showLevelClear) {
    const digitsLabel = clearedLevel === 1 ? "1桁" : clearedLevel === 2 ? "2桁" : "3桁";
    return (
      <div
        style={{
          minHeight: "100vh",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          background: "linear-gradient(180deg, #2e1b4b 0%, #1a0f2e 100%)",
          color: "#e2e8f0",
          fontFamily: "system-ui, sans-serif",
        }}
      >
        <style>{`
          @keyframes quickmath-clear {
            0% { transform: scale(0.6); opacity: 0; }
            50% { transform: scale(1.1); opacity: 1; }
            100% { transform: scale(1); opacity: 1; }
          }
        `}</style>
        <div
          style={{
            fontSize: 42,
            fontWeight: 800,
            color: "#c4b5fd",
            animation: "quickmath-clear 0.4s ease-out",
          }}
        >
          クリア！
        </div>
        <div style={{ fontSize: 18, marginTop: 12, opacity: 0.9 }}>
          レベル{clearedLevel}（{digitsLabel}+{digitsLabel}）
        </div>
        <div style={{ fontSize: 14, marginTop: 8, opacity: 0.7 }}>つぎのレベルへ…</div>
      </div>
    );
  }

  const digitsLabel = level === 1 ? "1桁" : level === 2 ? "2桁" : "3桁";

  return (
    <div
      style={{
        minHeight: "100vh",
        padding: 24,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        background: "linear-gradient(180deg, #2e1b4b 0%, #1a0f2e 100%)",
        color: "#e2e8f0",
        fontFamily: "system-ui, sans-serif",
      }}
    >
      <div style={{ fontSize: 14, marginBottom: 8 }}>
        レベル {level}（{digitsLabel}+{digitsLabel}） — スコア: {score}
      </div>
      <div style={{ fontSize: 16, marginBottom: 24 }}>
        {round + 1} / {ROUNDS_PER_LEVEL}
      </div>
      <div style={{ fontSize: 22, fontWeight: 700, marginBottom: 12, textAlign: "center" }}>
        答えは <span style={{ color: "#c4b5fd", fontSize: 32 }}>{question.target}</span> です
      </div>
      <div style={{ fontSize: 18, marginBottom: 24 }}>この答えになる式はどれ？</div>
      <div style={{ display: "flex", flexDirection: "column", gap: 12, width: "100%", maxWidth: 280 }}>
        {question.opts.map((expr) => (
          <button
            key={expr}
            onClick={() => choose(expr)}
            style={{
              width: "100%",
              padding: "16px 20px",
              fontSize: 22,
              fontWeight: 700,
              borderRadius: 12,
              border: "2px solid rgba(255,255,255,0.2)",
              background: "rgba(255,255,255,0.08)",
              color: "#fff",
              cursor: "pointer",
              textAlign: "center",
            }}
          >
            {expr}
          </button>
        ))}
      </div>
    </div>
  );
}
