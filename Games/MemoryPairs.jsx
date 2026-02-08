import React, { useState, useRef, useEffect, useCallback } from "react";

const EMOJIS = [
  "🐶", "🐱", "🐼", "🐸", "🦊", "🐻", "🐰", "🐯",
  "🐵", "🐔", "🐧", "🐦", "🦉", "🐌", "🦋", "🐙",
  "🦀", "🐢",
];
const MAX_LEVEL = 6;
const CARDS_PER_LEVEL = 6;
const NORMAL_MEMORY = 5;

function getCardCount(level) {
  return level * CARDS_PER_LEVEL;
}
function getPairCount(level) {
  return (level * CARDS_PER_LEVEL) / 2;
}
function getGridCols(level) {
  return [2, 3, 3, 4, 5, 6][level - 1];
}

function shuffle(a) {
  const out = [...a];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function getRandomTwo(cards) {
  const available = cards.filter((c) => !c.done && !c.flipped).map((c) => c.id);
  if (available.length < 2) return [null, null];
  const i = Math.floor(Math.random() * available.length);
  let j = Math.floor(Math.random() * available.length);
  while (j === i) j = Math.floor(Math.random() * available.length);
  return [available[i], available[j]];
}

function computerPick(cards, difficulty, strongMemory, normalMemory) {
  const available = cards.filter((c) => !c.done && !c.flipped);
  if (available.length < 2) return [null, null];

  if (difficulty === "strong" && strongMemory.size >= 2) {
    const byEmoji = {};
    for (const [id, emoji] of strongMemory) {
      const card = cards.find((c) => c.id === id);
      if (card?.done) continue;
      if (!byEmoji[emoji]) byEmoji[emoji] = [];
      byEmoji[emoji].push(id);
    }
    for (const emoji of Object.keys(byEmoji)) {
      if (byEmoji[emoji].length >= 2) {
        return [byEmoji[emoji][0], byEmoji[emoji][1]];
      }
    }
  }

  if (difficulty === "normal" && normalMemory.length >= 2) {
    const byEmoji = {};
    for (const { id, emoji } of normalMemory) {
      const card = cards.find((c) => c.id === id);
      if (card?.done) continue;
      if (!byEmoji[emoji]) byEmoji[emoji] = [];
      byEmoji[emoji].push(id);
    }
    for (const emoji of Object.keys(byEmoji)) {
      if (byEmoji[emoji].length >= 2) {
        return [byEmoji[emoji][0], byEmoji[emoji][1]];
      }
    }
  }

  return getRandomTwo(cards);
}

export default function MemoryPairs() {
  const [state, setState] = useState("select");
  const [difficulty, setDifficulty] = useState(null);
  const [level, setLevel] = useState(1);
  const [totalPlayerPairs, setTotalPlayerPairs] = useState(0);
  const [totalComputerPairs, setTotalComputerPairs] = useState(0);
  const [cards, setCards] = useState([]);
  const [open, setOpen] = useState([]);
  const [turn, setTurn] = useState("player");
  const [playerPairs, setPlayerPairs] = useState(0);
  const [computerPairs, setComputerPairs] = useState(0);
  const strongMemoryRef = useRef(new Map());
  const normalMemoryRef = useRef([]);
  const computerTurnTimeoutRef = useRef(null);
  const cardsRef = useRef(cards);
  const levelRef = useRef(1);
  const playerPairsRef = useRef(0);
  const computerPairsRef = useRef(0);
  cardsRef.current = cards;
  levelRef.current = level;
  playerPairsRef.current = playerPairs;
  computerPairsRef.current = computerPairs;

  const startLevel = useCallback((lvl) => {
    const pairCount = getPairCount(lvl);
    const emojis = EMOJIS.slice(0, pairCount).flatMap((e) => [e, e]);
    setCards(
      shuffle(emojis).map((emoji, id) => ({
        id,
        emoji,
        flipped: false,
        done: false,
        pairOwner: null,
      }))
    );
    setOpen([]);
    setTurn("player");
    setPlayerPairs(0);
    setComputerPairs(0);
    strongMemoryRef.current = new Map();
    normalMemoryRef.current = [];
  }, []);

  const initGame = useCallback((diff) => {
    setLevel(1);
    setTotalPlayerPairs(0);
    setTotalComputerPairs(0);
    setDifficulty(diff);
    setState("play");
    startLevel(1);
  }, [startLevel]);

  const addToMemory = useCallback((id, emoji) => {
    strongMemoryRef.current.set(id, emoji);
    normalMemoryRef.current = [...normalMemoryRef.current, { id, emoji }].slice(-NORMAL_MEMORY);
  }, []);

  const onLevelComplete = useCallback((levelPlayerPairs, levelComputerPairs) => {
    if (levelPlayerPairs > levelComputerPairs) {
      setTotalPlayerPairs((t) => t + levelPlayerPairs);
      setTotalComputerPairs((t) => t + levelComputerPairs);
      setLevel((l) => {
        if (l >= MAX_LEVEL) {
          setTimeout(() => setState("result"), 500);
          return l;
        }
        startLevel(l + 1);
        return l + 1;
      });
    } else {
      setLevel(1);
      setTotalPlayerPairs(0);
      setTotalComputerPairs(0);
      setTimeout(() => startLevel(1), 400);
    }
  }, [startLevel]);

  useEffect(() => {
    if (state !== "play" || turn !== "computer" || !difficulty) return;

    const runComputerTurn = () => {
      const currentCards = cardsRef.current;
      const [id1, id2] = computerPick(
        currentCards,
        difficulty,
        strongMemoryRef.current,
        normalMemoryRef.current
      );
      if (id1 == null || id2 == null) return;

      const card1 = currentCards.find((c) => c.id === id1);
      const card2 = currentCards.find((c) => c.id === id2);
      addToMemory(id1, card1.emoji);
      addToMemory(id2, card2.emoji);

      setCards((prev) =>
        prev.map((c) =>
          c.id === id1 || c.id === id2 ? { ...c, flipped: true } : c
        )
      );
      setOpen([id1, id2]);

      setTimeout(() => {
        const match = card1.emoji === card2.emoji;
        if (match) {
          setComputerPairs((p) => p + 1);
          setCards((prev) => {
            const next = prev.map((c) =>
              c.id === id1 || c.id === id2
                ? { ...c, done: true, pairOwner: "computer" }
                : c
            );
            const allDone = next.every((c) => c.done);
            if (allDone) {
              setTimeout(() => onLevelComplete(playerPairsRef.current, computerPairsRef.current + 1), 500);
            }
            return next;
          });
          setOpen([]);
          setTimeout(() => {
            if (!cardsRef.current.every((c) => c.done)) {
              computerTurnTimeoutRef.current = setTimeout(runComputerTurn, 400);
            }
          }, 600);
        } else {
          setTimeout(() => {
            setCards((prev) =>
              prev.map((c) =>
                c.id === id1 || c.id === id2 ? { ...c, flipped: false } : c
              )
            );
            setOpen([]);
            setTurn("player");
          }, 700);
        }
      }, 800);
    };

    const t = setTimeout(runComputerTurn, 500);
    return () => {
      clearTimeout(t);
      if (computerTurnTimeoutRef.current) clearTimeout(computerTurnTimeoutRef.current);
    };
  }, [state, turn, difficulty, addToMemory, onLevelComplete]);

  const handleTap = (id) => {
    if (state !== "play" || turn !== "player") return;
    const card = cards.find((c) => c.id === id);
    if (!card || card.flipped || card.done || open.length >= 2) return;

    setCards((prev) =>
      prev.map((c) => (c.id === id ? { ...c, flipped: true } : c))
    );
    const nextOpen = [...open, id];

    if (nextOpen.length === 2) {
      const [id1, id2] = nextOpen;
      const c1 = cards.find((c) => c.id === id1);
      const c2 = cards.find((c) => c.id === id2);
      const emoji1 = c1.emoji;
      const emoji2 = c2.emoji;
      addToMemory(id1, emoji1);
      addToMemory(id2, emoji2);

      if (emoji1 === emoji2) {
        setPlayerPairs((p) => p + 1);
        setOpen([]);
        setCards((prev) => {
          const next = prev.map((c) =>
            c.id === id1 || c.id === id2 ? { ...c, done: true, pairOwner: "player" } : c
          );
          const allDone = next.every((c) => c.done);
          if (allDone) setTimeout(() => onLevelComplete(playerPairs + 1, computerPairs), 500);
          return next;
        });
      } else {
        setOpen(nextOpen);
        setTimeout(() => {
          setCards((prev) =>
            prev.map((c) =>
              c.id === id1 || c.id === id2 ? { ...c, flipped: false } : c
            )
          );
          setOpen([]);
          setTurn("computer");
        }, 700);
      }
    } else {
      setOpen(nextOpen);
    }
  };

  if (state === "select") {
    return (
      <div
        style={{
          minHeight: "100vh",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          background: "linear-gradient(180deg, #1e3a5f 0%, #0d1b2a 100%)",
          color: "#e0e0e0",
          fontFamily: "system-ui, sans-serif",
          padding: 20,
        }}
      >
        <div style={{ fontSize: 22, marginBottom: 8 }}>神経衰弱</div>
        <div style={{ fontSize: 14, opacity: 0.8, marginBottom: 24 }}>6枚→12枚→…→最大36枚。コンピューターに勝とう</div>
        <div style={{ fontSize: 16, marginBottom: 12 }}>強さを選んでね</div>
        {["weak", "normal", "strong"].map((d) => (
          <button
            key={d}
            onClick={() => initGame(d)}
            style={{
              marginTop: 10,
              padding: "14px 32px",
              fontSize: 18,
              borderRadius: 12,
              border: "1px solid rgba(255,255,255,0.3)",
              background: "rgba(255,255,255,0.1)",
              color: "#fff",
              cursor: "pointer",
              width: "100%",
              maxWidth: 240,
            }}
          >
            {d === "weak" && "よわい"}
            {d === "normal" && "普通"}
            {d === "strong" && "つよい"}
          </button>
        ))}
      </div>
    );
  }

  if (state === "result") {
    const win = playerPairs > computerPairs;
    const draw = playerPairs === computerPairs;
    return (
      <div
        style={{
          minHeight: "100vh",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          background: "linear-gradient(180deg, #1e3a5f 0%, #0d1b2a 100%)",
          color: "#e0e0e0",
          fontFamily: "system-ui, sans-serif",
        }}
      >
        <div style={{ fontSize: 24 }}>
          {win && "あなたの勝ち！"}
          {draw && "引き分け"}
          {!win && !draw && "コンピューターの勝ち"}
        </div>
        <div style={{ fontSize: 18, marginTop: 12 }}>
          あなた {totalPlayerPairs} - {totalComputerPairs} コンピューター
        </div>
        <button
          onClick={() => setState("select")}
          style={{
            marginTop: 24,
            padding: "12px 24px",
            fontSize: 16,
            borderRadius: 12,
            border: "1px solid rgba(255,255,255,0.3)",
            background: "rgba(255,255,255,0.1)",
            color: "#fff",
            cursor: "pointer",
          }}
        >
          つぎへ
        </button>
      </div>
    );
  }

  return (
    <div
      style={{
        minHeight: "100vh",
        padding: 16,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        background: "linear-gradient(180deg, #1e3a5f 0%, #0d1b2a 100%)",
        color: "#e0e0e0",
        fontFamily: "system-ui, sans-serif",
      }}
    >
      <div style={{ fontSize: 14, marginBottom: 4 }}>
        レベル {level}（{getCardCount(level)}枚） — 合計 あなた {totalPlayerPairs} - {totalComputerPairs} コンピューター
      </div>
      <div style={{ fontSize: 13, opacity: 0.8, marginBottom: 8 }}>
        このレベル: あなた {playerPairs} - {computerPairs} コンピューター
      </div>
      <div
        style={{
          fontSize: 14,
          marginBottom: 12,
          fontWeight: turn === "player" ? 700 : 400,
          color: turn === "player" ? "#86efac" : "#94a3b8",
        }}
      >
        {turn === "player" ? "あなたのターン" : "コンピューターのターン…"}
      </div>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: `repeat(${getGridCols(level)}, 1fr)`,
          gap: 6,
          maxWidth: 320,
        }}
      >
        {cards.map((card) => (
          <button
            key={card.id}
            onClick={() => handleTap(card.id)}
            disabled={
              turn !== "player" ||
              card.flipped ||
              card.done ||
              (open.length === 2 && !open.includes(card.id))
            }
            style={{
              width: 48,
              height: 48,
              borderRadius: 8,
              border: "none",
              fontSize: 22,
              background: card.done
                ? card.pairOwner === "player"
                  ? "rgba(34,197,94,0.4)"
                  : "rgba(239,68,68,0.3)"
                : card.flipped
                ? "rgba(255,255,255,0.25)"
                : "rgba(255,255,255,0.1)",
              color: "#fff",
              cursor:
                turn === "player" && !card.done && !card.flipped && (open.length < 2 || open.includes(card.id))
                  ? "pointer"
                  : "default",
            }}
          >
            {card.flipped || card.done ? card.emoji : "?"}
          </button>
        ))}
      </div>
    </div>
  );
}
