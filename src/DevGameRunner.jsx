import { useMemo, useState } from "react";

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

export default function DevGameRunner() {
  const keys = Object.keys(GAMES).sort();
  const [gameKey, setGameKey] = useState(keys[0] ?? "");
  const [instance, setInstance] = useState(0);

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

  return (
    <div style={styles.root}>
      <div style={styles.overlay}>
        <select
          value={gameKey}
          onChange={(e) => {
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

      <div style={styles.stage}>
        {Game ? <Game key={instance} /> : <div>Game not found: {gameKey}</div>}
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
