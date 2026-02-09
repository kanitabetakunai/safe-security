import React, { useState, useRef, useEffect } from "react";
import { migrateToSecureNumber, setSecureNumber } from "../src/utils/storage.js";

const GRID = 3;
const SHOW_MS = 900;
const GAME_MS = 15000;
const PB_KEY = "whack_pb";

function pick(exclude = null) {
  const n = GRID * GRID;
  if (exclude == null) return Math.floor(Math.random() * n);
  const rest = [];
  for (let i = 0; i < n; i++) if (i !== exclude) rest.push(i);
  return rest[Math.floor(Math.random() * rest.length)];
}

export default function Whack() {
  const [active, setActive] = useState(null);
  const [score, setScore] = useState(0);
  const [state, setState] = useState("ready");
  const [timeLeft, setTimeLeft] = useState(GAME_MS / 1000);
  const [pb, setPb] = useState(0);
  useEffect(() => {
    migrateToSecureNumber(PB_KEY, 0).then(setPb);
  }, []);
  const endAtRef = useRef(0);
  const showRef = useRef(null);
  const scoreRef = useRef(0);
  const playingRef = useRef(false);
  scoreRef.current = score;
  playingRef.current = state === "playing";

  useEffect(() => {
    if (state !== "playing") return;
    endAtRef.current = Date.now() + GAME_MS;
    const show = () => {
      if (!playingRef.current || Date.now() >= endAtRef.current) {
        if (showRef.current) clearTimeout(showRef.current);
        showRef.current = null;
        setState("result");
        setActive(null);
        setPb((prev) => {
          const b = Math.max(prev, scoreRef.current);
          if (b > prev) void setSecureNumber(PB_KEY, b);
          return b;
        });
        return;
      }
      setActive(pick());
      showRef.current = setTimeout(show, SHOW_MS + Math.random() * 400);
    };
    showRef.current = setTimeout(show, 400);
    return () => {
      if (showRef.current) clearTimeout(showRef.current);
      showRef.current = null;
    };
  }, [state]);

  useEffect(() => {
    if (state !== "playing") return;
    const t = setInterval(() => {
      const left = Math.max(0, (endAtRef.current - Date.now()) / 1000);
      setTimeLeft(left);
      if (left <= 0) {
        playingRef.current = false;
        if (showRef.current) clearTimeout(showRef.current);
        showRef.current = null;
        setState("result");
        setActive(null);
        setPb((prev) => {
          const b = Math.max(prev, scoreRef.current);
          if (b > prev) void setSecureNumber(PB_KEY, b);
          return b;
        });
      }
    }, 100);
    return () => clearInterval(t);
  }, [state]);

  const whack = (id) => {
    if (state !== "playing") return;
    if (active !== id) return;
    setScore((s) => {
      const n = s + 1;
      scoreRef.current = n;
      return n;
    });
    if (!playingRef.current) return;
    setActive(pick(id));
  };

  const start = () => {
    setScore(0);
    setActive(null);
    setTimeLeft(GAME_MS / 1000);
    setState("playing");
  };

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
          background: "linear-gradient(180deg, #292524 0%, #1c1917 100%)",
          color: "#e7e5e4",
          fontFamily: "system-ui, sans-serif",
          cursor: "pointer",
        }}
      >
        <div style={{ fontSize: 22 }}>たたいて！</div>
        <div style={{ fontSize: 14, marginTop: 8 }}>光ったところをタップ。15秒で何回？</div>
        {pb > 0 && <div style={{ fontSize: 14, marginTop: 20 }}>ベスト: {pb}</div>}
        <div style={{ fontSize: 13, marginTop: 24 }}>タップしてスタート</div>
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
          background: "linear-gradient(180deg, #292524 0%, #1c1917 100%)",
          color: "#e7e5e4",
          fontFamily: "system-ui, sans-serif",
          cursor: "pointer",
        }}
      >
        <div style={{ fontSize: 24 }}>結果</div>
        <div style={{ fontSize: 48, fontWeight: 800 }}>{score}</div>
        {pb > 0 && score >= pb && <div style={{ fontSize: 14, color: "#7dd3fc" }}>ベスト更新！</div>}
        <div style={{ fontSize: 13, marginTop: 24 }}>タップでもう一度</div>
      </div>
    );
  }

  return (
    <div
      style={{
        minHeight: "100vh",
        padding: 20,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        background: "linear-gradient(180deg, #292524 0%, #1c1917 100%)",
        color: "#e7e5e4",
        fontFamily: "system-ui, sans-serif",
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", width: 200, marginBottom: 16 }}>
        <span>スコア: {score}</span>
        <span>残り {timeLeft.toFixed(1)} 秒</span>
      </div>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: `repeat(${GRID}, 1fr)`,
          gap: 12,
          width: 200,
        }}
      >
        {Array.from({ length: GRID * GRID }, (_, i) => (
          <button
            key={i}
            onClick={() => whack(i)}
            style={{
              width: 60,
              height: 60,
              borderRadius: 12,
              border: "none",
              background: active === i ? "#fbbf24" : "#57534e",
              cursor: "pointer",
              boxShadow: active === i ? "0 0 20px rgba(251,191,36,0.6)" : "none",
            }}
          />
        ))}
      </div>
    </div>
  );
}
