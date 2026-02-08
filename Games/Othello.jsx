import React, { useState, useRef, useEffect, useCallback } from "react";

const N = 8;
const BLACK = 1;
const WHITE = 2;
const DIRS = [
  [-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1],
];

function createBoard() {
  const b = Array(N).fill(null).map(() => Array(N).fill(0));
  b[3][3] = b[4][4] = WHITE;
  b[3][4] = b[4][3] = BLACK;
  return b;
}

function cloneBoard(board) {
  return board.map((row) => [...row]);
}

function getFlipsInDir(board, r, c, dr, dc, color) {
  const opp = color === BLACK ? WHITE : BLACK;
  const line = [];
  let i = r + dr, j = c + dc;
  while (i >= 0 && i < N && j >= 0 && j < N && board[i][j] === opp) {
    line.push([i, j]);
    i += dr;
    j += dc;
  }
  if (i >= 0 && i < N && j >= 0 && j < N && board[i][j] === color && line.length > 0) {
    return line;
  }
  return [];
}

function getValidMoves(board, color) {
  const moves = [];
  for (let r = 0; r < N; r++) {
    for (let c = 0; c < N; c++) {
      if (board[r][c] !== 0) continue;
      let canFlip = false;
      for (const [dr, dc] of DIRS) {
        if (getFlipsInDir(board, r, c, dr, dc, color).length > 0) {
          canFlip = true;
          break;
        }
      }
      if (canFlip) moves.push([r, c]);
    }
  }
  return moves;
}

function makeMove(board, r, c, color) {
  const next = cloneBoard(board);
  next[r][c] = color;
  for (const [dr, dc] of DIRS) {
    const toFlip = getFlipsInDir(next, r, c, dr, dc, color);
    for (const [fr, fc] of toFlip) next[fr][fc] = color;
  }
  return next;
}

function countPieces(board, color) {
  let n = 0;
  for (let r = 0; r < N; r++)
    for (let c = 0; c < N; c++)
      if (board[r][c] === color) n++;
  return n;
}

const CORNER = 25;
const EDGE = 5;

function evalBoard(board, forColor) {
  let score = 0;
  const opp = forColor === BLACK ? WHITE : BLACK;
  for (let r = 0; r < N; r++) {
    for (let c = 0; c < N; c++) {
      const v = board[r][c];
      if (v === 0) continue;
      const isCorner = (r === 0 || r === N - 1) && (c === 0 || c === N - 1);
      const isEdge = r === 0 || r === N - 1 || c === 0 || c === N - 1;
      let w = 1;
      if (isCorner) w = CORNER;
      else if (isEdge) w = EDGE;
      score += v === forColor ? w : -w;
    }
  }
  const mobility = getValidMoves(board, forColor).length - getValidMoves(board, opp).length;
  return score + mobility * 2;
}

function computerMove(board, color, difficulty) {
  const moves = getValidMoves(board, color);
  if (moves.length === 0) return null;

  if (difficulty === "weak") {
    return moves[Math.floor(Math.random() * moves.length)];
  }

  if (difficulty === "normal") {
    let best = moves[0];
    let bestFlips = -1;
    for (const [r, c] of moves) {
      const next = makeMove(board, r, c, color);
      const flips = countPieces(next, color) - countPieces(board, color) - 1;
      if (flips > bestFlips) {
        bestFlips = flips;
        best = [r, c];
      }
    }
    return best;
  }

  const opp = color === BLACK ? WHITE : BLACK;
  let bestMove = moves[0];
  let bestScore = -1e9;

  function minimax(b, depth, isMax, alpha, beta) {
    const mover = isMax ? color : opp;
    const movesHere = getValidMoves(b, mover);
    if (depth === 0 || movesHere.length === 0) {
      const pass = getValidMoves(b, isMax ? opp : color);
      if (movesHere.length === 0 && pass.length === 0) {
        const myC = countPieces(b, color);
        const opC = countPieces(b, opp);
        return myC > opC ? 1000 : myC < opC ? -1000 : 0;
      }
      return evalBoard(b, color);
    }
    if (movesHere.length === 0) return minimax(b, depth - 1, !isMax, alpha, beta);
    if (isMax) {
      let v = -1e9;
      for (const [r, c] of movesHere) {
        const next = makeMove(b, r, c, mover);
        v = Math.max(v, minimax(next, depth - 1, false, alpha, beta));
        alpha = Math.max(alpha, v);
        if (beta <= alpha) break;
      }
      return v;
    } else {
      let v = 1e9;
      for (const [r, c] of movesHere) {
        const next = makeMove(b, r, c, mover);
        v = Math.min(v, minimax(next, depth - 1, true, alpha, beta));
        beta = Math.min(beta, v);
        if (beta <= alpha) break;
      }
      return v;
    }
  }

  const depth = 4;
  for (const [r, c] of moves) {
    const next = makeMove(board, r, c, color);
    const score = minimax(next, depth - 1, false, -1e9, 1e9);
    if (score > bestScore) {
      bestScore = score;
      bestMove = [r, c];
    }
  }
  return bestMove;
}

export default function Othello() {
  const [state, setState] = useState("select");
  const [difficulty, setDifficulty] = useState(null);
  const [board, setBoard] = useState(createBoard);
  const [turn, setTurn] = useState(BLACK);
  const [lastPass, setLastPass] = useState(false);
  const [gameOver, setGameOver] = useState(false);
  const [winner, setWinner] = useState(null);
  const thinkingRef = useRef(false);

  const blackMoves = getValidMoves(board, BLACK);
  const whiteMoves = getValidMoves(board, WHITE);
  const isPlayerTurn = turn === BLACK;
  const canMove = isPlayerTurn ? blackMoves.length > 0 : whiteMoves.length > 0;

  useEffect(() => {
    if (state !== "play" || turn !== WHITE || thinkingRef.current || gameOver) return;
    if (whiteMoves.length === 0) {
      if (lastPass) {
        setGameOver(true);
        const b = countPieces(board, BLACK);
        const w = countPieces(board, WHITE);
        setWinner(b > w ? BLACK : b < w ? WHITE : null);
      } else {
        setLastPass(true);
        setTurn(BLACK);
      }
      return;
    }
    setLastPass(false);
    thinkingRef.current = true;
    const t = setTimeout(() => {
      const move = computerMove(board, WHITE, difficulty);
      if (move) {
        setBoard((b) => makeMove(b, move[0], move[1], WHITE));
        setTurn(BLACK);
      }
      thinkingRef.current = false;
    }, 400);
    return () => clearTimeout(t);
  }, [state, turn, board, difficulty, whiteMoves.length, lastPass, gameOver]);

  useEffect(() => {
    if (gameOver) return;
    if (blackMoves.length === 0 && whiteMoves.length === 0) {
      setGameOver(true);
      const b = countPieces(board, BLACK);
      const w = countPieces(board, WHITE);
      setWinner(b > w ? BLACK : b < w ? WHITE : null);
    } else if (isPlayerTurn && blackMoves.length === 0 && lastPass) {
      setGameOver(true);
      const b = countPieces(board, BLACK);
      const w = countPieces(board, WHITE);
      setWinner(b > w ? BLACK : b < w ? WHITE : null);
    }
  }, [gameOver, isPlayerTurn, blackMoves.length, whiteMoves.length, lastPass, board]);

  const play = useCallback((r, c) => {
    if (state !== "play" || turn !== BLACK || gameOver) return;
    const moves = getValidMoves(board, BLACK);
    if (!moves.some(([mr, mc]) => mr === r && mc === c)) return;
    setLastPass(false);
    setBoard((b) => makeMove(b, r, c, BLACK));
    setTurn(WHITE);
  }, [state, turn, board, gameOver]);

  const pass = useCallback(() => {
    if (state !== "play" || turn !== BLACK || blackMoves.length > 0 || gameOver) return;
    if (lastPass) {
      setGameOver(true);
      const b = countPieces(board, BLACK);
      const w = countPieces(board, WHITE);
      setWinner(b > w ? BLACK : b < w ? WHITE : null);
    } else {
      setLastPass(true);
      setTurn(WHITE);
    }
  }, [state, turn, blackMoves.length, lastPass, gameOver, board]);

  const start = useCallback((diff) => {
    setBoard(createBoard());
    setTurn(BLACK);
    setLastPass(false);
    setGameOver(false);
    setWinner(null);
    setDifficulty(diff);
    setState("play");
  }, []);

  if (state === "select") {
    return (
      <div
        style={{
          minHeight: "100vh",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          background: "linear-gradient(180deg, #14532d 0%, #052e16 100%)",
          color: "#e2e8f0",
          fontFamily: "system-ui, sans-serif",
          padding: 20,
        }}
      >
        <div style={{ fontSize: 26, marginBottom: 8 }}>オセロ</div>
        <div style={{ fontSize: 14, opacity: 0.9, marginBottom: 24 }}>あなた（黒） vs コンピューター（白）</div>
        <div style={{ fontSize: 16, marginBottom: 12 }}>強さを選んでね</div>
        {["weak", "normal", "strong"].map((d) => (
          <button
            key={d}
            onClick={() => start(d)}
            style={{
              marginTop: 10,
              padding: "14px 32px",
              fontSize: 18,
              borderRadius: 12,
              border: "2px solid rgba(255,255,255,0.3)",
              background: "rgba(255,255,255,0.1)",
              color: "#fff",
              cursor: "pointer",
              width: "100%",
              maxWidth: 200,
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

  if (gameOver && winner !== null) {
    const blackCount = countPieces(board, BLACK);
    const whiteCount = countPieces(board, WHITE);
    return (
      <div
        onClick={() => setState("select")}
        style={{
          minHeight: "100vh",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          background: "linear-gradient(180deg, #14532d 0%, #052e16 100%)",
          color: "#e2e8f0",
          fontFamily: "system-ui, sans-serif",
          cursor: "pointer",
        }}
      >
        <div style={{ fontSize: 24 }}>
          {winner === BLACK ? "あなたの勝ち！" : "コンピューターの勝ち"}
        </div>
        <div style={{ fontSize: 18, marginTop: 12 }}>
          黒 {blackCount} - {whiteCount} 白
        </div>
        <div style={{ fontSize: 13, marginTop: 24 }}>タップしてもう一度</div>
      </div>
    );
  }

  if (gameOver && winner === null) {
    return (
      <div
        onClick={() => setState("select")}
        style={{
          minHeight: "100vh",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          background: "linear-gradient(180deg, #14532d 0%, #052e16 100%)",
          color: "#e2e8f0",
          fontFamily: "system-ui, sans-serif",
          cursor: "pointer",
        }}
      >
        <div style={{ fontSize: 24 }}>引き分け</div>
        <div style={{ fontSize: 13, marginTop: 24 }}>タップしてもう一度</div>
      </div>
    );
  }

  const cellSize = Math.min(36, Math.floor((typeof window !== "undefined" ? window.innerWidth : 360) / N) - 4);

  return (
    <div
      style={{
        minHeight: "100vh",
        padding: 16,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        background: "linear-gradient(180deg, #14532d 0%, #052e16 100%)",
        color: "#e2e8f0",
        fontFamily: "system-ui, sans-serif",
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", width: N * (cellSize + 4), marginBottom: 12 }}>
        <span>あなた（黒）</span>
        <span>{turn === BLACK ? (canMove ? "あなたの番" : "パス") : "コンピューター考え中…"}</span>
      </div>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: `repeat(${N}, ${cellSize + 4}px)`,
          gridTemplateRows: `repeat(${N}, ${cellSize + 4}px)`,
          gap: 3,
          background: "#14532d",
          padding: 6,
          borderRadius: 8,
          border: "4px solid #052e16",
        }}
      >
        {board.map((row, r) =>
          row.map((cell, c) => {
            const isValid = isPlayerTurn && blackMoves.some(([mr, mc]) => mr === r && mc === c);
            return (
              <button
                key={`${r}-${c}`}
                onClick={() => play(r, c)}
                disabled={!isValid || turn !== BLACK}
                style={{
                  width: cellSize + 4,
                  height: cellSize + 4,
                  padding: 0,
                  borderRadius: 2,
                  border: "none",
                  background: isValid ? "rgba(34,197,94,0.5)" : "#166534",
                  boxShadow: "inset 0 0 0 1px rgba(0,0,0,0.25)",
                  cursor: isValid ? "pointer" : "default",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <div
                  style={{
                    width: cellSize,
                    height: cellSize,
                    borderRadius: "50%",
                    background: cell === BLACK ? "#1f2937" : cell === WHITE ? "#f5f5f5" : "transparent",
                    boxShadow: cell ? "0 2px 4px rgba(0,0,0,0.3)" : "none",
                  }}
                />
              </button>
            );
          })
        )}
      </div>
      {isPlayerTurn && blackMoves.length === 0 && whiteMoves.length > 0 && (
        <button
          onClick={pass}
          style={{
            marginTop: 16,
            padding: "12px 24px",
            fontSize: 16,
            borderRadius: 8,
            border: "2px solid rgba(255,255,255,0.3)",
            background: "rgba(255,255,255,0.15)",
            color: "#fff",
            cursor: "pointer",
          }}
        >
          パス
        </button>
      )}
      <div style={{ marginTop: 12, fontSize: 14 }}>
        黒 {countPieces(board, BLACK)} - {countPieces(board, WHITE)} 白
      </div>
    </div>
  );
}
