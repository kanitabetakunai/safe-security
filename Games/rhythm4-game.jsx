import React, { useState, useEffect, useRef } from 'react';

const Rhythm4Game = () => {
  // Game state
  const [gameState, setGameState] = useState('start');
  const [bpm, setBpm] = useState(160);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [message, setMessage] = useState('スペースキーまたはタップでスタート！');
  
  // Beat tracking
  const [currentBeat, setCurrentBeat] = useState(1);
  const [currentMeasure, setCurrentMeasure] = useState(0);
  const [beatIndicators, setBeatIndicators] = useState([false, false, false, false]);
  
  // Challenge tracking - using measure numbers instead of flags
  const [announceMeasure, setAnnounceMeasure] = useState(null); // Measure when number is shown
  const [playerMeasure, setPlayerMeasure] = useState(null); // Measure when player taps
  const [requiredTaps, setRequiredTaps] = useState(null);
  
  // Visual
  const [bgColor, setBgColor] = useState('#1a1a2e');
  const [particles, setParticles] = useState([]);
  const [screenShake, setScreenShake] = useState(0);
  const [comboMessage, setComboMessage] = useState(null);
  
  // Refs
  const canvasRef = useRef(null);
  const audioContextRef = useRef(null);
  const beatIntervalRef = useRef(null);
  const lastBeatTimeRef = useRef(0);
  const playerTapsRef = useRef([]);

  // Audio
  useEffect(() => {
    audioContextRef.current = new (window.AudioContext || window.webkitAudioContext)();
    return () => {
      if (audioContextRef.current) audioContextRef.current.close();
      if (beatIntervalRef.current) clearInterval(beatIntervalRef.current);
    };
  }, []);

  const playBeep = (frequency, duration = 0.1, type = 'sine', volume = 0.15) => {
    if (!audioContextRef.current) return;
    const ctx = audioContextRef.current;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.frequency.value = frequency;
    osc.type = type;
    gain.gain.value = volume;
    
    osc.start(ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + duration);
    osc.stop(ctx.currentTime + duration);
  };

  const playTapSound = (judgment) => {
    if (!audioContextRef.current) return;
    const ctx = audioContextRef.current;
    const now = ctx.currentTime;
    
    // Bass thump (low frequency punch)
    const bass = ctx.createOscillator();
    const bassGain = ctx.createGain();
    bass.connect(bassGain);
    bassGain.connect(ctx.destination);
    bass.frequency.value = 80;
    bass.type = 'sine';
    bassGain.gain.setValueAtTime(0.4, now);
    bassGain.gain.exponentialRampToValueAtTime(0.01, now + 0.15);
    bass.start(now);
    bass.stop(now + 0.15);
    
    // Mid punch (body of the sound)
    const mid = ctx.createOscillator();
    const midGain = ctx.createGain();
    mid.connect(midGain);
    midGain.connect(ctx.destination);
    mid.frequency.value = judgment === 'perfect' ? 440 : judgment === 'good' ? 380 : 320;
    mid.type = 'triangle';
    midGain.gain.setValueAtTime(0.25, now);
    midGain.gain.exponentialRampToValueAtTime(0.01, now + 0.1);
    mid.start(now);
    mid.stop(now + 0.1);
    
    // High sparkle (brightness)
    const high = ctx.createOscillator();
    const highGain = ctx.createGain();
    high.connect(highGain);
    highGain.connect(ctx.destination);
    high.frequency.value = judgment === 'perfect' ? 1760 : judgment === 'good' ? 1480 : 1200;
    high.type = 'sine';
    highGain.gain.setValueAtTime(0.2, now);
    highGain.gain.exponentialRampToValueAtTime(0.01, now + 0.08);
    high.start(now);
    high.stop(now + 0.08);
    
    // White noise click (attack/presence)
    const bufferSize = ctx.sampleRate * 0.05;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.1));
    }
    const noise = ctx.createBufferSource();
    const noiseGain = ctx.createGain();
    noise.buffer = buffer;
    noise.connect(noiseGain);
    noiseGain.connect(ctx.destination);
    noiseGain.gain.setValueAtTime(0.15, now);
    noiseGain.gain.exponentialRampToValueAtTime(0.01, now + 0.05);
    noise.start(now);
  };

  const getBeatInterval = () => 60000 / bpm;

  const judgeTiming = (timeSinceLastBeat) => {
    const beatMs = getBeatInterval();
    
    // Find the closest beat (either the last one or the next one)
    const distanceFromLastBeat = timeSinceLastBeat;
    const distanceToNextBeat = beatMs - timeSinceLastBeat;
    const closestBeatDistance = Math.min(distanceFromLastBeat, distanceToNextBeat);
    
    // Judge based on distance to closest beat (stricter)
    if (closestBeatDistance < beatMs * 0.15) return 'perfect';  // Within 15% of beat interval
    if (closestBeatDistance < beatMs * 0.28) return 'good';      // Within 28% of beat interval
    return 'miss';
  };

  // Start game
  const startGame = () => {
    setGameState('playing');
    setCurrentBeat(1);
    setCurrentMeasure(0);
    setAnnounceMeasure(null);
    setPlayerMeasure(null);
    setRequiredTaps(null);
    playerTapsRef.current = [];
    setMessage('リズムに乗って！');
    setBgColor('#16213e');
    
    lastBeatTimeRef.current = Date.now();
    
    let beat = 1;
    let measure = 0;
    
    playBeep(800, 0.06, 'sine', 0.2);
    setBeatIndicators([true, false, false, false]);
    
    const startBeatLoop = () => {
      if (beatIntervalRef.current) {
        clearInterval(beatIntervalRef.current);
      }
      
      beatIntervalRef.current = setInterval(() => {
        lastBeatTimeRef.current = Date.now();
        
        beat++;
        if (beat > 4) {
          beat = 1;
          measure++;
        }
        
        if (beat === 1) {
          playBeep(800, 0.06, 'sine', 0.2);
        } else {
          playBeep(600, 0.05, 'sine', 0.12);
        }
        
        const newIndicators = [false, false, false, false];
        newIndicators[beat - 1] = true;
        setBeatIndicators(newIndicators);
        
        setCurrentBeat(beat);
        setCurrentMeasure(measure);
      }, getBeatInterval());
    };
    
    startBeatLoop();
  };

  const failGame = (reason) => {
    playBeep(300, 0.3, 'sine', 0.2);
    playBeep(250, 0.4, 'sine', 0.15);
    
    setMessage(`ブッブー！${reason}`);
    setGameState('game_over');
    setCombo(0);
    
    setBgColor('#8b0000');
    setTimeout(() => setBgColor('#1a1a2e'), 400);
    
    if (beatIntervalRef.current) {
      clearInterval(beatIntervalRef.current);
    }
  };

  const evaluateTaps = (taps, required) => {
    if (taps.length !== required) {
      failGame(`タップ回数が違います！ (${taps.length}/${required})`);
      return;
    }
    
    let perfectCount = 0;
    let goodCount = 0;
    let missCount = 0;
    
    for (const tap of taps) {
      if (tap.judgment === 'perfect') perfectCount++;
      else if (tap.judgment === 'good') goodCount++;
      else missCount++;
    }
    
    if (missCount > 0) {
      failGame('リズムがずれています！');
      return;
    }
    
    playBeep(1000, 0.12, 'sine', 0.18);
    playBeep(1200, 0.12, 'sine', 0.18);
    
    const bonus = perfectCount * 150 + goodCount * 75;
    setScore(prev => prev + 300 + bonus);
    
    const newCombo = combo + 1;
    setCombo(newCombo);
    
    // BPM increase with flashy effect
    if (newCombo % 5 === 0 && bpm < 220) {
      setBpm(b => b + 10);
      setScreenShake(10);
      setComboMessage(`${newCombo} COMBO!! SPEED UP!!`);
      setTimeout(() => setComboMessage(null), 2000);
    } else if (newCombo % 10 === 0) {
      setComboMessage(`${newCombo} COMBO!! AMAZING!!`);
      setTimeout(() => setComboMessage(null), 1500);
    }
    
    // Create particle explosion
    const particleCount = perfectCount === required ? 30 : 15;
    const newParticles = [];
    for (let i = 0; i < particleCount; i++) {
      newParticles.push({
        id: Date.now() + Math.random(),
        x: 350,
        y: 200,
        vx: (Math.random() - 0.5) * 10,
        vy: (Math.random() - 0.5) * 10 - 5,
        color: perfectCount === required ? '#FFD700' : ['#FF6B9D', '#4ECDC4', '#FFB84D'][Math.floor(Math.random() * 3)],
        life: 1.0,
        size: Math.random() * 8 + 4
      });
    }
    setParticles(prev => [...prev, ...newParticles]);
    
    setMessage(`成功！ ${perfectCount}Perfect ${goodCount}Good`);
  };

  // Restart beat interval when BPM changes
  useEffect(() => {
    if (gameState !== 'playing') return;
    
    // Clear existing interval
    if (beatIntervalRef.current) {
      clearInterval(beatIntervalRef.current);
    }
    
    // Restart with new BPM
    beatIntervalRef.current = setInterval(() => {
      lastBeatTimeRef.current = Date.now();
      
      setCurrentBeat(prev => {
        const newBeat = prev === 4 ? 1 : prev + 1;
        
        if (newBeat === 1) {
          setCurrentMeasure(m => m + 1);
          playBeep(800, 0.06, 'sine', 0.2);
        } else {
          playBeep(600, 0.05, 'sine', 0.12);
        }
        
        const newIndicators = [false, false, false, false];
        newIndicators[newBeat - 1] = true;
        setBeatIndicators(newIndicators);
        
        return newBeat;
      });
    }, getBeatInterval());
    
    return () => {
      if (beatIntervalRef.current) {
        clearInterval(beatIntervalRef.current);
      }
    };
  }, [bpm, gameState]);

  // Handle beat events
  useEffect(() => {
    if (gameState !== 'playing') return;

    // Beat 4: Announce next challenge
    if (currentBeat === 4 && announceMeasure === null && playerMeasure === null) {
      const newChallenge = Math.floor(Math.random() * 4) + 1;
      setAnnounceMeasure(currentMeasure);
      setPlayerMeasure(currentMeasure + 1);
      setRequiredTaps(newChallenge);
      playerTapsRef.current = []; // Reset taps here when announcing new challenge
      playBeep(900, 0.1, 'sine', 0.18);
      setMessage(`次の小節で ${newChallenge} 回タップ！`);
    }

    // Beat 1 of player measure: Clear announcement display
    if (currentBeat === 1 && currentMeasure === playerMeasure) {
      setAnnounceMeasure(null);
      // Don't reset playerTapsRef here - keep taps from beat 4 of previous measure
      setMessage(`今！ ${requiredTaps} 回タップ！`);
    }

    // Beat 1 after player measure: Evaluate
    if (currentBeat === 1 && playerMeasure !== null && currentMeasure === playerMeasure + 1) {
      const taps = [...playerTapsRef.current];
      const required = requiredTaps;
      
      setPlayerMeasure(null);
      setRequiredTaps(null);
      
      evaluateTaps(taps, required);
    }
  }, [currentBeat, currentMeasure, gameState]);

  // Handle tap
  const handleTap = () => {
    if (gameState === 'start') {
      startGame();
      return;
    }
    
    if (gameState === 'playing') {
      const tapTime = Date.now();
      const timeSinceLastBeat = tapTime - lastBeatTimeRef.current;
      const judgment = judgeTiming(timeSinceLastBeat);
      
      // Record taps during player's turn
      // Allow taps slightly before the player's measure starts (for early beat 1 taps)
      if (playerMeasure !== null) {
        const shouldRecord = currentMeasure === playerMeasure || 
                            (currentMeasure === playerMeasure - 1 && currentBeat === 4);
        
        if (shouldRecord) {
          playerTapsRef.current.push({ time: tapTime, judgment });
        }
      }
      
      // Always play satisfying layered sound
      playTapSound(judgment);
      
      setBgColor('#2a4a6a');
      setTimeout(() => setBgColor('#16213e'), 50);
    }
  };

  // Keyboard
  useEffect(() => {
    const handleKeyPress = (e) => {
      if (e.code === 'Space') {
        e.preventDefault();
        handleTap();
      }
    };
    
    window.addEventListener('keydown', handleKeyPress);
    return () => window.removeEventListener('keydown', handleKeyPress);
  }, [gameState, currentMeasure, playerMeasure]);

  // Animate particles
  useEffect(() => {
    if (particles.length === 0 && screenShake === 0) return;
    
    const interval = setInterval(() => {
      setParticles(prev => 
        prev
          .map(p => ({
            ...p,
            x: p.x + p.vx,
            y: p.y + p.vy,
            vy: p.vy + 0.3,
            life: p.life - 0.02
          }))
          .filter(p => p.life > 0)
      );
      
      if (screenShake > 0) {
        setScreenShake(prev => Math.max(0, prev - 1));
      }
    }, 16);
    
    return () => clearInterval(interval);
  }, [particles.length > 0, screenShake > 0]);

  // Canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;
    
    // Colorful gradient background
    const gradient = ctx.createLinearGradient(0, 0, 0, h);
    gradient.addColorStop(0, '#FFE5EC');
    gradient.addColorStop(0.5, '#FFF9E3');
    gradient.addColorStop(1, '#E3F5FF');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, w, h);
    
    // Draw cute clouds
    ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
    ctx.beginPath();
    ctx.arc(100, 60, 30, 0, Math.PI * 2);
    ctx.arc(130, 60, 40, 0, Math.PI * 2);
    ctx.arc(160, 60, 30, 0, Math.PI * 2);
    ctx.fill();
    
    ctx.beginPath();
    ctx.arc(550, 80, 25, 0, Math.PI * 2);
    ctx.arc(575, 80, 35, 0, Math.PI * 2);
    ctx.arc(600, 80, 25, 0, Math.PI * 2);
    ctx.fill();
    
    // Beat indicators - cute colorful circles
    const beatColors = ['#FF6B9D', '#4ECDC4', '#4ECDC4', '#4ECDC4'];
    const beatY = 140;
    const beatRadius = 35;
    const spacing = 140;
    const startX = (w - spacing * 3) / 2;
    
    for (let i = 0; i < 4; i++) {
      const x = startX + i * spacing;
      
      // Outer glow ring
      if (beatIndicators[i]) {
        ctx.fillStyle = beatColors[i];
        ctx.shadowColor = beatColors[i];
        ctx.shadowBlur = 30;
        ctx.beginPath();
        ctx.arc(x, beatY, beatRadius + 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
      }
      
      // Main circle
      ctx.fillStyle = beatIndicators[i] ? beatColors[i] : '#F0F0F0';
      ctx.beginPath();
      ctx.arc(x, beatY, beatRadius, 0, Math.PI * 2);
      ctx.fill();
      
      // Outline
      ctx.strokeStyle = '#333';
      ctx.lineWidth = 3;
      ctx.stroke();
      
      // Beat number
      ctx.fillStyle = beatIndicators[i] ? '#FFF' : '#999';
      ctx.font = 'bold 32px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${i + 1}`, x, beatY);
      
      // Cute star if active
      if (beatIndicators[i]) {
        ctx.fillStyle = '#FFF';
        for (let j = 0; j < 5; j++) {
          const angle = (j / 5) * Math.PI * 2 - Math.PI / 2;
          const starX = x + Math.cos(angle) * (beatRadius + 20);
          const starY = beatY + Math.sin(angle) * (beatRadius + 20);
          ctx.beginPath();
          ctx.arc(starX, starY, 4, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    
    // Challenge number - big bouncy style
    if (announceMeasure !== null && requiredTaps !== null) {
      // Shadow/outline effect
      ctx.fillStyle = '#FF6B9D';
      ctx.font = 'bold 140px "Comic Sans MS", cursive, sans-serif';
      ctx.textAlign = 'center';
      ctx.strokeStyle = '#333';
      ctx.lineWidth = 8;
      ctx.strokeText(requiredTaps, w / 2, h / 2 + 20);
      
      // Main number
      ctx.fillStyle = '#FFE66D';
      ctx.shadowColor = '#FFB84D';
      ctx.shadowBlur = 20;
      ctx.fillText(requiredTaps, w / 2, h / 2 + 20);
      ctx.shadowBlur = 0;
      
      // Cute text
      ctx.fillStyle = '#FF6B9D';
      ctx.font = 'bold 36px "Comic Sans MS", cursive, sans-serif';
      ctx.strokeStyle = '#333';
      ctx.lineWidth = 4;
      ctx.strokeText('回タップ！', w / 2, h / 2 + 90);
      ctx.fillText('回タップ！', w / 2, h / 2 + 90);
    }
    
    // Draw particles
    for (const p of particles) {
      ctx.save();
      ctx.globalAlpha = p.life;
      ctx.fillStyle = p.color;
      ctx.shadowColor = p.color;
      ctx.shadowBlur = 15;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    
    // Draw combo message
    if (comboMessage) {
      ctx.save();
      ctx.font = 'bold 60px "Comic Sans MS", cursive, sans-serif';
      ctx.textAlign = 'center';
      ctx.strokeStyle = '#000';
      ctx.lineWidth = 6;
      ctx.strokeText(comboMessage, w / 2, h / 2 + 150);
      
      const gradient = ctx.createLinearGradient(0, h / 2 + 120, 0, h / 2 + 180);
      gradient.addColorStop(0, '#FFD700');
      gradient.addColorStop(0.5, '#FFF');
      gradient.addColorStop(1, '#FFD700');
      ctx.fillStyle = gradient;
      ctx.shadowColor = '#FFD700';
      ctx.shadowBlur = 30;
      ctx.fillText(comboMessage, w / 2, h / 2 + 150);
      ctx.restore();
    }
    
  }, [bgColor, beatIndicators, announceMeasure, requiredTaps, gameState, particles, comboMessage]);

  const isPlayerTurn = currentMeasure === playerMeasure || 
                        (currentMeasure === playerMeasure - 1 && (currentBeat === 3 || currentBeat === 4));

  return (
    <div style={{
      width: '100%',
      height: '100vh',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      background: combo >= 20 
        ? 'linear-gradient(135deg, #FF6B9D 0%, #FFD700 25%, #4ECDC4 50%, #C471ED 75%, #FF6B9D 100%)'
        : combo >= 10
        ? 'linear-gradient(135deg, #FF6B9D 0%, #764ba2 50%, #667eea 100%)'
        : 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
      fontFamily: '"Comic Sans MS", cursive, sans-serif',
      userSelect: 'none',
      transition: 'background 0.5s ease'
    }}>
      <div style={{
        position: 'absolute',
        top: 20,
        display: 'flex',
        gap: 30,
        color: '#fff',
        fontSize: 26,
        fontWeight: 'bold',
        textShadow: '3px 3px 6px rgba(0,0,0,0.3)'
      }}>
        <div style={{
          background: 'rgba(255, 255, 255, 0.2)',
          padding: '8px 20px',
          borderRadius: '20px',
          border: '3px solid #fff'
        }}>⭐ {score}</div>
        <div style={{
          background: 'rgba(255, 255, 255, 0.2)',
          padding: '8px 20px',
          borderRadius: '20px',
          border: '3px solid #fff'
        }}>♪ {bpm}</div>
        <div style={{
          background: 'rgba(255, 255, 255, 0.2)',
          padding: '8px 20px',
          borderRadius: '20px',
          border: '3px solid #fff'
        }}>🔥 {combo}</div>
      </div>
      
      <canvas
        ref={canvasRef}
        width={700}
        height={400}
        style={{
          border: '6px solid #fff',
          borderRadius: 20,
          marginBottom: 30,
          boxShadow: '0 10px 30px rgba(0,0,0,0.3)',
          transform: screenShake > 0 ? `translate(${(Math.random() - 0.5) * screenShake}px, ${(Math.random() - 0.5) * screenShake}px)` : 'none',
          transition: 'transform 0.05s'
        }}
      />
      
      <div style={{
        color: '#fff',
        fontSize: 32,
        fontWeight: 'bold',
        marginBottom: 20,
        textAlign: 'center',
        minHeight: 50,
        textShadow: '3px 3px 6px rgba(0,0,0,0.4)'
      }}>
        {message}
      </div>
      
      {(gameState === 'start' || gameState === 'playing') && (
        <div
          onClick={handleTap}
          style={{
            width: 220,
            height: 220,
            borderRadius: '50%',
            background: isPlayerTurn 
              ? 'linear-gradient(135deg, #FF6B9D 0%, #FFB84D 100%)' 
              : 'linear-gradient(135deg, #4ECDC4 0%, #44A08D 100%)',
            border: '6px solid #fff',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
            fontSize: 28,
            color: '#fff',
            fontWeight: 'bold',
            transition: 'all 0.1s',
            animation: isPlayerTurn 
              ? 'pulse 0.5s ease-in-out infinite' 
              : 'none',
            boxShadow: '0 8px 20px rgba(0,0,0,0.3)',
            textShadow: '2px 2px 4px rgba(0,0,0,0.3)'
          }}
          onMouseDown={(e) => e.currentTarget.style.transform = 'scale(0.9)'}
          onMouseUp={(e) => e.currentTarget.style.transform = 'scale(1)'}
        >
          {gameState === 'start' ? '🎵 START 🎵' : '✨ TAP! ✨'}
        </div>
      )}
      
      {gameState === 'game_over' && (
        <button
          onClick={() => {
            setGameState('start');
            setScore(0);
            setBpm(160);
            setCombo(0);
            setAnnounceMeasure(null);
            setPlayerMeasure(null);
            setRequiredTaps(null);
            playerTapsRef.current = [];
            setMessage('スペースキーまたはタップでスタート！');
            setBgColor('#1a1a2e');
          }}
          style={{
            padding: '20px 50px',
            fontSize: 28,
            fontWeight: 'bold',
            background: 'linear-gradient(135deg, #FFE66D 0%, #FFB84D 100%)',
            color: '#333',
            border: '5px solid #fff',
            borderRadius: 20,
            cursor: 'pointer',
            marginTop: 20,
            boxShadow: '0 8px 20px rgba(0,0,0,0.3)',
            transition: 'transform 0.1s'
          }}
          onMouseEnter={(e) => e.currentTarget.style.transform = 'scale(1.05)'}
          onMouseLeave={(e) => e.currentTarget.style.transform = 'scale(1)'}
        >
          🔄 もう一度！
        </button>
      )}
      
      <div style={{
        position: 'absolute',
        bottom: 20,
        color: '#fff',
        fontSize: 16,
        textAlign: 'center',
        textShadow: '2px 2px 4px rgba(0,0,0,0.4)'
      }}>
        ⌨️ スペースキー または 👆 タップでリズムを刻もう！
      </div>
      
      <style>{`
        @keyframes pulse {
          0%, 100% { transform: scale(1); }
          50% { transform: scale(1.08); }
        }
      `}</style>
    </div>
  );
};

export default Rhythm4Game;
