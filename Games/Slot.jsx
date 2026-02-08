import React, { useState } from "react";

const SYMBOLS = ["🍒", "🍋", "🍊", "⭐", "7️⃣"];
const PAY = { same3: 5, same2: 1 };

function randSym() {
  return SYMBOLS[Math.floor(Math.random() * SYMBOLS.length)];
}

export default function Slot() {
  const [reels, setReels] = useState(["?", "?", "?"]);
  const [spinning, setSpinning] = useState(false);
  const [result, setResult] = useState(null);
  const [coins, setCoins] = useState(10);

  const spin = () => {
    if (spinning || coins < 1) return;
    setCoins((c) => c - 1);
    setSpinning(true);
    setResult(null);
    setReels(["?", "?", "?"]);

    const duration = 1200;
    const interval = 80;
    let elapsed = 0;
    const t = setInterval(() => {
      elapsed += interval;
      setReels([randSym(), randSym(), randSym()]);
      if (elapsed >= duration) {
        clearInterval(t);
        const final = [randSym(), randSym(), randSym()];
        setReels(final);
        setSpinning(false);
        const a = final[0];
        const b = final[1];
        const c = final[2];
        let win = 0;
        if (a === b && b === c) win = PAY.same3;
        else if (a === b || b === c || a === c) win = PAY.same2;
        setResult(win > 0 ? `+${win}コイン！` : "はずれ");
        setCoins((co) => co + win);
      }
    }, interval);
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
        background: "linear-gradient(180deg, #422006 0%, #1c1917 100%)",
        color: "#fef3c7",
        fontFamily: "system-ui, sans-serif",
      }}
    >
      <div style={{ fontSize: 18, marginBottom: 16 }}>🪙 {coins} コイン</div>
      <div
        style={{
          display: "flex",
          gap: 8,
          marginBottom: 20,
          fontSize: 48,
          padding: "20px 24px",
          background: "rgba(0,0,0,0.4)",
          borderRadius: 16,
          border: "2px solid rgba(254,243,199,0.3)",
        }}
      >
        {reels.map((s, i) => (
          <span key={i} style={{ minWidth: 56, textAlign: "center" }}>
            {s}
          </span>
        ))}
      </div>
      {result && (
        <div
          style={{
            fontSize: 20,
            marginBottom: 12,
            color: result === "はずれ" ? "#a8a29e" : "#fcd34d",
          }}
        >
          {result}
        </div>
      )}
      <button
        onClick={spin}
        disabled={spinning || coins < 1}
        style={{
          padding: "16px 48px",
          fontSize: 18,
          fontWeight: 700,
          borderRadius: 12,
          border: "none",
          background: spinning || coins < 1 ? "#444" : "#f59e0b",
          color: spinning || coins < 1 ? "#888" : "#1c1917",
          cursor: spinning || coins < 1 ? "not-allowed" : "pointer",
        }}
      >
        {spinning ? "まわしてる…" : "1コインでまわす"}
      </button>
      <div style={{ fontSize: 12, opacity: 0.7, marginTop: 20 }}>
        3つ揃う +5 / 2つ揃う +1
      </div>
    </div>
  );
}
