import React, { useState, useRef, useEffect } from "react";

const COLORS = ["#ef4444", "#22c55e", "#3b82f6", "#eab308"];
const INTERVAL_MS = 1200;
const ROUNDS = 20;

export default function SameOrDifferent() {
  const [state, setState] = useState("ready");
  const [round, setRound] = useState(0);
  const [current, setCurrent] = useState(null);
  const [prev, setPrev] = useState(null);
  const [score, setScore] = useState(0);
  const [message, setMessage] = useState("");
  const timerRef = useRef(null);

  useEffect(() => {
    if (state !== "playing") return;
    if (round >= ROUNDS) {
      setState("result");
      return;
    }
    const c = COLORS[Math.floor(Math.random() * COLORS.length)];
    const same = current !== null && c === current;
    setPrev(current);
    setCurrent(c);
    timerRef.current = setTimeout(() => {
      if (same) {
        setScore((s) => s + 1);
        setRound((r) => r + 1);
      } else {
        setMessage("違うのにタップしなかった！");
        setState("result");
      }
    }, INTERVAL_MS);
    return () => clearTimeout(timerRef.current);
  }, [state, round]);

  const tap = () => {
    if (state === "ready") {
      setState("playing");
      setRound(0);
      setScore(0);
      setCurrent(null);
      setPrev(null);
      return;
    }
    if (state === "result") {
      setState("ready");
      return;
    }
    if (state !== "playing" || current === null) return;
    clearTimeout(timerRef.current);
    const same = prev !== null && current === prev;
    if (same) {
      setMessage("同じなのにタップした！");
      setState("result");
      return;
    }
    setScore((s) => s + 1);
    setRound((r) => r + 1);
  };

  if (state === "ready") {
    return (
      <div
        onClick={tap}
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
        <div style={{ fontSize: 20 }}>前と「違う」ときだけタップ</div>
        <div style={{ fontSize: 14, opacity: 0.8, marginTop: 10 }}>同じ色が続いたらタップしない</div>
        <div style={{ fontSize: 13, marginTop: 24 }}>タップしてスタート</div>
      </div>
    );
  }

  if (state === "result") {
    return (
      <div
        onClick={tap}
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
        <div style={{ fontSize: 22 }}>結果</div>
        <div style={{ fontSize: 18, marginTop: 8 }}>{score} / {round}</div>
        {message && <div style={{ fontSize: 14, color: "#f87171", marginTop: 12 }}>{message}</div>}
        <div style={{ fontSize: 13, marginTop: 24 }}>タップでもう一度</div>
      </div>
    );
  }

  return (
    <div
      style={{
        minHeight: "100vh",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        background: "#1e293b",
        color: "#e2e8f0",
        fontFamily: "system-ui, sans-serif",
      }}
    >
      <div style={{ fontSize: 14, marginBottom: 16 }}>
        {round + 1} / {ROUNDS} — 違う色ならタップ
      </div>
      <div
        onClick={tap}
        style={{
          width: 200,
          height: 200,
          borderRadius: 16,
          backgroundColor: current ?? "#334155",
          marginBottom: 16,
          cursor: "pointer",
        }}
      />
      <div style={{ fontSize: 13, opacity: 0.7 }}>
        スコア: {score} — 違う色のときだけタップ
      </div>
    </div>
  );
}
