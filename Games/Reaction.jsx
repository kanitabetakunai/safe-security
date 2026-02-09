import React, { useState, useRef, useEffect } from "react";
import { migrateToSecureNumber, setSecureNumber } from "../src/utils/storage.js";

const PB_KEY = "reaction_pb";

export default function Reaction() {
  const [state, setState] = useState("ready"); // ready | waiting | go | result
  const [reactionMs, setReactionMs] = useState(0);
  const [pb, setPb] = useState(null);
  useEffect(() => {
    migrateToSecureNumber(PB_KEY, 0).then((v) => setPb(v > 0 ? v : null));
  }, []);
  const formatMs = (x) => (Number.isFinite(x) && x >= 0 ? `${x.toFixed(1)} ms` : "");
  const goAtRef = useRef(0);
  const timerRef = useRef(null);

  const start = () => {
    setState("waiting");
    setReactionMs(0);
    const delay = 1000 + Math.random() * 3000; // 1〜4秒
    timerRef.current = setTimeout(() => {
      goAtRef.current = performance.now();
      setState("go");
    }, delay);
  };

  const tap = () => {
    if (state === "ready") {
      start();
      return;
    }
    if (state === "waiting") {
      setState("result");
      setReactionMs(-1); // 早すぎ
      if (timerRef.current) clearTimeout(timerRef.current);
      return;
    }
    if (state === "go") {
      const ms = (performance.now() - goAtRef.current);
      setReactionMs(ms);
      setState("result");
      setPb((prev) => {
        const best = prev === null ? ms : Math.min(prev, ms);
        if (best !== prev) void setSecureNumber(PB_KEY, best);
        return best;
      });
      return;
    }
    if (state === "result") {
      start();
    }
  };

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const bg =
    state === "go"
      ? "linear-gradient(180deg, #166534 0%, #15803d 50%, #22c55e 100%)"
      : state === "waiting"
      ? "linear-gradient(180deg, #1e293b 0%, #0f172a 100%)"
      : "linear-gradient(180deg, #1e3a5f 0%, #0d1b2a 100%)";

  return (
    <div
      onClick={tap}
      style={{
        height: "100vh",
        width: "100%",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        background: bg,
        color: "#e0e0e0",
        fontFamily: "system-ui, sans-serif",
        userSelect: "none",
        cursor: "pointer",
        transition: "background 0.15s ease",
      }}
    >
      {state === "ready" && (
        <>
          <div style={{ fontSize: 22, marginBottom: 10 }}>反応速度テスト</div>
          <div style={{ fontSize: 15, opacity: 0.85 }}>青→緑になったらすぐタップ</div>
          <div style={{ fontSize: 14, opacity: 0.7, marginTop: 8 }}>早くタップしちゃダメ</div>
          {pb !== null && (
            <div style={{ fontSize: 14, opacity: 0.8, marginTop: 24 }}>ベスト: {formatMs(pb)}</div>
          )}
          <div style={{ fontSize: 13, opacity: 0.6, marginTop: 20 }}>タップしてスタート</div>
        </>
      )}

      {state === "waiting" && (
        <>
          <div style={{ fontSize: 20 }}>待って…</div>
          <div style={{ fontSize: 14, opacity: 0.8, marginTop: 8 }}>緑になったらタップ</div>
        </>
      )}

      {state === "go" && (
        <div style={{ fontSize: 28, fontWeight: 800 }}>タップ！</div>
      )}

      {state === "result" && (
        <>
          {reactionMs < 0 ? (
            <div style={{ fontSize: 20, marginBottom: 8 }}>早すぎ！</div>
          ) : (
            <>
              <div style={{ fontSize: 20, marginBottom: 8 }}>{formatMs(reactionMs)}</div>
              {pb !== null && reactionMs <= pb + 0.05 && (
                <div style={{ fontSize: 14, color: "#7dd3fc", marginBottom: 8 }}>ベスト更新！</div>
              )}
            </>
          )}
          <div style={{ fontSize: 13, opacity: 0.8, marginTop: 16 }}>タップでもう一度</div>
        </>
      )}
    </div>
  );
}
