import { useMemo, useState, useRef, useCallback, useEffect } from "react";

// Vite機能：Gamesフォルダ内の jsx を自動収集（サブフォルダも含む）
const modules = import.meta.glob("../Games/**/*.jsx", { eager: true });

function buildGameMap() {
  const entries = Object.entries(modules)
    .map(([path, mod]) => {
      const key = path
        .replace("../Games/", "")
        .replace(/\.jsx$/, ""); // 例: JustStop or folder/Game
      const Comp = mod?.default;
      return [key, Comp];
    })
    .filter(([, Comp]) => typeof Comp === "function"); // default export のみ採用
  return Object.fromEntries(entries);
}

const GAMES = buildGameMap();

// スワイプの閾値（画面の30%以上スワイプしないと切り替わらない）
const SWIPE_THRESHOLD_RATIO = 0.3;
const TRANSITION_MS = 300;

export default function DevGameRunner() {
  const keys = Object.keys(GAMES).sort();
  const currentIndexRef = useRef(0);
  const [gameKey, setGameKey] = useState(keys[0] ?? "");
  const [instance, setInstance] = useState(0);
  const [dragOffset, setDragOffset] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [viewportHeight, setViewportHeight] = useState(() =>
    typeof window !== "undefined" ? window.innerHeight : 600
  );
  const startYRef = useRef(0);

  // 現在のインデックスを更新
  useEffect(() => {
    const index = keys.indexOf(gameKey);
    if (index !== -1) {
      currentIndexRef.current = index;
    }
  }, [gameKey, keys]);

  const updateViewportHeight = useCallback(() => {
    setViewportHeight(window.innerHeight);
  }, []);

  useEffect(() => {
    updateViewportHeight();
    window.addEventListener("resize", updateViewportHeight);
    return () => window.removeEventListener("resize", updateViewportHeight);
  }, [updateViewportHeight]);

  const threshold = viewportHeight * SWIPE_THRESHOLD_RATIO;
  const maxIndex = keys.length - 1;
  const currentIndex = currentIndexRef.current;

  const clampDragOffset = useCallback(
    (raw) => {
      if (currentIndex <= 0 && raw > 0) return Math.min(raw, 0);
      if (currentIndex >= maxIndex && raw < 0) return Math.max(raw, 0);
      return raw;
    },
    [currentIndex, maxIndex]
  );

  const handlePointerStart = useCallback(
    (clientY) => {
      setIsDragging(true);
      startYRef.current = clientY;
      setDragOffset(0);
    },
    []
  );

  const handlePointerMove = useCallback(
    (clientY) => {
      if (!isDragging) return;
      const raw = clientY - startYRef.current;
      setDragOffset(clampDragOffset(raw));
    },
    [isDragging, clampDragOffset]
  );

  const handlePointerEnd = useCallback(() => {
    if (!isDragging) return;
    setIsDragging(false);

    const newIndex = currentIndexRef.current;
    if (dragOffset < -threshold && newIndex < maxIndex) {
      // 下にスワイプ：次のゲーム
      const nextIndex = newIndex + 1;
      currentIndexRef.current = nextIndex;
      setGameKey(keys[nextIndex]);
      setInstance((n) => n + 1);
    } else if (dragOffset > threshold && newIndex > 0) {
      // 上にスワイプ：前のゲーム
      const prevIndex = newIndex - 1;
      currentIndexRef.current = prevIndex;
      setGameKey(keys[prevIndex]);
      setInstance((n) => n + 1);
    }
    setDragOffset(0);
  }, [isDragging, dragOffset, threshold, maxIndex, keys]);

  useEffect(() => {
    if (!isDragging) return;
    const onMouseMove = (e) => handlePointerMove(e.clientY);
    const onMouseUp = () => handlePointerEnd();
    window.addEventListener("mousemove", onMouseMove, { passive: true });
    window.addEventListener("mouseup", onMouseUp);
    return () => {
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseup", onMouseUp);
    };
  }, [isDragging, handlePointerMove, handlePointerEnd]);

  const Game = useMemo(() => (gameKey ? GAMES[gameKey] : null), [gameKey]);

  if (!keys.length) {
    return (
      <div style={{ padding: 16 }}>
        Games/**/*.jsx が見つからないか、default export の React コンポーネントになっていません。
        <div style={{ marginTop: 8, opacity: 0.8 }}>
          例：<code>export default function MyGame() {"{...}"}</code>
        </div>
      </div>
    );
  }

  const translateY = dragOffset;

  return (
    <div style={styles.root}>
      <div style={styles.overlay}>
        <select
          value={gameKey}
          onChange={(e) => {
            const index = keys.indexOf(e.target.value);
            currentIndexRef.current = index;
            setGameKey(e.target.value);
            setInstance((n) => n + 1);
          }}
          style={styles.select}
        >
          {keys.map((k) => (
            <option key={k} value={k}>
              {k}
            </option>
          ))}
        </select>

        <button onClick={() => setInstance((n) => n + 1)} style={styles.button}>
          リスタート
        </button>

        <span style={styles.badge}>dev</span>
      </div>

      <div
        className={`swipe-container ${isDragging ? "is-dragging" : ""}`}
        style={{
          width: "100%",
          height: "100%",
          position: "relative",
          overflow: "hidden",
        }}
        onTouchStart={(e) => {
          e.preventDefault();
          handlePointerStart(e.touches[0].clientY);
        }}
        onTouchMove={(e) => {
          handlePointerMove(e.touches[0].clientY);
        }}
        onTouchEnd={(e) => {
          e.preventDefault();
          handlePointerEnd();
        }}
        onTouchCancel={(e) => {
          e.preventDefault();
          handlePointerEnd();
        }}
        onMouseDown={(e) => handlePointerStart(e.clientY)}
      >
        <div
          style={{
            width: "100%",
            height: "100%",
            transform: `translateY(${translateY}px)`,
            transition: isDragging ? "none" : `transform ${TRANSITION_MS}ms ease-out`,
          }}
        >
          {Game ? (
            <Game key={instance} />
          ) : (
            <div>Game not found: {gameKey}</div>
          )}
        </div>
      </div>
    </div>
  );
}

const styles = {
  // bodyがflexでも確実に全画面を覆うように fixed にする
  root: {
    position: "fixed",
    inset: 0,
    width: "100vw",
    height: "100vh",
    overflow: "hidden",
    background: "#000",
  },
  stage: { width: "100%", height: "100%" },
  overlay: {
    position: "absolute",
    top: 12,
    left: 12,
    display: "flex",
    gap: 8,
    alignItems: "center",
    zIndex: 10,
    background: "rgba(0,0,0,0.35)",
    padding: 8,
    borderRadius: 10,
    backdropFilter: "blur(6px)",
    color: "white",
  },
  select: { padding: "6px 8px" },
  button: { padding: "6px 10px", cursor: "pointer" },
  badge: { fontSize: 12, opacity: 0.85, marginLeft: 6 },
};
