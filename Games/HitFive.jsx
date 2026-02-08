import React, { useState, useRef, useEffect, useCallback } from "react";

const TARGET = 5;
const HIT_POINTS = 5;
const ROUNDS = 5;
const MIN_MS = 500;
const MAX_MS = 1200;
const PB_KEY = "hitfive_pb";

function useHitFiveSounds() {
  const ctxRef = useRef(null);
  const playHit = useCallback(() => {
    try {
      if (!ctxRef.current) ctxRef.current = new (window.AudioContext || window.webkitAudioContext)();
      const ctx = ctxRef.current;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.type = "sine";
      osc.frequency.setValueAtTime(523, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(1047, ctx.currentTime + 0.08);
      gain.gain.setValueAtTime(0.2, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.12);
      osc.start(ctx.currentTime);
      osc.stop(ctx.currentTime + 0.14);
    } catch (_) {}
  }, []);
  const playMiss = useCallback(() => {
    try {
      if (!ctxRef.current) ctxRef.current = new (window.AudioContext || window.webkitAudioContext)();
      const ctx = ctxRef.current;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.type = "triangle";
      osc.frequency.setValueAtTime(120, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(60, ctx.currentTime + 0.1);
      gain.gain.setValueAtTime(0.15, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.12);
      osc.start(ctx.currentTime);
      osc.stop(ctx.currentTime + 0.14);
    } catch (_) {}
  }, []);
  return { playHit, playMiss };
}

function rand19() {
  return 1 + Math.floor(Math.random() * 9);
}

function randDelay() {
  return MIN_MS + Math.floor(Math.random() * (MAX_MS - MIN_MS + 1));
}

export default function HitFive() {
  const [state, setState] = useState("ready");
  const [num, setNum] = useState(1);
  const [score, setScore] = useState(0);
  const [fivesShown, setFivesShown] = useState(0);
  const [feedback, setFeedback] = useState(null);
  const [feedbackKey, setFeedbackKey] = useState(0);
  const [pb, setPb] = useState(() => {
    const v = Number(localStorage.getItem(PB_KEY));
    return Number.isFinite(v) ? v : null;
  });

  const timerRef = useRef(null);
  const scoreRef = useRef(0);
  const fivesShownRef = useRef(0);
  const numRef = useRef(1);
  const feedbackTimeoutRef = useRef(null);
  const { playHit, playMiss } = useHitFiveSounds();

  scoreRef.current = score;
  fivesShownRef.current = fivesShown;
  numRef.current = num;

  useEffect(() => {
    if (state !== "playing") return;

    const first = rand19();
    numRef.current = first;
    setNum(first);
    if (first === TARGET) {
      fivesShownRef.current = 1;
      setFivesShown(1);
    } else {
      fivesShownRef.current = 0;
      setFivesShown(0);
    }

    const showNext = () => {
      if (fivesShownRef.current >= ROUNDS) return;
      const next = rand19();
      numRef.current = next;
      setNum(next);
      if (next === TARGET) {
        fivesShownRef.current += 1;
        setFivesShown((f) => f + 1);
      }
      if (fivesShownRef.current < ROUNDS) {
        timerRef.current = window.setTimeout(showNext, randDelay());
      }
    };

    timerRef.current = window.setTimeout(showNext, randDelay());

    return () => {
      if (timerRef.current != null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [state]);

  useEffect(() => {
    if (state !== "playing" || fivesShown < ROUNDS) return;
    if (timerRef.current != null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setState("result");
    setPb((prev) => {
      const s = scoreRef.current;
      const best = prev === null ? s : Math.max(prev, s);
      if (best > prev) localStorage.setItem(PB_KEY, String(best));
      return best;
    });
  }, [fivesShown, state]);

  const scheduleClearFeedback = () => {
    if (feedbackTimeoutRef.current) clearTimeout(feedbackTimeoutRef.current);
    feedbackTimeoutRef.current = setTimeout(() => {
      setFeedback(null);
      feedbackTimeoutRef.current = null;
    }, 500);
  };

  const tap = () => {
    if (state === "ready") {
      setState("playing");
      setScore(0);
      scoreRef.current = 0;
      setFivesShown(0);
      fivesShownRef.current = 0;
      setFeedback(null);
      return;
    }
    if (state === "playing") {
      const currentNum = numRef.current;
      if (currentNum === TARGET) {
        playHit();
        setFeedbackKey((k) => k + 1);
        setFeedback({ type: "hit" });
        scheduleClearFeedback();
        setScore((s) => {
          const n = s + HIT_POINTS;
          scoreRef.current = n;
          return n;
        });
      } else {
        playMiss();
        setFeedbackKey((k) => k + 1);
        setFeedback({ type: "miss", value: currentNum });
        scheduleClearFeedback();
        setScore((s) => {
          const n = s - currentNum;
          scoreRef.current = n;
          return n;
        });
      }
      return;
    }
    if (state === "result") {
      setState("ready");
    }
  };

  const isHit = feedback?.type === "hit";
  const isMiss = feedback?.type === "miss";

  return (
    <div
      onClick={tap}
      style={{
        height: "100vh",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        background: "linear-gradient(180deg, #312e81 0%, #1e1b4b 100%)",
        color: "#e0e0e0",
        fontFamily: "system-ui, sans-serif",
        userSelect: "none",
        cursor: "pointer",
        touchAction: "manipulation",
        position: "relative",
        overflow: "hidden",
      }}
    >
      <style>{`
        @keyframes hitfive-hit {
          0% { transform: scale(1); filter: brightness(1); }
          25% { transform: scale(1.35); filter: brightness(1.4); }
          50% { transform: scale(1.15); filter: brightness(1.2); }
          75% { transform: scale(1.25); filter: brightness(1.15); }
          100% { transform: scale(1); filter: brightness(1); }
        }
        @keyframes hitfive-miss-shake {
          0%, 100% { transform: translateX(0); }
          15% { transform: translateX(-8px); }
          30% { transform: translateX(8px); }
          45% { transform: translateX(-6px); }
          60% { transform: translateX(6px); }
          75% { transform: translateX(-3px); }
        }
        @keyframes hitfive-miss-flash {
          0% { opacity: 0; }
          15% { opacity: 0.5; }
          100% { opacity: 0; }
        }
        @keyframes hitfive-pop-up {
          0% { transform: translateY(0) scale(0.8); opacity: 1; }
          100% { transform: translateY(-50px) scale(1.2); opacity: 0; }
        }
        @keyframes hitfive-pop-down {
          0% { transform: translateY(0) scale(0.8); opacity: 1; }
          100% { transform: translateY(24px) scale(1); opacity: 0; }
        }
      `}</style>
      {isMiss && (
        <div
          key={`miss-${feedback.value}`}
          style={{
            position: "absolute",
            inset: 0,
            background: "rgba(220, 38, 38, 0.25)",
            pointerEvents: "none",
            animation: "hitfive-miss-flash 0.45s ease-out forwards",
          }}
        />
      )}
      {state === "ready" && (
        <>
          <div style={{ fontSize: 22 }}>5 のときだけタップ</div>
          <div style={{ fontSize: 14, opacity: 0.8, marginTop: 10 }}>5以外をタップするとその数字の分スコアが減る</div>
          <div style={{ fontSize: 14, opacity: 0.8, marginTop: 6 }}>数字はランダム・切り替えタイミングもランダム</div>
          <div style={{ fontSize: 14, opacity: 0.8, marginTop: 6 }}>5が {ROUNDS} 回出たら終了</div>
          {pb !== null && (
            <div style={{ fontSize: 14, opacity: 0.7, marginTop: 20 }}>ベスト: {pb}</div>
          )}
          <div style={{ fontSize: 13, opacity: 0.6, marginTop: 16 }}>タップしてスタート</div>
        </>
      )}

      {state === "playing" && (
        <>
          <div style={{ fontSize: 14, marginBottom: 8 }}>
            スコア: {score} — 5が {fivesShown} / {ROUNDS} 回
          </div>
          <div
            key={feedbackKey}
            style={{
              position: "relative",
              animation: isMiss ? "hitfive-miss-shake 0.45s ease-out" : "none",
            }}
          >
            <div
              style={{
                fontSize: 72,
                fontWeight: 800,
                color: num === TARGET ? "#fbbf24" : "#94a3b8",
                transition: "color 0.05s",
                animation: isHit ? "hitfive-hit 0.5s ease-out" : "none",
                textShadow: isHit ? "0 0 30px rgba(251,191,36,0.8)" : "none",
              }}
            >
              {num}
            </div>
            {isHit && (
              <div
                style={{
                  position: "absolute",
                  left: "50%",
                  top: "50%",
                  transform: "translate(-50%, -50%)",
                  fontSize: 28,
                  fontWeight: 800,
                  color: "#fbbf24",
                  pointerEvents: "none",
                  animation: "hitfive-pop-up 0.5s ease-out forwards",
                  textShadow: "0 0 12px rgba(251,191,36,0.9)",
                }}
              >
                +{HIT_POINTS}
              </div>
            )}
            {isMiss && feedback?.value != null && (
              <div
                style={{
                  position: "absolute",
                  left: "50%",
                  top: "50%",
                  transform: "translate(-50%, -50%)",
                  fontSize: 24,
                  fontWeight: 800,
                  color: "#f87171",
                  pointerEvents: "none",
                  animation: "hitfive-pop-down 0.45s ease-out forwards",
                }}
              >
                -{feedback.value}
              </div>
            )}
          </div>
        </>
      )}

      {state === "result" && (
        <>
          <div style={{ fontSize: 24 }}>結果</div>
          <div style={{ fontSize: 48, fontWeight: 800 }}>{score}</div>
          {pb !== null && score >= pb && (
            <div style={{ fontSize: 14, color: "#7dd3fc" }}>ベスト更新！</div>
          )}
          <div style={{ fontSize: 13, opacity: 0.8, marginTop: 20 }}>タップでもう一度</div>
        </>
      )}
    </div>
  );
}
