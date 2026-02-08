import React, { useState, useEffect, useRef } from 'react';

export default function JustStopGame() {
  const [time, setTime] = useState(0);
  const [isRunning, setIsRunning] = useState(false);
  const [gameState, setGameState] = useState('ready'); // ready, playing, result
  const [hideDisplay, setHideDisplay] = useState(false);
  const [result, setResult] = useState(null);
  const intervalRef = useRef(null);
  const startTimeRef = useRef(null);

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
      console.log('Audio not supported');
    }
  };

  // ゲーム開始
  const startGame = () => {
    // 開始音（ピロリン）
    playSound(600, 80, 'sine');
    setTimeout(() => playSound(800, 100, 'sine'), 100);
    
    setTime(0);
    setIsRunning(true);
    setGameState('playing');
    setHideDisplay(false);
    setResult(null);
    startTimeRef.current = performance.now();
  };

  // タイマー更新
  useEffect(() => {
    if (isRunning) {
      intervalRef.current = setInterval(() => {
        const elapsed = (performance.now() - startTimeRef.current) / 1000;
        setTime(elapsed);
        
        // 3.00秒を超えたら表示を隠す
        if (elapsed >= 3.00 && !hideDisplay) {
          setHideDisplay(true);
          // 数字が消える警告音
          playSound(1200, 150, 'sine');
        }
      }, 10);
    } else {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    }

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    };
  }, [isRunning, hideDisplay]);

  // タップで停止
  const handleStop = () => {
    if (!isRunning) return;
    
    setIsRunning(false);
    setHideDisplay(false);
    setGameState('result');
    
    // 結果判定: 4.90 〜 5.10秒でクリア
    if (time >= 4.90 && time <= 5.10) {
      setResult('clear');
      // クリア音（成功のファンファーレ）
      playSound(659, 150, 'sine');
      setTimeout(() => playSound(784, 150, 'sine'), 150);
      setTimeout(() => playSound(1047, 250, 'sine'), 300);
    } else {
      setResult('failed');
      // 失敗音（残念なブザー）
      playSound(200, 300);
    }
  };

  // リトライ
  const handleRetry = () => {
    setGameState('ready');
    setTime(0);
    setResult(null);
    setHideDisplay(false);
  };

  // 表示用のテキスト
  const getDisplayText = () => {
    if (gameState === 'ready') return 'TAP TO START';
    if (gameState === 'playing' && hideDisplay) return '??.??';
    return time.toFixed(2);
  };

  // 結果メッセージ
  const getResultMessage = () => {
    if (result === 'clear') {
      const diff = Math.abs(time - 5.00);
      return `PERFECT!\n${time.toFixed(2)}s (±${diff.toFixed(2)}s)`;
    }
    return `TRY AGAIN\n${time.toFixed(2)}s`;
  };

  return (
    <div style={styles.container} onClick={gameState === 'playing' ? handleStop : gameState === 'ready' ? startGame : null}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Space+Mono:wght@400;700&family=Orbitron:wght@900&display=swap');
        
        @keyframes pulse {
          0%, 100% { opacity: 0.4; transform: scale(1); }
          50% { opacity: 1; transform: scale(1.02); }
        }
        
        @keyframes slideUp {
          from { opacity: 0; transform: translateY(30px); }
          to { opacity: 1; transform: translateY(0); }
        }
        
        @keyframes glitch {
          0% { transform: translate(0); }
          20% { transform: translate(-2px, 2px); }
          40% { transform: translate(-2px, -2px); }
          60% { transform: translate(2px, 2px); }
          80% { transform: translate(2px, -2px); }
          100% { transform: translate(0); }
        }
        
        @keyframes rotate {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
        
        @keyframes expand {
          from { transform: scale(0.95); opacity: 0; }
          to { transform: scale(1); opacity: 1; }
        }
        
        * {
          margin: 0;
          padding: 0;
          box-sizing: border-box;
          -webkit-tap-highlight-color: transparent;
          user-select: none;
        }
      `}</style>

      {/* 背景デコレーション */}
      <div style={styles.bgDecoration}>
        <div style={styles.circle1}></div>
        <div style={styles.circle2}></div>
        <div style={styles.grid}></div>
      </div>

      {/* メインコンテンツ */}
      <div style={styles.content}>
        {/* タイトル */}
        {gameState === 'ready' && (
          <div style={styles.titleContainer}>
            <h1 style={styles.title}>JUST STOP</h1>
            <p style={styles.subtitle}>Stop exactly at 5.00 seconds</p>
            <p style={styles.hint}>Numbers vanish after 3.00s...</p>
          </div>
        )}

        {/* タイマー表示 */}
        {gameState !== 'result' && (
          <div style={{
            ...styles.timerDisplay,
            animation: gameState === 'ready' ? 'pulse 2s ease-in-out infinite' : 'none',
            color: hideDisplay ? '#ff6b6b' : '#00ff88',
          }}>
            {getDisplayText()}
          </div>
        )}

        {/* 結果表示 */}
        {gameState === 'result' && (
          <div style={styles.resultContainer}>
            <div style={{
              ...styles.resultTitle,
              color: result === 'clear' ? '#00ff88' : '#ff6b6b',
            }}>
              {result === 'clear' ? '✓ CLEAR!' : '✗ FAILED'}
            </div>
            <div style={styles.resultTime}>
              {getResultMessage()}
            </div>
            <button style={styles.retryButton} onClick={handleRetry}>
              RETRY
            </button>
            <div style={styles.targetInfo}>
              Target: 4.90s - 5.10s
            </div>
          </div>
        )}

        {/* インストラクション */}
        {gameState === 'playing' && !hideDisplay && (
          <div style={styles.instruction}>
            TAP TO STOP
          </div>
        )}
        
        {gameState === 'playing' && hideDisplay && (
          <div style={{...styles.instruction, color: '#ff6b6b', animation: 'glitch 0.3s infinite'}}>
            TRUST YOUR INSTINCT
          </div>
        )}
      </div>

      {/* プログレスバー（3秒まで） */}
      {gameState === 'playing' && !hideDisplay && (
        <div style={styles.progressContainer}>
          <div style={{
            ...styles.progressBar,
            width: `${Math.min((time / 3.0) * 100, 100)}%`,
          }}></div>
        </div>
      )}
    </div>
  );
}

const styles = {
  container: {
    width: '100vw',
    height: '100vh',
    backgroundColor: '#0a0a0a',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    overflow: 'hidden',
    cursor: 'pointer',
    fontFamily: "'Space Mono', monospace",
  },
  bgDecoration: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: '100%',
    height: '100%',
    pointerEvents: 'none',
    overflow: 'hidden',
  },
  circle1: {
    position: 'absolute',
    top: '-20%',
    right: '-10%',
    width: '500px',
    height: '500px',
    borderRadius: '50%',
    background: 'radial-gradient(circle, rgba(0,255,136,0.1) 0%, transparent 70%)',
    animation: 'rotate 20s linear infinite',
  },
  circle2: {
    position: 'absolute',
    bottom: '-15%',
    left: '-10%',
    width: '400px',
    height: '400px',
    borderRadius: '50%',
    background: 'radial-gradient(circle, rgba(255,107,107,0.08) 0%, transparent 70%)',
    animation: 'rotate 15s linear infinite reverse',
  },
  grid: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: '100%',
    height: '100%',
    backgroundImage: `
      linear-gradient(rgba(255,255,255,0.02) 1px, transparent 1px),
      linear-gradient(90deg, rgba(255,255,255,0.02) 1px, transparent 1px)
    `,
    backgroundSize: '50px 50px',
    opacity: 0.3,
  },
  content: {
    position: 'relative',
    zIndex: 10,
    textAlign: 'center',
    padding: '20px',
    maxWidth: '600px',
    width: '100%',
  },
  titleContainer: {
    marginBottom: '60px',
    animation: 'slideUp 0.6s ease-out',
  },
  title: {
    fontFamily: "'Orbitron', sans-serif",
    fontSize: 'clamp(3rem, 10vw, 5rem)',
    fontWeight: 900,
    color: '#ffffff',
    marginBottom: '20px',
    letterSpacing: '0.1em',
    textShadow: '0 0 20px rgba(0,255,136,0.5), 0 0 40px rgba(0,255,136,0.3)',
  },
  subtitle: {
    fontSize: 'clamp(1rem, 3vw, 1.3rem)',
    color: '#00ff88',
    marginBottom: '10px',
    letterSpacing: '0.05em',
    textTransform: 'uppercase',
  },
  hint: {
    fontSize: 'clamp(0.8rem, 2.5vw, 1rem)',
    color: '#888',
    letterSpacing: '0.05em',
    marginTop: '10px',
  },
  timerDisplay: {
    fontFamily: "'Orbitron', sans-serif",
    fontSize: 'clamp(5rem, 15vw, 8rem)',
    fontWeight: 900,
    letterSpacing: '0.05em',
    marginBottom: '30px',
    textShadow: '0 0 30px currentColor',
    transition: 'color 0.3s ease',
  },
  instruction: {
    fontSize: 'clamp(1rem, 3vw, 1.2rem)',
    color: '#00ff88',
    letterSpacing: '0.2em',
    textTransform: 'uppercase',
    marginTop: '40px',
    opacity: 0.8,
  },
  progressContainer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    width: '100%',
    height: '4px',
    backgroundColor: 'rgba(255,255,255,0.1)',
  },
  progressBar: {
    height: '100%',
    backgroundColor: '#00ff88',
    transition: 'width 0.1s linear',
    boxShadow: '0 0 10px #00ff88',
  },
  resultContainer: {
    animation: 'expand 0.4s ease-out',
  },
  resultTitle: {
    fontFamily: "'Orbitron', sans-serif",
    fontSize: 'clamp(3rem, 10vw, 5rem)',
    fontWeight: 900,
    marginBottom: '30px',
    letterSpacing: '0.1em',
    textShadow: '0 0 30px currentColor',
  },
  resultTime: {
    fontSize: 'clamp(1.5rem, 5vw, 2.5rem)',
    color: '#ffffff',
    marginBottom: '50px',
    whiteSpace: 'pre-line',
    lineHeight: 1.6,
  },
  retryButton: {
    fontFamily: "'Space Mono', monospace",
    fontSize: 'clamp(1.1rem, 3.5vw, 1.4rem)',
    padding: '18px 50px',
    backgroundColor: 'transparent',
    color: '#00ff88',
    border: '2px solid #00ff88',
    borderRadius: '50px',
    cursor: 'pointer',
    letterSpacing: '0.15em',
    textTransform: 'uppercase',
    transition: 'all 0.3s ease',
    fontWeight: 700,
    boxShadow: '0 0 20px rgba(0,255,136,0.3)',
  },
  targetInfo: {
    marginTop: '30px',
    fontSize: 'clamp(0.9rem, 2.5vw, 1.1rem)',
    color: '#666',
    letterSpacing: '0.05em',
  },
};
