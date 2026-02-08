import React, { useState, useEffect, useRef } from 'react';

export default function StackBlockGame() {
  const [blocks, setBlocks] = useState([]);
  const [currentBlock, setCurrentBlock] = useState(null);
  const [gameState, setGameState] = useState('ready'); // ready, playing, gameover, clear
  const [direction, setDirection] = useState(1);
  const animationRef = useRef(null);
  const lastTimeRef = useRef(0);

  const BLOCK_HEIGHT = 40;
  const INITIAL_WIDTH = 200;
  const BASE_MOVE_SPEED = 200; // px per second
  const MOVE_RANGE = 300;
  const TARGET_BLOCKS = 20;

  // ビープ音を鳴らす関数
  const playSound = (frequency, duration = 100, type = 'square') => {
    try {
      const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      const oscillator = audioCtx.createOscillator();
      const gainNode = audioCtx.createGain();
      
      oscillator.connect(gainNode);
      gainNode.connect(audioCtx.destination);
      
      oscillator.frequency.value = frequency;
      oscillator.type = type;
      
      gainNode.gain.setValueAtTime(0.3, audioCtx.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + duration / 1000);
      
      oscillator.start();
      oscillator.stop(audioCtx.currentTime + duration / 1000);
    } catch (e) {
      // 音が鳴らせない環境では無視
      console.log('Audio not supported');
    }
  };

  // ゲーム開始
  const startGame = () => {
    // 開始音（低音→高音）
    playSound(400, 80);
    setTimeout(() => playSound(600, 100), 80);
    
    // 土台ブロック
    const baseBlock = {
      x: 0,
      y: 0,
      width: INITIAL_WIDTH,
      color: '#666',
    };
    
    setBlocks([baseBlock]);
    setGameState('playing');
    setDirection(1);
    
    // 最初の移動ブロック生成
    spawnNewBlock([baseBlock], 1);
  };

  // 新しいブロック生成
  const spawnNewBlock = (currentBlocks, dir) => {
    const lastBlock = currentBlocks[currentBlocks.length - 1];
    const newBlock = {
      x: -MOVE_RANGE,
      y: currentBlocks.length * BLOCK_HEIGHT,
      width: lastBlock.width,
      color: getRandomColor(),
      isMoving: true,
    };
    
    setCurrentBlock(newBlock);
    setDirection(dir);
  };

  // アニメーションループ
  useEffect(() => {
    if (gameState !== 'playing' || !currentBlock) return;

    const animate = (timestamp) => {
      if (!lastTimeRef.current) lastTimeRef.current = timestamp;
      const deltaTime = (timestamp - lastTimeRef.current) / 1000;
      lastTimeRef.current = timestamp;

      setCurrentBlock(prev => {
        if (!prev || !prev.isMoving) return prev;

        // 段数に応じてスピードアップ（1段ごとに10%速くなる）
        const speedMultiplier = 1 + (blocks.length - 1) * 0.1;
        const currentSpeed = BASE_MOVE_SPEED * speedMultiplier;

        let newX = prev.x + direction * currentSpeed * deltaTime;

        // 範囲チェックして反転
        if (newX > MOVE_RANGE || newX < -MOVE_RANGE) {
          setDirection(d => -d);
          newX = newX > MOVE_RANGE ? MOVE_RANGE : -MOVE_RANGE;
        }

        return { ...prev, x: newX };
      });

      animationRef.current = requestAnimationFrame(animate);
    };

    animationRef.current = requestAnimationFrame(animate);

    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
    };
  }, [gameState, currentBlock, direction, blocks.length]);

  // タップでブロックを固定
  const handleTap = () => {
    if (gameState !== 'playing' || !currentBlock || !currentBlock.isMoving) return;

    const lastBlock = blocks[blocks.length - 1];
    const currentX = currentBlock.x;
    const lastX = lastBlock.x;
    
    // 重なり部分を計算
    const currentLeft = currentX - currentBlock.width / 2;
    const currentRight = currentX + currentBlock.width / 2;
    const lastLeft = lastX - lastBlock.width / 2;
    const lastRight = lastX + lastBlock.width / 2;

    const overlapLeft = Math.max(currentLeft, lastLeft);
    const overlapRight = Math.min(currentRight, lastRight);
    const overlapWidth = overlapRight - overlapLeft;

    // 重なりがない or ほぼない場合はゲームオーバー
    if (overlapWidth <= 20) {
      // ゲームオーバー音（低音ブザー）
      playSound(150, 300);
      
      setGameState('gameover');
      setCurrentBlock({ ...currentBlock, isMoving: false });
      return;
    }

    // 段数に応じた音階（ド・レ・ミ・ファ...と上がっていく）
    const baseFreq = 523; // ド（C5）
    const scale = [0, 2, 4, 5, 7, 9, 11, 12, 14, 16, 17, 19, 21, 23, 24, 26, 28, 29, 31, 33, 35]; // 全音階
    const noteIndex = Math.min(blocks.length - 1, scale.length - 1);
    const frequency = baseFreq * Math.pow(2, scale[noteIndex] / 12);
    playSound(frequency, 100);

    // 新しいブロックの位置とサイズ（瞬時に固定）
    const newX = (overlapLeft + overlapRight) / 2;
    const newWidth = overlapWidth;

    const fixedBlock = {
      x: newX,
      y: currentBlock.y,
      width: newWidth,
      color: currentBlock.color,
      isMoving: false,
    };

    const newBlocks = [...blocks, fixedBlock];
    setBlocks(newBlocks);
    setCurrentBlock(null);
    lastTimeRef.current = 0;

    // クリア判定
    if (newBlocks.length >= TARGET_BLOCKS + 1) { // +1は土台
      // クリア音（ファンファーレ風）
      setTimeout(() => playSound(659, 150), 0);
      setTimeout(() => playSound(784, 150), 150);
      setTimeout(() => playSound(1047, 300), 300);
      
      setGameState('clear');
      return;
    }

    // 次のブロック生成（即座に）
    setTimeout(() => {
      spawnNewBlock(newBlocks, direction);
    }, 200);
  };

  // リトライ
  const handleRetry = () => {
    setBlocks([]);
    setCurrentBlock(null);
    lastTimeRef.current = 0;
    setGameState('ready');
  };

  // ランダムカラー
  const getRandomColor = () => {
    const colors = [
      '#FF6B6B', '#4ECDC4', '#45B7D1', '#FFA07A',
      '#98D8C8', '#F7B731', '#5F27CD', '#00D2FF',
      '#FF6348', '#2ECC71', '#3498DB', '#9B59B6',
    ];
    return colors[Math.floor(Math.random() * colors.length)];
  };

  // スコア計算
  const getScore = () => {
    return Math.max(0, blocks.length - 1);
  };

  return (
    <div style={styles.container} onClick={handleTap}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Poppins:wght@700;900&family=JetBrains+Mono:wght@700&display=swap');
        
        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(20px); }
          to { opacity: 1; transform: translateY(0); }
        }
        
        @keyframes bounce {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-10px); }
        }
        
        @keyframes pulse {
          0%, 100% { transform: scale(1); }
          50% { transform: scale(1.05); }
        }
        
        @keyframes shake {
          0%, 100% { transform: translateX(0); }
          25% { transform: translateX(-5px); }
          75% { transform: translateX(5px); }
        }
        
        * {
          margin: 0;
          padding: 0;
          box-sizing: border-box;
          -webkit-tap-highlight-color: transparent;
          user-select: none;
        }
      `}</style>

      {/* 背景 */}
      <div style={styles.background}>
        <div style={styles.gridLine1}></div>
        <div style={styles.gridLine2}></div>
      </div>

      {/* ヘッダー */}
      <div style={styles.header}>
        <div style={styles.logo}>STACK BLOCK</div>
        <div style={styles.scoreBoard}>
          {getScore()} / {TARGET_BLOCKS}
        </div>
      </div>

      {/* ゲーム画面 */}
      <div style={styles.gameArea}>
        <div style={styles.blockContainer}>
          {/* 配置済みブロック */}
          {blocks.map((block, index) => (
            <div
              key={index}
              style={{
                ...styles.block,
                left: `calc(50% + ${block.x}px)`,
                bottom: `${block.y}px`,
                width: `${block.width}px`,
                backgroundColor: block.color,
                transform: 'translateX(-50%)',
              }}
            />
          ))}

          {/* 移動中のブロック */}
          {currentBlock && (
            <div
              style={{
                ...styles.block,
                left: `calc(50% + ${currentBlock.x}px)`,
                bottom: `${currentBlock.y}px`,
                width: `${currentBlock.width}px`,
                backgroundColor: currentBlock.color,
                transform: 'translateX(-50%)',
                boxShadow: '0 8px 20px rgba(0,0,0,0.3)',
              }}
            />
          )}
        </div>
      </div>

      {/* スタート画面 */}
      {gameState === 'ready' && (
        <div style={styles.overlay}>
          <div style={styles.overlayContent}>
            <h1 style={styles.title}>STACK BLOCK</h1>
            <p style={styles.instruction}>Tap to stack blocks perfectly</p>
            <p style={styles.target}>Stack {TARGET_BLOCKS} blocks to win!</p>
            <button style={styles.startButton} onClick={startGame}>
              START GAME
            </button>
          </div>
        </div>
      )}

      {/* ゲームオーバー画面 */}
      {gameState === 'gameover' && (
        <div style={styles.overlay}>
          <div style={styles.overlayContent}>
            <div style={{...styles.resultTitle, color: '#FF6B6B'}}>
              GAME OVER
            </div>
            <div style={styles.resultScore}>
              Score: {getScore()} / {TARGET_BLOCKS}
            </div>
            <button style={{...styles.retryButton, borderColor: '#FF6B6B', color: '#FF6B6B'}} onClick={handleRetry}>
              TRY AGAIN
            </button>
          </div>
        </div>
      )}

      {/* クリア画面 */}
      {gameState === 'clear' && (
        <div style={styles.overlay}>
          <div style={styles.overlayContent}>
            <div style={{...styles.resultTitle, color: '#4ECDC4'}}>
              ★ PERFECT! ★
            </div>
            <div style={styles.resultScore}>
              All {TARGET_BLOCKS} blocks stacked!
            </div>
            <button style={{...styles.retryButton, borderColor: '#4ECDC4', color: '#4ECDC4'}} onClick={handleRetry}>
              PLAY AGAIN
            </button>
          </div>
        </div>
      )}

      {/* タップガイド */}
      {gameState === 'playing' && (
        <div style={styles.tapGuide}>
          TAP TO STOP
        </div>
      )}
    </div>
  );
}

const styles = {
  container: {
    width: '100vw',
    height: '100vh',
    backgroundColor: '#1a1a2e',
    display: 'flex',
    flexDirection: 'column',
    position: 'relative',
    overflow: 'hidden',
    cursor: 'pointer',
    fontFamily: "'Poppins', sans-serif",
  },
  background: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: '100%',
    height: '100%',
    pointerEvents: 'none',
  },
  gridLine1: {
    position: 'absolute',
    top: '50%',
    left: '50%',
    width: '2px',
    height: '100%',
    backgroundColor: 'rgba(255,255,255,0.05)',
    transform: 'translateX(-50%)',
  },
  gridLine2: {
    position: 'absolute',
    top: '50%',
    left: 0,
    width: '100%',
    height: '2px',
    backgroundColor: 'rgba(255,255,255,0.05)',
    transform: 'translateY(-50%)',
  },
  header: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '20px 30px',
    position: 'relative',
    zIndex: 10,
  },
  logo: {
    fontFamily: "'Poppins', sans-serif",
    fontSize: 'clamp(1.2rem, 4vw, 1.8rem)',
    fontWeight: 900,
    color: '#fff',
    letterSpacing: '0.1em',
  },
  scoreBoard: {
    fontFamily: "'JetBrains Mono', monospace",
    fontSize: 'clamp(1.2rem, 4vw, 1.8rem)',
    fontWeight: 700,
    color: '#4ECDC4',
    backgroundColor: 'rgba(78, 205, 196, 0.1)',
    padding: '8px 20px',
    borderRadius: '50px',
    border: '2px solid #4ECDC4',
  },
  gameArea: {
    flex: 1,
    display: 'flex',
    alignItems: 'flex-end',
    justifyContent: 'center',
    position: 'relative',
    paddingBottom: '50px',
  },
  blockContainer: {
    position: 'relative',
    width: '100%',
    height: '100%',
  },
  block: {
    position: 'absolute',
    height: '40px',
    borderRadius: '4px',
    transition: 'none',
    boxShadow: '0 4px 10px rgba(0,0,0,0.2)',
  },
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: '100%',
    height: '100%',
    backgroundColor: 'rgba(26, 26, 46, 0.95)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 100,
    backdropFilter: 'blur(10px)',
  },
  overlayContent: {
    textAlign: 'center',
    padding: '40px',
    animation: 'fadeIn 0.5s ease-out',
  },
  title: {
    fontFamily: "'Poppins', sans-serif",
    fontSize: 'clamp(2.5rem, 8vw, 4rem)',
    fontWeight: 900,
    color: '#fff',
    marginBottom: '20px',
    letterSpacing: '0.05em',
    textShadow: '0 0 30px rgba(78, 205, 196, 0.5)',
  },
  instruction: {
    fontSize: 'clamp(1rem, 3vw, 1.3rem)',
    color: '#bbb',
    marginBottom: '10px',
  },
  target: {
    fontSize: 'clamp(0.9rem, 2.5vw, 1.1rem)',
    color: '#4ECDC4',
    marginBottom: '40px',
    fontWeight: 700,
  },
  startButton: {
    fontFamily: "'Poppins', sans-serif",
    fontSize: 'clamp(1.1rem, 3.5vw, 1.4rem)',
    fontWeight: 700,
    padding: '18px 50px',
    backgroundColor: '#4ECDC4',
    color: '#1a1a2e',
    border: 'none',
    borderRadius: '50px',
    cursor: 'pointer',
    letterSpacing: '0.1em',
    textTransform: 'uppercase',
    transition: 'all 0.3s ease',
    boxShadow: '0 8px 20px rgba(78, 205, 196, 0.4)',
  },
  resultTitle: {
    fontFamily: "'Poppins', sans-serif",
    fontSize: 'clamp(2.5rem, 8vw, 4rem)',
    fontWeight: 900,
    marginBottom: '20px',
    letterSpacing: '0.05em',
    textShadow: '0 0 30px currentColor',
  },
  resultScore: {
    fontSize: 'clamp(1.3rem, 4vw, 2rem)',
    color: '#fff',
    marginBottom: '40px',
    fontWeight: 700,
  },
  retryButton: {
    fontFamily: "'Poppins', sans-serif",
    fontSize: 'clamp(1.1rem, 3.5vw, 1.4rem)',
    fontWeight: 700,
    padding: '18px 50px',
    backgroundColor: 'transparent',
    border: '3px solid',
    borderRadius: '50px',
    cursor: 'pointer',
    letterSpacing: '0.1em',
    textTransform: 'uppercase',
    transition: 'all 0.3s ease',
  },
  tapGuide: {
    position: 'absolute',
    bottom: '100px',
    left: '50%',
    transform: 'translateX(-50%)',
    fontSize: 'clamp(1rem, 3vw, 1.2rem)',
    color: 'rgba(255,255,255,0.5)',
    letterSpacing: '0.2em',
    textTransform: 'uppercase',
    fontWeight: 700,
    animation: 'bounce 2s ease-in-out infinite',
  },
};
