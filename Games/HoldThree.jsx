import React, { useState, useRef, useEffect } from "react";
import { migrateToSecureNumber, setSecureNumber } from "../src/utils/storage.js";

const TARGET_SEC = 3;
const PB_KEY = "holdthree_pb";

export default function HoldThree() {
  const [state, setState] = useState("ready"); // ready | holding | result
  const [elapsed, setElapsed] = useState(0);
  const [pb, setPb] = useState(null);
  useEffect(() => {
    migrateToSecureNumber(PB_KEY, Infinity).then((v) =>
      setPb(Number.isFinite(v) && v !== Infinity ? v : null)
    );
  }, []);
  const startAtRef = useRef(0);
  const rafRef = useRef(0);

  const startHold = () => {
    if (state === "result") {
      setState("ready");
      setElapsed(0);
      return;
    }
    if (state === "ready") {
      setState("holding");
      startAtRef.current = performance.now();
    }
  };

  const endHold = () => {
    if (state !== "holding") return;
    const sec = (performance.now() - startAtRef.current) / 1000;
    setElapsed(sec);
    setState("result");
    const err = Math.abs(sec - TARGET_SEC);
    setPb((prev) => {
      const best = prev === null ? err : Math.min(prev, err);
      if (best !== prev) void setSecureNumber(PB_KEY, best);
      return best;
    });
  };

  useEffect(() => {
    if (state !== "holding") return;
    const tick = () => {
      setElapsed((performance.now() - startAtRef.current) / 1000);
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafRef.current);
  }, [state]);

  return (
    <div
      onPointerDown={startHold}
      onPointerUp={endHold}
      onPointerLeave={endHold}
      style={{
        height: "100vh",
        width: "100%",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        background:
          state === "holding"
            ? "linear-gradient(180deg, #7c2d12 0%, #9a3412 100%)"
            : "linear-gradient(180deg, #1e3a5f 0%, #0d1b2a 100%)",
        color: "#e0e0e0",
        fontFamily: "system-ui, sans-serif",
        userSelect: "none",
        cursor: "pointer",
      }}
    >
      {state === "ready" && (
        <>
          <div style={{ fontSize: 22 }}>3秒キープ</div>
          <div style={{ fontSize: 15, opacity: 0.85, marginTop: 10 }}>
            押して3秒で離して
          </div>
          {pb !== null && (
            <div style={{ fontSize: 14, opacity: 0.8, marginTop: 20 }}>
              ベスト誤差: {(pb * 1000).toFixed(1)} ms
            </div>
          )}
        </>
      )}

      {state === "holding" && (
        <>
          <div style={{ fontSize: 48, fontWeight: 800, fontVariantNumeric: "tabular-nums" }}>
            {elapsed.toFixed(3)}
          </div>
          <div style={{ fontSize: 16, opacity: 0.8, marginTop: 4 }}>
            {(elapsed * 1000).toFixed(0)} ms
          </div>
        </>
      )}

      {state === "result" && (
        <>
          <div style={{ fontSize: 24 }}>{elapsed.toFixed(3)} 秒</div>
          <div style={{ fontSize: 18, marginTop: 4 }}>{(elapsed * 1000).toFixed(0)} ms</div>
          <div style={{ fontSize: 16, marginTop: 12 }}>
            誤差 {(Math.abs(elapsed - TARGET_SEC) * 1000).toFixed(1)} ms
          </div>
          {pb !== null && Math.abs(elapsed - TARGET_SEC) <= pb + 0.0001 && (
            <div style={{ fontSize: 14, color: "#7dd3fc", marginTop: 8 }}>ベスト更新！</div>
          )}
          <div style={{ fontSize: 13, opacity: 0.8, marginTop: 24 }}>タップでもう一度</div>
        </>
      )}
    </div>
  );
}
