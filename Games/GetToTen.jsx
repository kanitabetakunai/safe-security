import React, { useState } from "react";

const BASE_TARGET = 20;
const OPTION_COUNT = 7; // 各レベルで level ～ level+6 の7種類

function randOptionForLevel(level) {
  return level + Math.floor(Math.random() * OPTION_COUNT);
}

function initialOptions(level) {
  return [
    randOptionForLevel(level),
    randOptionForLevel(level),
    randOptionForLevel(level),
  ];
}

export default function GetToTen() {
  const [level, setLevel] = useState(1);
  const [value, setValue] = useState(0);
  const [options, setOptions] = useState(() => initialOptions(1));
  const [state, setState] = useState("play"); // play | over | win

  const target = BASE_TARGET + (level - 1) * 10;

  const choose = (index) => {
    if (state !== "play") return;
    const n = options[index];
    const next = value + n;
    if (next > target) {
      setState("over");
      return;
    }
    setValue(next);
    if (next === target) {
      setState("win");
      return;
    }
    setOptions((prev) => {
      const nextOpt = [...prev];
      nextOpt[index] = randOptionForLevel(level);
      return nextOpt;
    });
  };

  const reset = () => {
    setValue(0);
    setOptions(initialOptions(level));
    setState("play");
  };

  const restartFromLevel1 = () => {
    setLevel(1);
    setValue(0);
    setOptions(initialOptions(1));
    setState("play");
  };

  const goNextLevel = () => {
    const nextLevel = level + 1;
    setLevel(nextLevel);
    setValue(0);
    setOptions(initialOptions(nextLevel));
    setState("play");
  };

  return (
    <div
      style={{
        minHeight: "100vh",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        padding: 20,
        background: "#1e293b",
        color: "#e2e8f0",
        fontFamily: "system-ui, sans-serif",
      }}
    >
      <div style={{ fontSize: 14, opacity: 0.8, marginBottom: 4 }}>レベル {level}</div>
      <div style={{ fontSize: 16, marginBottom: 8 }}>ぴったり {target} にしよう</div>
      <div style={{ fontSize: 14, opacity: 0.8, marginBottom: 24 }}>
        3つから1つ選んで足す。選んだ枠だけ次の数字に変わる。{target} を超えたら負け
      </div>

      <div style={{ fontSize: 48, fontWeight: 800, marginBottom: 32, fontVariantNumeric: "tabular-nums" }}>
        {value}
      </div>

      {state === "play" && (
        <div style={{ display: "flex", gap: 16, flexWrap: "wrap", justifyContent: "center" }}>
          {options.map((n, i) => (
            <button
              key={`${i}-${n}`}
              onClick={() => choose(i)}
              style={{
                padding: "24px 36px",
                fontSize: 28,
                fontWeight: 700,
                borderRadius: 12,
                border: "2px solid rgba(255,255,255,0.2)",
                background: "#475569",
                color: "#fff",
                cursor: "pointer",
                minWidth: 72,
              }}
            >
              +{n}
            </button>
          ))}
        </div>
      )}

      {state === "win" && (
        <>
          <div style={{ fontSize: 22, color: "#86efac", marginBottom: 16 }}>クリア！</div>
          <div style={{ fontSize: 14, opacity: 0.8, marginBottom: 12 }}>レベル {level} クリア → 次はレベル {level + 1}</div>
          <button
            onClick={goNextLevel}
            style={{
              padding: "12px 24px",
              fontSize: 16,
              borderRadius: 8,
              border: "1px solid rgba(255,255,255,0.2)",
              background: "rgba(255,255,255,0.1)",
              color: "#fff",
              cursor: "pointer",
            }}
          >
            次のレベルへ
          </button>
        </>
      )}

      {state === "over" && (
        <>
          <div style={{ fontSize: 22, color: "#f87171", marginBottom: 16 }}>オーバー！</div>
          <button
            onClick={restartFromLevel1}
            style={{
              padding: "12px 24px",
              fontSize: 16,
              borderRadius: 8,
              border: "1px solid rgba(255,255,255,0.2)",
              background: "rgba(255,255,255,0.1)",
              color: "#fff",
              cursor: "pointer",
            }}
          >
            もう一度
          </button>
        </>
      )}
    </div>
  );
}
