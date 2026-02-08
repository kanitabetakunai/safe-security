import React, { useState, useRef, useEffect } from "react";

const BUTTONS = [
  { id: 0, color: "#dc2626" },
  { id: 1, color: "#16a34a" },
  { id: 2, color: "#2563eb" },
  { id: 3, color: "#ca8a04" },
];

const FLASH_MS = 400;
const GAP_MS = 300;

export default function Simon() {
  const [state, setState] = useState("ready");
  const [sequence, setSequence] = useState([]);
  const [playerIndex, setPlayerIndex] = useState(0);
  const [flashing, setFlashing] = useState(null);
  const [score, setScore] = useState(0);
  const indexRef = useRef(0);

  const addToSequence = () => {
    const next = BUTTONS[Math.floor(Math.random() * BUTTONS.length)].id;
    setSequence((s) => [...s, next]);
  };

  const playSequence = () => {
    indexRef.current = 0;
    const playOne = () => {
      if (indexRef.current >= sequence.length) {
        setFlashing(null);
        setPlayerIndex(0);
        return;
      }
      const id = sequence[indexRef.current];
      setFlashing(id);
      setTimeout(() => {
        setFlashing(null);
        indexRef.current += 1;
        setTimeout(playOne, GAP_MS);
      }, FLASH_MS);
    };
    playOne();
  };

  const start = () => {
    setSequence([]);
    setScore(0);
    addToSequence();
    setState("playing");
  };

  useEffect(() => {
    if (state !== "playing" || sequence.length === 0) return;
    if (playerIndex > 0) return;
    const t = setTimeout(playSequence, 500);
    return () => clearTimeout(t);
  }, [state, sequence]);

  const press = (id) => {
    if (state !== "playing" || flashing !== null) return;
    const expected = sequence[playerIndex];
    if (id !== expected) {
      setState("over");
      return;
    }
    const next = playerIndex + 1;
    if (next >= sequence.length) {
      setScore(sequence.length);
      addToSequence();
      setPlayerIndex(0);
    } else {
      setPlayerIndex(next);
    }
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
          background: "#1e293b",
          color: "#e2e8f0",
          fontFamily: "system-ui, sans-serif",
          cursor: "pointer",
        }}
      >
        <div style={{ fontSize: 20 }}>シモン says</div>
        <div style={{ fontSize: 14, opacity: 0.8, marginTop: 10 }}>光った順にタップ</div>
        <div style={{ fontSize: 13, marginTop: 24 }}>タップしてスタート</div>
      </div>
    );
  }

  if (state === "over") {
    return (
      <div
        onClick={start}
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
        <div style={{ fontSize: 22, color: "#f87171" }}>まちがい！</div>
        <div style={{ fontSize: 18, marginTop: 8 }}>スコア: {score}</div>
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
        padding: 20,
        background: "#1e293b",
        color: "#e2e8f0",
        fontFamily: "system-ui, sans-serif",
      }}
    >
      <div style={{ fontSize: 16, marginBottom: 20 }}>スコア: {score}</div>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "1fr 1fr",
          gap: 12,
          width: 200,
        }}
      >
        {BUTTONS.map((b) => (
          <button
            key={b.id}
            onClick={() => press(b.id)}
            disabled={flashing !== null}
            style={{
              width: 90,
              height: 90,
              borderRadius: 12,
              border: "none",
              background: flashing === b.id ? "#f8fafc" : b.color,
              opacity: flashing === b.id ? 1 : 0.85,
              cursor: flashing !== null ? "default" : "pointer",
            }}
          />
        ))}
      </div>
    </div>
  );
}
