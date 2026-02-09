import React, { useState, useRef, useEffect } from "react";
import { migrateToSecureNumber, setSecureNumber } from "../src/utils/storage.js";

const PB_KEY = "tapcount_pb";

export default function TapCount() {
  const [state, setState] = useState("ready"); // ready | playing | result
  const [count, setCount] = useState(0);
  const [timeLeft, setTimeLeft] = useState(5);
  const [pb, setPb] = useState(() => {
    // 既存のデータを自動的に移行し、暗号化して保存
    return migrateToSecureNumber(PB_KEY, 0);
  });
  const endAtRef = useRef(0);
  const timerRef = useRef(null);
  const countRef = useRef(0);

  const SECONDS = 5;

  const start = () => {
    setState("playing");
    setCount(0);
    countRef.current = 0;
    setTimeLeft(SECONDS);
    endAtRef.current = Date.now() + SECONDS * 1000;
  };

  const tap = () => {
    if (state === "ready") {
      start();
      return;
    }
    if (state === "result") {
      start();
      return;
    }
    if (state === "playing") {
      countRef.current += 1;
      setCount(countRef.current);
    }
  };

  useEffect(() => {
    if (state !== "playing") return;

    const tick = () => {
      const left = Math.max(0, (endAtRef.current - Date.now()) / 1000);
      setTimeLeft(left);
      if (left <= 0) {
        const finalCount = countRef.current;
        setCount(finalCount);
        setState("result");
        setPb((prev) => {
          const best = Math.max(prev, finalCount);
          if (best > prev) setSecureNumber(PB_KEY, best);
          return best;
        });
        if (timerRef.current) clearInterval(timerRef.current);
        return;
      }
    };

    tick();
    timerRef.current = setInterval(tick, 50);
    return () => clearInterval(timerRef.current);
  }, [state]);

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
        background: "linear-gradient(180deg, #1e3a5f 0%, #0d1b2a 100%)",
        color: "#e0e0e0",
        fontFamily: "system-ui, sans-serif",
        userSelect: "none",
        cursor: "pointer",
      }}
    >
      {state === "ready" && (
        <>
          <div style={{ fontSize: 20, marginBottom: 12 }}>5秒で何回タップ？</div>
          <div style={{ fontSize: 15, opacity: 0.8 }}>タップしてスタート</div>
          {pb > 0 && (
            <div style={{ fontSize: 14, opacity: 0.7, marginTop: 20 }}>ベスト: {pb}</div>
          )}
        </>
      )}

      {state === "playing" && (
        <>
          <div style={{ fontSize: 48, fontWeight: 800, marginBottom: 8 }}>{count}</div>
          <div style={{ fontSize: 18, opacity: 0.9 }}>残り {timeLeft.toFixed(1)} 秒</div>
        </>
      )}

      {state === "result" && (
        <>
          <div style={{ fontSize: 24, marginBottom: 8 }}>結果</div>
          <div style={{ fontSize: 56, fontWeight: 800 }}>{count}</div>
          <div style={{ fontSize: 15, marginTop: 12 }}>
            ベスト: {pb}
            {count >= pb && count > 0 && (
              <span style={{ marginLeft: 8, color: "#7dd3fc" }}>NEW!</span>
            )}
          </div>
          <div style={{ fontSize: 14, opacity: 0.8, marginTop: 16 }}>タップでもう一度</div>
        </>
      )}
    </div>
  );
}
