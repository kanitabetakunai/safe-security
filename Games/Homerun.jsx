import React, { useRef, useState, useEffect } from "react";

const HORIZON_Y_RATIO = 0.45;
const PITCHER_Y_RATIO = 0.55;

// --- Sound System ---
const playSound = (audioCtx, freq, duration, type = "sine", vol = 0.1, ramp = true) => {
  if (!audioCtx) return { g: { gain: { linearRampToValueAtTime: () => {} } } };
  const osc = audioCtx.createOscillator();
  const g = audioCtx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
  g.connect(audioCtx.destination);
  osc.connect(g);
  g.gain.setValueAtTime(vol, audioCtx.currentTime);
  if (ramp) {
    g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
  }
  osc.start();
  osc.stop(audioCtx.currentTime + duration);
  return { osc, g };
};

const createSfx = (audioCtx) => ({
  pitch: () => playSound(audioCtx, 150, 0.15, "triangle", 0.15),
  swing: () => playSound(audioCtx, 350, 0.12, "square", 0.04),
  hit: () => {
    playSound(audioCtx, 1300, 0.04, "square", 0.2);
    playSound(audioCtx, 400, 0.15, "sine", 0.3);
    playSound(audioCtx, 60, 0.2, "sine", 0.7);
  },
  homerun: () => {
    const sub = playSound(audioCtx, 40, 0.8, "sine", 1.5, false);
    sub.g.gain.linearRampToValueAtTime(0, audioCtx.currentTime + 0.8);
    playSound(audioCtx, 2200, 0.06, "square", 0.5);
    const root = 523.25;
    const scales = [0, 4, 7, 12, 16, 19, 24, 28, 31, 36];
    scales.forEach((s, i) => {
      const f = root * Math.pow(2, s / 12);
      setTimeout(() => {
        playSound(audioCtx, f, 0.15, "square", 0.2);
        playSound(audioCtx, f * 1.01, 0.15, "sawtooth", 0.1);
      }, i * 35);
    });
    setTimeout(() => {
      const melody = [
        { f: 1046, d: 0.2 }, { f: 1046, d: 0.2 },
        { f: 1318, d: 0.2 }, { f: 1567, d: 0.2 },
        { f: 1318, d: 0.2 }, { f: 2093, d: 0.8 },
      ];
      melody.forEach((m, i) => {
        setTimeout(() => {
          playSound(audioCtx, m.f, m.d, "sine", 0.3);
          playSound(audioCtx, m.f * 2, m.d, "triangle", 0.15);
          playSound(audioCtx, 55, m.d, "sine", 0.5);
        }, i * 110);
      });
    }, 300);
  },
  miss: () => playSound(audioCtx, 85, 0.45, "sawtooth", 0.12),
});

export default function Homerun() {
  const canvasRef = useRef(null);
  const [score, setScore] = useState(0);
  const [hrCount, setHrCount] = useState(0);
  const [message, setMessage] = useState({ text: "", color: "#FFD700", active: false });

  const gameRef = useRef({
    width: 0,
    height: 0,
    gameState: "waiting",
    shakeAmount: 0,
    hitStopFrames: 0,
    audioCtx: null,
    particles: [],
    ballTrail: [],
    pitcherFrame: 0,
    score: 0,
    hrCount: 0,
    ball: { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, active: false, curve: 0 },
    bat: { isSwinging: false, progress: 0 },
  });
  const rafRef = useRef(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    const g = gameRef.current;

    const resize = () => {
      g.width = window.innerWidth;
      g.height = window.innerHeight;
      canvas.width = g.width;
      canvas.height = g.height;
    };
    resize();
    window.addEventListener("resize", resize);

    const act = (e) => {
      if (e.type === "touchstart") e.preventDefault();
      if (!g.audioCtx) g.audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      if (g.gameState === "pitching" && !g.bat.isSwinging) swingAction();
      if (g.gameState === "waiting") startWindup();
    };
    window.addEventListener("touchstart", act, { passive: false });
    window.addEventListener("mousedown", act);

    const startWindup = () => {
      if (g.gameState !== "waiting") return;
      g.gameState = "preparing";
      g.pitcherFrame = 0;
      setTimeout(() => { g.pitcherFrame = 1; }, 500);
      setTimeout(() => {
        g.pitcherFrame = 2;
        nextPitch();
      }, 1000);
    };

    const nextPitch = () => {
      g.gameState = "pitching";
      g.ball = {
        x: g.width / 2,
        y: g.height * PITCHER_Y_RATIO - 50,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0.015 + Math.random() * 0.015,
        active: true,
        curve: (Math.random() - 0.5) * 5,
      };
      g.bat.isSwinging = false;
      g.bat.progress = 0;
      const sfx = createSfx(g.audioCtx);
      sfx.pitch();
    };

    const swingAction = () => {
      g.bat.isSwinging = true;
      const sfx = createSfx(g.audioCtx);
      sfx.swing();
      const timing = Math.abs(g.ball.z - 0.9);
      if (g.ball.active && g.ball.z > 0.7 && g.ball.z < 1.05) {
        handleHit(timing);
      }
    };

    const showMsg = (txt, col) => {
      setMessage({ text: txt, color: col, active: true });
      setTimeout(() => setMessage((m) => ({ ...m, active: false })), 1800);
    };

    const updateUI = (s, hr) => {
      setScore(s);
      setHrCount(hr);
    };

    const createParticles = (x, y, color, count) => {
      for (let i = 0; i < count; i++) {
        g.particles.push({
          x, y,
          vx: (Math.random() - 0.5) * 45,
          vy: (Math.random() - 0.5) * 45,
          life: 1,
          color,
        });
      }
    };

    const handleHit = (timing) => {
      g.ball.active = true;
      g.gameState = "flying";
      g.hitStopFrames = 12;
      const sfx = createSfx(g.audioCtx);
      let s = g.score;
      let hr = g.hrCount;

      if (timing < 0.035) {
        g.ball.vx = (Math.random() - 0.5) * 10;
        g.ball.vy = -g.height * 0.055;
        g.ball.vz = -0.09;
        g.shakeAmount = 50;
        createParticles(g.width / 2, g.height * 0.85, "#FFD700", 100);
        showMsg("HOME RUN!", "#FFD700");
        sfx.homerun();
        s += 1000;
        hr += 1;
      } else if (timing < 0.1) {
        g.ball.vx = (Math.random() - 0.5) * 35;
        g.ball.vy = -g.height * 0.035;
        g.ball.vz = -0.04;
        g.shakeAmount = 15;
        createParticles(g.width / 2, g.height * 0.85, "#fff", 25);
        showMsg("HIT", "#fff");
        sfx.hit();
        s += 300;
      } else {
        g.ball.vx = g.ball.x > g.width / 2 ? 40 : -40;
        g.ball.vy = -15;
        g.ball.vz = 0.02;
        g.shakeAmount = 6;
        showMsg("FOUL", "#aaa");
        sfx.hit();
        s += 50;
      }
      updateUI(s, hr);
      g.score = s;
      g.hrCount = hr;
    };

    const drawStands = (horizon) => {
      ctx.fillStyle = "#455a64";
      ctx.fillRect(0, horizon - 150, g.width, 150);
      ctx.strokeStyle = "rgba(255,255,255,0.1)";
      ctx.lineWidth = 1;
      for (let j = horizon - 140; j < horizon; j += 20) {
        ctx.beginPath();
        ctx.moveTo(0, j);
        ctx.lineTo(g.width, j);
        ctx.stroke();
      }
      ctx.fillStyle = "#cfd8dc";
      for (let k = 0; k < 100; k++) {
        const cx = ((k * 43.123) % 1) * g.width;
        const cy = horizon - 25 - (k % 7) * 20;
        ctx.fillRect(cx, cy, 3, 3);
      }
      ctx.fillStyle = "#1b5e20";
      ctx.fillRect(0, horizon - 40, g.width, 40);
      ctx.strokeStyle = "#fdd835";
      ctx.lineWidth = 4;
      ctx.strokeRect(0, horizon - 40, g.width, 40);
    };

    const drawPitcher = (x, y) => {
      ctx.fillStyle = "#111";
      ctx.save();
      ctx.translate(x, y);
      ctx.beginPath();
      ctx.arc(0, -55, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-10, -43);
      ctx.lineTo(10, -43);
      ctx.lineTo(14, -12);
      ctx.lineTo(-14, -12);
      ctx.fill();
      if (g.pitcherFrame === 0) {
        ctx.fillRect(-18, -43, 6, 25);
        ctx.fillRect(12, -43, 6, 25);
        ctx.fillRect(-10, -12, 8, 20);
        ctx.fillRect(2, -12, 8, 20);
      } else if (g.pitcherFrame === 1) {
        ctx.fillRect(-18, -50, 6, 20);
        ctx.fillRect(12, -50, 6, 20);
        ctx.fillRect(-10, -12, 8, 20);
        ctx.save();
        ctx.translate(6, -12);
        ctx.rotate(-0.6);
        ctx.fillRect(0, 0, 8, 15);
        ctx.restore();
      } else {
        ctx.fillRect(-22, -43, 6, 20);
        ctx.save();
        ctx.translate(12, -43);
        ctx.rotate(1.6);
        ctx.fillRect(0, 0, 6, 30);
        ctx.restore();
        ctx.fillRect(-15, -12, 8, 20);
        ctx.fillRect(8, -12, 8, 20);
      }
      ctx.restore();
    };

    const drawFieldLayer = (horizon) => {
      const centerX = g.width / 2;
      ctx.fillStyle = "#2e7d32";
      ctx.fillRect(0, horizon, g.width, g.height - horizon);
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(centerX, g.height * 1.0);
      ctx.arc(centerX, g.height * 1.0, g.height * 0.75, Math.PI * 1.15, Math.PI * 1.85);
      ctx.closePath();
      ctx.clip();
      ctx.fillStyle = "#8d5524";
      ctx.fillRect(0, horizon, g.width, g.height - horizon);
      ctx.strokeStyle = "rgba(0,0,0,0.1)";
      ctx.setLineDash([5, 15]);
      for (let d = 0; d < 15; d++) {
        ctx.beginPath();
        ctx.arc(centerX, g.height * 1.0, g.height * 0.1 + d * 45, Math.PI * 1.1, Math.PI * 1.9);
        ctx.stroke();
      }
      ctx.setLineDash([]);
      ctx.restore();
      ctx.strokeStyle = "rgba(255,255,255,0.8)";
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(centerX, g.height * 0.9);
      ctx.lineTo(centerX - g.width * 1.2, horizon - 50);
      ctx.moveTo(centerX, g.height * 0.9);
      ctx.lineTo(centerX + g.width * 1.2, horizon - 50);
      ctx.stroke();
      const moundY = g.height * PITCHER_Y_RATIO;
      const mGrd = ctx.createRadialGradient(centerX, moundY, 5, centerX, moundY, 70);
      mGrd.addColorStop(0, "#a1887f");
      mGrd.addColorStop(1, "#6d4c41");
      ctx.fillStyle = mGrd;
      ctx.beginPath();
      ctx.ellipse(centerX, moundY, 80, 25, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#fff";
      ctx.fillRect(centerX - 25, moundY - 2, 50, 6);
      drawPitcher(centerX, moundY);
      ctx.strokeStyle = "rgba(255,255,255,0.9)";
      ctx.lineWidth = 4;
      ctx.strokeRect(centerX - 100, g.height * 0.8, 60, 110);
      ctx.strokeRect(centerX + 40, g.height * 0.8, 60, 110);
      ctx.fillStyle = "#fff";
      ctx.beginPath();
      ctx.moveTo(centerX - 25, g.height * 0.87);
      ctx.lineTo(centerX + 25, g.height * 0.87);
      ctx.lineTo(centerX + 25, g.height * 0.9);
      ctx.lineTo(centerX, g.height * 0.93);
      ctx.lineTo(centerX - 25, g.height * 0.9);
      ctx.fill();
    };

    const drawBatterAndBat = () => {
      const batterX = g.width / 2 + 75;
      const batterY = g.height * 0.88;
      ctx.save();
      ctx.translate(batterX, batterY);
      const s = g.bat.progress;
      const torsoRot = s < 1.0 ? s * 0.15 : 0.15;
      const idleWiggle = g.bat.isSwinging ? 0 : Math.sin(Date.now() / 150) * 0.04;
      ctx.fillStyle = "#111";
      ctx.save();
      ctx.rotate(-torsoRot + idleWiggle * 0.4);
      ctx.beginPath();
      ctx.arc(0, -130, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-22, -112);
      ctx.lineTo(22, -112);
      ctx.lineTo(28, -45);
      ctx.lineTo(-28, -45);
      ctx.fill();
      ctx.fillRect(-24, -45, 16, 50);
      ctx.fillRect(8, -45, 16, 50);
      ctx.restore();
      ctx.save();
      ctx.translate(-18, -100);
      const swingAngle = s * Math.PI * 1.55;
      const baseAngle = -Math.PI / 2 + idleWiggle;
      ctx.rotate(baseAngle + swingAngle);
      const armLen = 50 + (s > 0.5 ? (s - 0.5) * 15 : 0);
      ctx.fillRect(0, -9, armLen, 18);
      const batStartX = armLen - 12;
      ctx.fillStyle = "#2b1d0e";
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(batStartX, -7, 35, 14, 3);
      else ctx.rect(batStartX, -7, 35, 14);
      ctx.fill();
      const grad = ctx.createLinearGradient(batStartX + 35, 0, batStartX + 165, 0);
      grad.addColorStop(0, "#5d4037");
      grad.addColorStop(0.5, "#d7ccc8");
      grad.addColorStop(1, "#8d6e63");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(batStartX + 35, -7);
      ctx.lineTo(batStartX + 155, -16);
      ctx.quadraticCurveTo(batStartX + 175, 0, batStartX + 155, 16);
      ctx.lineTo(batStartX + 35, 7);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,0.2)";
      ctx.fillRect(batStartX + 55, -3, 85, 3);
      ctx.restore();
      ctx.restore();
    };

    const update = () => {
      const homeY = g.height * 0.85;
      const startY = g.height * PITCHER_Y_RATIO - 50;
      const sfx = createSfx(g.audioCtx);

      if (g.gameState === "pitching") {
        g.ball.z += g.ball.vz;
        g.ball.x += Math.sin(g.ball.z * 10) * g.ball.curve;
        g.ball.y = startY + g.ball.z * (homeY - startY);
        if (g.ball.z > 1.1) {
          g.ball.active = false;
          g.gameState = "waiting";
          sfx.miss();
          setTimeout(startWindup, 1000);
        }
      } else if (g.gameState === "flying") {
        g.ball.x += g.ball.vx;
        g.ball.y += g.ball.vy;
        g.ball.z += g.ball.vz;
        g.ball.vy += 0.6;
        g.ballTrail.push({ x: g.ball.x, y: g.ball.y, z: g.ball.z });
        if (g.ballTrail.length > 30) g.ballTrail.shift();
        if (g.ball.y > g.height + 200 || g.ball.y < -g.height * 6 || g.ball.z < -4.0) {
          g.ball.active = false;
          g.gameState = "waiting";
          g.ballTrail = [];
          g.pitcherFrame = 0;
          setTimeout(startWindup, 1200);
        }
      }

      if (g.bat.isSwinging) {
        g.bat.progress += 0.08;
        if (g.bat.progress >= 2.0) {
          g.bat.isSwinging = false;
          g.bat.progress = 0;
        }
      }

      g.particles.forEach((p) => {
        p.x += p.vx;
        p.y += p.vy;
        p.life -= 0.04;
      });
      g.particles = g.particles.filter((p) => p.life > 0);
      g.shakeAmount *= 0.85;
    };

    const draw = () => {
      ctx.save();
      if (g.shakeAmount > 0.5) {
        ctx.translate((Math.random() - 0.5) * g.shakeAmount, (Math.random() - 0.5) * g.shakeAmount);
      }
      const horizon = g.height * HORIZON_Y_RATIO;
      const skyGrad = ctx.createLinearGradient(0, 0, 0, horizon);
      skyGrad.addColorStop(0, "#2196F3");
      skyGrad.addColorStop(1, "#E1F5FE");
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, g.width, horizon);
      drawStands(horizon);
      drawFieldLayer(horizon);
      if (g.ball.active) {
        g.ballTrail.forEach((t, i) => {
          const size = Math.max(0, (8 + t.z * 50) * (i / 30));
          ctx.fillStyle = `rgba(255,255,255,${i / 60})`;
          ctx.beginPath();
          ctx.arc(t.x, t.y, size, 0, Math.PI * 2);
          ctx.fill();
        });
        const ballSize = Math.max(2, 8 + g.ball.z * 50);
        ctx.shadowBlur = Math.max(0, g.ball.z * 25);
        ctx.shadowColor = "white";
        ctx.fillStyle = "#fff";
        ctx.beginPath();
        ctx.arc(g.ball.x, g.ball.y, ballSize, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
      }
      if (g.gameState === "pitching") {
        const targetY = g.height * 0.85;
        const ringSize = Math.max(0, g.width * 0.45 * (1 - g.ball.z / 0.9));
        if (g.ball.z < 1.0) {
          ctx.strokeStyle = `hsla(${210 - g.ball.z * 180}, 100%, 50%, ${0.2 + g.ball.z * 0.8})`;
          ctx.lineWidth = 12;
          ctx.beginPath();
          ctx.arc(g.width / 2, targetY, ringSize, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
      g.particles.forEach((p) => {
        ctx.fillStyle = p.color;
        ctx.globalAlpha = Math.max(0, p.life);
        ctx.fillRect(p.x, p.y, 6, 6);
      });
      ctx.globalAlpha = 1;
      drawBatterAndBat();
      ctx.restore();
    };

    const loop = () => {
      if (g.hitStopFrames > 0) {
        g.hitStopFrames--;
      } else {
        update();
      }
      draw();
      rafRef.current = requestAnimationFrame(loop);
    };

    setTimeout(startWindup, 1000);
    rafRef.current = requestAnimationFrame(loop);

    return () => {
      window.removeEventListener("resize", resize);
      window.removeEventListener("touchstart", act);
      window.removeEventListener("mousedown", act);
      cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const containerStyle = {
    position: "relative",
    width: "100vw",
    height: "100vh",
    overflow: "hidden",
    margin: 0,
    background: "#87CEEB",
    fontFamily: "'Impact', 'Arial Black', sans-serif",
    touchAction: "manipulation",
    userSelect: "none",
  };

  const uiPanelStyle = {
    position: "absolute",
    top: 20,
    width: "100%",
    display: "flex",
    justifyContent: "space-around",
    pointerEvents: "none",
    zIndex: 100,
  };

  const statBoxStyle = {
    background: "linear-gradient(180deg, rgba(255,255,255,0.95) 0%, rgba(220,220,220,0.95) 100%)",
    border: "2px solid #1b5e20",
    padding: "8px 20px",
    borderRadius: 12,
    color: "#1b5e20",
    boxShadow: "0 8px 16px rgba(0,0,0,0.2)",
    textAlign: "center",
  };

  const messageStyle = {
    position: "absolute",
    top: "40%",
    left: "50%",
    transform: message.active ? "translate(-50%, -50%) scale(1)" : "translate(-50%, -50%) scale(0)",
    fontSize: "clamp(3rem, 12vw, 7rem)",
    fontWeight: 900,
    color: message.color,
    textShadow: "0 0 20px rgba(255,255,255,0.8), 6px 6px 0px #c62828, 10px 10px 20px rgba(0,0,0,0.5)",
    pointerEvents: "none",
    zIndex: 200,
    fontStyle: "italic",
    transition: "transform 0.2s cubic-bezier(0.175, 0.885, 0.32, 1.5)",
  };

  return (
    <div style={containerStyle}>
      <canvas ref={canvasRef} style={{ display: "block" }} />
      <div style={uiPanelStyle}>
        <div style={statBoxStyle}>
          <div style={{ fontSize: 10, fontFamily: "sans-serif", fontWeight: "bold", letterSpacing: "0.1em", color: "rgba(22,101,52,0.6)" }}>
            トータルスコア
          </div>
          <div style={{ fontSize: "1.875rem", lineHeight: 1, marginTop: 4 }}>
            {score.toString().padStart(6, "0")}
          </div>
        </div>
        <div style={statBoxStyle}>
          <div style={{ fontSize: 10, fontFamily: "sans-serif", fontWeight: "bold", letterSpacing: "0.1em", color: "rgba(22,101,52,0.6)" }}>
            ホームラン数
          </div>
          <div style={{ fontSize: "1.875rem", lineHeight: 1, marginTop: 4 }}>{hrCount}</div>
        </div>
      </div>
      <div style={messageStyle}>{message.text}</div>
    </div>
  );
}
