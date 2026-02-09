import React, { useState, useRef, useEffect, useCallback } from "react";
import { migrateToSecureNumber, setSecureNumber, getSecureString, setSecureString } from "../src/utils/storage.js";

const TARGET = 5;
const HIT_POINTS = 5;
const ROUNDS = 5;
const MIN_MS = 500;
const MAX_MS = 1200;
const MIN_MS_WHEN_FIVE = 2000;
const PB_KEY = "hitfive_pb";

const BGM_BPM = 92;
const BGM_BEAT_S = 60 / BGM_BPM;
const BGM_BARS = 8;
const BGM_LOOP_DURATION_S = BGM_BARS * 4 * BGM_BEAT_S;

const BGM_NOTE = {
  D1: 36.7, E1: 41.2, F1: 43.7, G1: 49, A1: 55, Bb1: 58.3, Gs1: 51.9, Cs2: 69.3,
  F4: 349.2, G4: 392, Gs4: 415.3, A4: 440, Bb4: 466.2, C5: 523.3, Cs5: 554.4, D5: 587.3, E5: 659.3, G5: 784, Bb5: 932.3,
  D4: 293.7, D2: 73.4, F2: 87.3, A2: 110, C3: 130.8, E3: 164.8, Bb2: 116.5, D3: 146.8, F3: 174.6, A3: 220, C4: 261.6,
  G2: 98, Cs3: 138.6, G3: 196, Bb3: 233.1,
};

function scheduleBgmLoop(ctx, masterGain, startTime) {
  const b = BGM_BEAT_S;
  const t = (bar, beat) => startTime + (bar * 4 + beat) * b;
  const te = (bar, beat, eighth) => startTime + (bar * 4 + beat + eighth * 0.5) * b;
  const lowpass = (node, cutoff = 600) => {
    const f = ctx.createBiquadFilter();
    f.type = "lowpass";
    f.frequency.value = cutoff;
    node.connect(f);
    return f;
  };

  const chordVoicings = [
    [73.4, 87.3, 110, 130.8, 164.8],
    [116.5, 146.8, 174.6, 220, 261.6],
    [98, 116.5, 146.8, 174.6, 220],
    [110, 138.6, 164.8, 196, 233.1],
    [73.4, 87.3, 110, 130.8, 164.8],
    [110, 174.6, 220, 261.6, 329.6],
    [116.5, 146.8, 174.6, 220, 261.6],
    [110, 138.6, 164.8, 196, 233.1],
  ];

  for (let bar = 0; bar < BGM_BARS; bar++) {
    const start = t(bar, 0);
    const end = start + 3.7 * b;
    chordVoicings[bar].forEach((freq) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.connect(g);
      lowpass(g, 520).connect(masterGain);
      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, start);
      g.gain.setValueAtTime(0, start);
      g.gain.linearRampToValueAtTime(0.032, start + 0.06);
      g.gain.setValueAtTime(0.032, end - 0.2);
      g.gain.exponentialRampToValueAtTime(0.001, end);
      osc.start(start);
      osc.stop(end);
    });
  }

  const bassNotes = [
    [BGM_NOTE.D1, BGM_NOTE.A1, BGM_NOTE.D1],
    [BGM_NOTE.Bb1, BGM_NOTE.F1, BGM_NOTE.Bb1],
    [BGM_NOTE.G1, BGM_NOTE.D1, BGM_NOTE.G1],
    [BGM_NOTE.A1, BGM_NOTE.E1, BGM_NOTE.A1, BGM_NOTE.Gs1, BGM_NOTE.A1],
    [BGM_NOTE.D1, BGM_NOTE.A1, BGM_NOTE.D1],
    [BGM_NOTE.A1, BGM_NOTE.A1, BGM_NOTE.A1],
    [BGM_NOTE.Bb1, BGM_NOTE.F1, BGM_NOTE.Bb1],
    [BGM_NOTE.A1, BGM_NOTE.E1, BGM_NOTE.A1, BGM_NOTE.Gs1, BGM_NOTE.A1],
  ];
  const bassTimes = [
    [[0, 0], [0, 1], [0, 2]],
    [[1, 0], [1, 1], [1, 2]],
    [[2, 0], [2, 1], [2, 2]],
    [[3, 0], [3, 1], [3, 2], [3, 3], [3, 3.5]],
    [[4, 0], [4, 1], [4, 2]],
    [[5, 0], [5, 1], [5, 2]],
    [[6, 0], [6, 1], [6, 2]],
    [[7, 0], [7, 1], [7, 2], [7, 3], [7, 3.5]],
  ];
  bassNotes.forEach((notes, bar) => {
    const times = bassTimes[bar];
    notes.forEach((freq, i) => {
      const [br, bt] = times[i];
      const start = bt === 3.5 ? te(br, 3, 1) : te(br, bt, 0);
      const len = (bt >= 3 && (br === 3 || br === 7)) ? 0.25 * b : 0.6 * b;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.connect(g);
      lowpass(g, 200).connect(masterGain);
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, start);
      g.gain.setValueAtTime(0, start);
      g.gain.linearRampToValueAtTime(0.2, start + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, start + len);
      osc.start(start);
      osc.stop(start + len);
    });
  });

  const melody = [
    { bar: 0, events: [[1, 0, BGM_NOTE.A4, 0.25], [1, 0.5, BGM_NOTE.Bb4, 0.25], [2, 0, BGM_NOTE.C5, 0.5], [3, 0, BGM_NOTE.A4, 0.25], [3, 0.5, BGM_NOTE.F4, 0.25]] },
    { bar: 1, events: [[0, 0, BGM_NOTE.D4, 0.5], [1, 0, BGM_NOTE.F4, 0.25], [1, 0.5, BGM_NOTE.G4, 0.25], [2, 0, BGM_NOTE.A4, 0.5], [3, 0, BGM_NOTE.F4, 0.5]] },
    { bar: 2, events: [[0, 1, BGM_NOTE.G4, 0.25], [1, 0, BGM_NOTE.A4, 0.25], [1, 0.5, BGM_NOTE.Bb4, 0.25], [1, 0, BGM_NOTE.D5, 0.5], [2, 0, BGM_NOTE.C5, 0.25], [2, 0.5, BGM_NOTE.Bb4, 0.25], [3, 0, BGM_NOTE.A4, 0.25], [3, 0.5, BGM_NOTE.G4, 0.25]] },
    { bar: 3, events: [[0, 0, BGM_NOTE.Cs5, 0.25], [0, 0.5, BGM_NOTE.D5, 0.25], [0, 1, BGM_NOTE.Cs5, 0.25], [0, 1.5, BGM_NOTE.Bb4, 0.25], [1, 0, BGM_NOTE.A4, 0.5], [2, 0.5, BGM_NOTE.Gs4, 0.25], [2, 1, BGM_NOTE.A4, 0.25], [2, 1.5, BGM_NOTE.Bb4, 0.25], [3, 0, BGM_NOTE.A4, 0.5]] },
    { bar: 4, events: [[1, 0, BGM_NOTE.A4, 0.25], [1, 0.5, BGM_NOTE.Bb4, 0.25], [2, 0, BGM_NOTE.C5, 0.5], [3, 0, BGM_NOTE.A4, 0.25], [3, 0.5, BGM_NOTE.F4, 0.25]] },
    { bar: 5, events: [[0, 0, BGM_NOTE.A4, 0.5], [1, 0, BGM_NOTE.C5, 0.25], [1, 0.5, BGM_NOTE.D5, 0.25], [2, 0, BGM_NOTE.E5, 0.5], [3, 0, BGM_NOTE.C5, 0.5]] },
    { bar: 6, events: [[2, 0, BGM_NOTE.F4, 0.25], [2, 0.5, BGM_NOTE.G4, 0.25], [3, 0, BGM_NOTE.A4, 0.5], [3, 0.5, BGM_NOTE.D5, 0.25], [3, 1, BGM_NOTE.C5, 0.25]] },
    { bar: 7, events: [[0, 0, BGM_NOTE.Cs5, 0.25], [0, 0.5, BGM_NOTE.D5, 0.25], [0, 1, BGM_NOTE.Cs5, 0.25], [0, 1.5, BGM_NOTE.Bb4, 0.25], [1, 0, BGM_NOTE.A4, 0.5], [2, 0.5, BGM_NOTE.Gs4, 0.25], [2, 1, BGM_NOTE.A4, 0.25], [2, 1.5, BGM_NOTE.Bb4, 0.25], [2, 2, BGM_NOTE.A4, 0.25]] },
  ];
  melody.forEach(({ bar, events }) => {
    events.forEach(([beat, eighth, freq, lenBeats]) => {
      const start = te(bar, beat, eighth);
      const len = lenBeats * b;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.connect(g);
      lowpass(g, 2800).connect(masterGain);
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, start);
      g.gain.setValueAtTime(0, start);
      g.gain.linearRampToValueAtTime(0.055, start + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, start + Math.min(len, 0.25));
      osc.start(start);
      osc.stop(start + len);
    });
  });

  for (let bar = 0; bar < BGM_BARS; bar++) {
    for (let beat = 0; beat < 4; beat++) {
      [0, 0.5].forEach((eighth) => {
        const start = te(bar, beat, eighth);
        const buf = ctx.createBuffer(1, ctx.sampleRate * 0.018, ctx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (data.length * 0.2));
        const src = ctx.createBufferSource();
        src.buffer = buf;
        const g = ctx.createGain();
        src.connect(g);
        lowpass(g, 1800).connect(masterGain);
        g.gain.setValueAtTime(0.012, start);
        g.gain.exponentialRampToValueAtTime(0.001, start + 0.016);
        src.start(start);
        src.stop(start + 0.018);
      });
    }
  }

  [[0, 3, 1], [3, 0, 0], [7, 0, 0]].forEach(([bar, beat, eighth]) => {
    const start = te(bar, beat, eighth);
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.connect(g);
    osc.type = "sine";
    osc.frequency.setValueAtTime(bar === 0 ? BGM_NOTE.E5 : BGM_NOTE.A5, start);
    g.gain.setValueAtTime(0, start);
    g.gain.linearRampToValueAtTime(0.04, start + 0.01);
    g.gain.exponentialRampToValueAtTime(0.001, start + 0.08);
    g.connect(masterGain);
    osc.start(start);
    osc.stop(start + 0.08);
  });
}

function useHitFiveSounds() {
  const ctxRef = useRef(null);
  const bgmMasterGainRef = useRef(null);
  const bgmIntervalRef = useRef(null);
  const getCtx = useCallback(() => {
    if (!ctxRef.current) ctxRef.current = new (window.AudioContext || window.webkitAudioContext)();
    return ctxRef.current;
  }, []);

  const playClick = useCallback(() => {
    try {
      const ctx = getCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.type = "sine";
      osc.frequency.setValueAtTime(800, ctx.currentTime);
      gain.gain.setValueAtTime(0.052, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.04);
      osc.start(ctx.currentTime);
      osc.stop(ctx.currentTime + 0.04);
    } catch (_) {}
  }, [getCtx]);

  const playHit = useCallback((level = 1) => {
    try {
      const ctx = getCtx();
      const t0 = ctx.currentTime;
      const t = levelProgress(level);
      const levelBoost = 1 + Math.min(level, 300) / 300 * 0.6;
      const gain1 = (0.2 + t * 0.22) * levelBoost;
      const gain2 = (0.1 + t * 0.14) * levelBoost;
      const pitch2 = 1319 + t * 600;
      const pitch2End = 2093 + t * 700;

      const buf = ctx.createBuffer(1, ctx.sampleRate * 0.02, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const gClick = ctx.createGain();
      src.connect(gClick);
      gClick.connect(ctx.destination);
      gClick.gain.setValueAtTime(0.18 * Math.min(levelBoost, 1.8), t0);
      gClick.gain.exponentialRampToValueAtTime(0.001, t0 + 0.02);
      src.start(t0);
      src.stop(t0 + 0.02);

      const oscLow = ctx.createOscillator();
      const gLow = ctx.createGain();
      oscLow.connect(gLow);
      gLow.connect(ctx.destination);
      oscLow.type = "sine";
      oscLow.frequency.setValueAtTime(58, t0);
      oscLow.frequency.setValueAtTime(48, t0 + 0.1);
      gLow.gain.setValueAtTime((0.08 + t * 0.1) * levelBoost, t0);
      gLow.gain.exponentialRampToValueAtTime(0.001, t0 + 0.12);
      oscLow.start(t0);
      oscLow.stop(t0 + 0.12);

      const osc1 = ctx.createOscillator();
      const g1 = ctx.createGain();
      osc1.connect(g1);
      g1.connect(ctx.destination);
      osc1.type = "sine";
      osc1.frequency.setValueAtTime(523, t0);
      osc1.frequency.setValueAtTime(784, t0 + 0.06);
      g1.gain.setValueAtTime(gain1, t0);
      g1.gain.exponentialRampToValueAtTime(0.001, t0 + 0.1);
      osc1.start(t0);
      osc1.stop(t0 + 0.1);

      const osc2 = ctx.createOscillator();
      const g2 = ctx.createGain();
      osc2.connect(g2);
      g2.connect(ctx.destination);
      osc2.type = "sine";
      osc2.frequency.setValueAtTime(pitch2, t0 + 0.08);
      osc2.frequency.exponentialRampToValueAtTime(pitch2End, t0 + 0.18);
      g2.gain.setValueAtTime(0, t0 + 0.08);
      g2.gain.linearRampToValueAtTime(gain2, t0 + 0.1);
      g2.gain.exponentialRampToValueAtTime(0.001, t0 + 0.22);
      osc2.start(t0 + 0.08);
      osc2.stop(t0 + 0.22);

      if (t > 0.2) {
        const osc3 = ctx.createOscillator();
        const g3 = ctx.createGain();
        osc3.connect(g3);
        g3.connect(ctx.destination);
        osc3.type = "sine";
        osc3.frequency.setValueAtTime(2637 + t * 800, t0 + 0.12);
        osc3.frequency.exponentialRampToValueAtTime(3200 + t * 400, t0 + 0.2);
        g3.gain.setValueAtTime(0, t0 + 0.12);
        g3.gain.linearRampToValueAtTime((0.04 + t * 0.12) * levelBoost, t0 + 0.14);
        g3.gain.exponentialRampToValueAtTime(0.001, t0 + 0.28);
        osc3.start(t0 + 0.12);
        osc3.stop(t0 + 0.28);
      }
      if (t > 0.5) {
        const osc4 = ctx.createOscillator();
        const g4 = ctx.createGain();
        osc4.connect(g4);
        g4.connect(ctx.destination);
        osc4.type = "triangle";
        osc4.frequency.setValueAtTime(200 - t * 30, t0);
        osc4.frequency.setValueAtTime(150 - t * 20, t0 + 0.05);
        g4.gain.setValueAtTime((0.02 + t * 0.08) * levelBoost, t0);
        g4.gain.exponentialRampToValueAtTime(0.001, t0 + 0.08);
        osc4.start(t0);
        osc4.stop(t0 + 0.08);
      }
      const oscTail = ctx.createOscillator();
      const gTail = ctx.createGain();
      oscTail.connect(gTail);
      gTail.connect(ctx.destination);
      oscTail.type = "sine";
      oscTail.frequency.setValueAtTime(2637 + t * 400, t0 + 0.1);
      oscTail.frequency.exponentialRampToValueAtTime(3200, t0 + 0.35);
      gTail.gain.setValueAtTime(0, t0 + 0.1);
      gTail.gain.linearRampToValueAtTime((0.03 + t * 0.04) * levelBoost, t0 + 0.14);
      gTail.gain.exponentialRampToValueAtTime(0.001, t0 + 0.38);
      oscTail.start(t0 + 0.1);
      oscTail.stop(t0 + 0.38);
    } catch (_) {}
  }, [getCtx]);

  const playMiss = useCallback(() => {
    try {
      const ctx = getCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.type = "triangle";
      osc.frequency.setValueAtTime(90, ctx.currentTime);
      osc.frequency.setValueAtTime(60, ctx.currentTime + 0.06);
      gain.gain.setValueAtTime(0.12, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.08);
      osc.start(ctx.currentTime);
      osc.stop(ctx.currentTime + 0.08);
    } catch (_) {}
  }, [getCtx]);

  const playBestUpdate = useCallback(() => {
    try {
      const ctx = getCtx();
      const t0 = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.type = "sine";
      osc.frequency.setValueAtTime(880, t0);
      osc.frequency.exponentialRampToValueAtTime(1760, t0 + 0.15);
      gain.gain.setValueAtTime(0, t0);
      gain.gain.linearRampToValueAtTime(0.12, t0 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.25);
      osc.start(t0);
      osc.stop(t0 + 0.25);
    } catch (_) {}
  }, [getCtx]);

  const startBgm = useCallback(() => {
    const run = () => {
      try {
        const ctx = getCtx();
        if (bgmMasterGainRef.current) return;
        const master = ctx.createGain();
        master.gain.setValueAtTime(1, ctx.currentTime);
        master.connect(ctx.destination);
        bgmMasterGainRef.current = master;
        const now = ctx.currentTime;
        scheduleBgmLoop(ctx, master, now);
        scheduleBgmLoop(ctx, master, now + BGM_LOOP_DURATION_S);
        bgmIntervalRef.current = setInterval(() => {
          if (bgmMasterGainRef.current && ctxRef.current) scheduleBgmLoop(ctxRef.current, bgmMasterGainRef.current, ctxRef.current.currentTime + BGM_LOOP_DURATION_S);
        }, BGM_LOOP_DURATION_S * 1000);
      } catch (_) {}
    };
    try {
      const ctx = getCtx();
      if (ctx.state === "suspended") {
        ctx.resume().then(run).catch(() => {});
      } else {
        run();
      }
    } catch (_) {}
  }, [getCtx]);

  const stopBgm = useCallback(() => {
    if (bgmIntervalRef.current) {
      clearInterval(bgmIntervalRef.current);
      bgmIntervalRef.current = null;
    }
    try {
      const ctx = ctxRef.current;
      const master = bgmMasterGainRef.current;
      if (ctx && master) master.gain.setValueAtTime(0, ctx.currentTime);
      bgmMasterGainRef.current = null;
    } catch (_) {}
  }, []);

  return { playClick, playHit, playMiss, playBestUpdate, startBgm, stopBgm };
}

function rand19() {
  return 1 + Math.floor(Math.random() * 9);
}

function randDelay() {
  return MIN_MS + Math.floor(Math.random() * (MAX_MS - MIN_MS + 1));
}

function delayFor(nextNumber) {
  const base = randDelay();
  return nextNumber === TARGET ? Math.max(base, MIN_MS_WHEN_FIVE) : base;
}

/** レベル1〜を0〜1にマッピング（減衰曲線） */
function levelProgress(level) {
  const L = Math.max(1, Math.min(level, 400));
  return 1 - Math.exp(-L / 28);
}

/** 演出のインフレ率（レベルでどんどん増加、はみ出しOK） */
function inflationFactor(level) {
  return Math.min(level / 12, 40);
}

/** 進行度からヒットアニメ段階を返す（1〜5） */
function hitAnimTier(level) {
  const t = levelProgress(level);
  if (t < 0.2) return 1;
  if (t < 0.4) return 2;
  if (t < 0.6) return 3;
  if (t < 0.8) return 4;
  return 5;
}

const HIT_STOP_BASE_MS = 95;
const HIT_STOP_MAX_MS = 220;
const VIBE_MIN_MS = 25;
const VIBE_MAX_MS = 100;
const FIRST_TIME_DEMO_KEY = "hitfive_demo_done";

export default function HitFive() {
  const [state, setState] = useState("ready");
  const [num, setNum] = useState(1);
  const [score, setScore] = useState(0);
  const [displayScore, setDisplayScore] = useState(0);
  const [fivesShown, setFivesShown] = useState(0);
  const [hitCount, setHitCount] = useState(0);
  const [maxConsecutiveHits, setMaxConsecutiveHits] = useState(0);
  const [feedback, setFeedback] = useState(null);
  const [feedbackKey, setFeedbackKey] = useState(0);
  const [sparkle, setSparkle] = useState(false);
  const [hitStop, setHitStop] = useState(false);
  const [showGoldenRing, setShowGoldenRing] = useState(false);
  const [hitLevel, setHitLevel] = useState(1);
  const [pb, setPb] = useState(null);
  useEffect(() => {
    migrateToSecureNumber(PB_KEY, -1).then((v) => setPb(v >= 0 ? v : null));
  }, []);
  const [prevPb, setPrevPb] = useState(null);
  const [isNewBest, setIsNewBest] = useState(false);
  const [showReadyDemo, setShowReadyDemo] = useState(false);
  const [demoStep, setDemoStep] = useState(0);

  const timerRef = useRef(null);
  const sparkleTimerRef = useRef(null);
  const scoreRef = useRef(0);
  const fivesShownRef = useRef(0);
  const numRef = useRef(1);
  const hitCountRef = useRef(0);
  const consecutiveRef = useRef(0);
  const maxConsecutiveRef = useRef(0);
  const feedbackTimeoutRef = useRef(null);
  const countSinceLastFiveRef = useRef(0);
  const resultTapLockRef = useRef(0);
  const { playClick, playHit, playMiss, playBestUpdate, startBgm } = useHitFiveSounds();
  const playClickRef = useRef(playClick);
  playClickRef.current = playClick;

  scoreRef.current = score;
  fivesShownRef.current = fivesShown;
  numRef.current = num;
  hitCountRef.current = hitCount;
  maxConsecutiveRef.current = maxConsecutiveHits;
  consecutiveRef.current = Math.min(consecutiveRef.current, 999);

  const demoTimersRef = useRef([]);
  useEffect(() => {
    if (state !== "ready") return;
    let cancelled = false;
    getSecureString(FIRST_TIME_DEMO_KEY, "").then((val) => {
      if (cancelled) return;
      if (val !== "") {
        setShowReadyDemo(false);
        return;
      }
      setShowReadyDemo(true);
      setDemoStep(0);
      const timers = demoTimersRef.current;
      timers.push(setTimeout(() => !cancelled && setDemoStep(1), 500));
      timers.push(setTimeout(() => !cancelled && setDemoStep(2), 1000));
      timers.push(setTimeout(() => !cancelled && setDemoStep(3), 1500));
      timers.push(
        setTimeout(() => {
          if (cancelled) return;
          setDemoStep(0);
          void setSecureString(FIRST_TIME_DEMO_KEY, "1");
          setShowReadyDemo(false);
        }, 2200)
      );
    });
    return () => {
      cancelled = true;
      demoTimersRef.current.forEach(clearTimeout);
      demoTimersRef.current = [];
    };
  }, [state]);

  useEffect(() => {
    if (state !== "playing") return;

    const first = rand19();
    numRef.current = first;
    setNum(first);
    setSparkle(false);
    if (first === TARGET) {
      fivesShownRef.current = 1;
      setFivesShown(1);
      countSinceLastFiveRef.current = 0;
    } else {
      fivesShownRef.current = 0;
      setFivesShown(0);
      countSinceLastFiveRef.current = 1;
    }

    const showNext = () => {
      if (fivesShownRef.current >= ROUNDS) return;
      const currentWasFive = numRef.current === TARGET;
      if (currentWasFive) consecutiveRef.current = 0;

      setSparkle(true);
      sparkleTimerRef.current = window.setTimeout(() => {
        sparkleTimerRef.current = null;
        const next = countSinceLastFiveRef.current >= 4 ? TARGET : rand19();
        numRef.current = next;
        setNum(next);
        setSparkle(false);
        playClickRef.current();
        if (next === TARGET) {
          fivesShownRef.current += 1;
          setFivesShown((f) => f + 1);
          countSinceLastFiveRef.current = 0;
        } else {
          countSinceLastFiveRef.current += 1;
        }
        if (fivesShownRef.current < ROUNDS) {
          timerRef.current = window.setTimeout(showNext, delayFor(next));
        }
      }, 50);
    };

    timerRef.current = window.setTimeout(showNext, delayFor(first));

    return () => {
      if (timerRef.current != null) window.clearTimeout(timerRef.current);
      if (sparkleTimerRef.current != null) window.clearTimeout(sparkleTimerRef.current);
      timerRef.current = null;
      sparkleTimerRef.current = null;
    };
  }, [state]);

  useEffect(() => {
    if (state !== "playing" || fivesShown < ROUNDS) return;
    if (timerRef.current != null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (sparkleTimerRef.current != null) {
      window.clearTimeout(sparkleTimerRef.current);
      sparkleTimerRef.current = null;
    }
    setDisplayScore(scoreRef.current);
    const s = scoreRef.current;
    setPb((prev) => {
      const best = prev === null ? s : Math.max(prev, s);
      if (best > prev) void setSecureNumber(PB_KEY, best);
      return best;
    });
    setPrevPb(pb);
    const newBest = (pb === null && s > 0) || (pb !== null && s > pb);
    setIsNewBest(newBest);
    if (newBest) playBestUpdate();
    resultTapLockRef.current = Date.now() + 2000;
    setState("result");
  }, [fivesShown, state, playBestUpdate]);

  const scheduleClearFeedback = () => {
    if (feedbackTimeoutRef.current) clearTimeout(feedbackTimeoutRef.current);
    feedbackTimeoutRef.current = setTimeout(() => {
      setFeedback(null);
      feedbackTimeoutRef.current = null;
    }, 480);
  };

  const tap = () => {
    if (state === "ready") {
      void setSecureString(FIRST_TIME_DEMO_KEY, "1");
      setShowReadyDemo(false);
      startBgm();
      setState("playing");
      setScore(0);
      setDisplayScore(0);
      scoreRef.current = 0;
      setFivesShown(0);
      fivesShownRef.current = 0;
      setHitCount(0);
      setMaxConsecutiveHits(0);
      hitCountRef.current = 0;
      consecutiveRef.current = 0;
      maxConsecutiveRef.current = 0;
      setFeedback(null);
      setShowGoldenRing(false);
      setHitStop(false);
      return;
    }
    if (state === "playing") {
      const currentNum = numRef.current;
      if (currentNum === TARGET) {
        consecutiveRef.current += 1;
        const newMax = Math.max(maxConsecutiveRef.current, consecutiveRef.current);
        maxConsecutiveRef.current = newMax;
        setMaxConsecutiveHits(newMax);
        hitCountRef.current += 1;
        const level = hitCountRef.current;
        setHitCount((h) => h + 1);
        setHitLevel(level);
        setFeedbackKey((k) => k + 1);
        setFeedback({ type: "hit" });
        scheduleClearFeedback();
        setHitStop(true);
        setShowGoldenRing(true);
        playHit(level);
        try {
          if (typeof navigator !== "undefined" && navigator.vibrate) {
            const vibeMs = VIBE_MIN_MS + levelProgress(level) * (VIBE_MAX_MS - VIBE_MIN_MS) + Math.min(level, 250) * 0.12;
            navigator.vibrate(Math.round(Math.min(vibeMs, 120)));
          }
        } catch (_) {}
        const hitStopMs = HIT_STOP_BASE_MS + levelProgress(level) * (HIT_STOP_MAX_MS - HIT_STOP_BASE_MS) + Math.min(level, 300) * 0.25;
        setTimeout(() => {
          setHitStop(false);
          setShowGoldenRing(false);
        }, hitStopMs);
        const newScore = scoreRef.current + HIT_POINTS;
        scoreRef.current = newScore;
        setScore(newScore);
        const start = displayScore;
        const end = newScore;
        const duration = 170;
        const startTime = performance.now();
        const tick = () => {
          const t = Math.min((performance.now() - startTime) / duration, 1);
          const eased = 1 - (1 - t) * (1 - t);
          setDisplayScore(Math.round(start + (end - start) * eased));
          if (t < 1) requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      } else {
        consecutiveRef.current = 0;
        playMiss();
        setFeedbackKey((k) => k + 1);
        setFeedback({ type: "miss", value: currentNum });
        scheduleClearFeedback();
        setScore((s) => {
          const n = s - currentNum;
          scoreRef.current = n;
          return n;
        });
        setDisplayScore(scoreRef.current);
      }
      return;
    }
    if (state === "result") {
      if (Date.now() < resultTapLockRef.current) return;
      setState("ready");
    }
  };

  const isHit = feedback?.type === "hit";
  const isMiss = feedback?.type === "miss";

  return (
    <div
      onClick={tap}
      style={{
        width: "100vw",
        minHeight: "100vh",
        height: "100dvh",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        background: "linear-gradient(165deg, #0c0b14 0%, #0a0912 40%, #080710 100%)",
        color: "#c4c4c8",
        fontFamily: "system-ui, sans-serif",
        userSelect: "none",
        cursor: "pointer",
        touchAction: "manipulation",
        position: "relative",
        overflow: "visible",
        padding: "clamp(12px, 3vw, 24px)",
        boxSizing: "border-box",
      }}
    >
      {/* ビネット：外周を暗く */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          background: "radial-gradient(ellipse 80% 70% at 50% 45%, transparent 40%, rgba(0,0,0,0.6) 100%)",
          pointerEvents: "none",
          zIndex: 0,
        }}
      />
      {/* ベルベット質感：極薄ノイズ */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          backgroundImage: "url(\"data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\")",
          opacity: 0.03,
          mixBlendMode: "overlay",
          pointerEvents: "none",
          zIndex: 0,
        }}
      />
      {/* 斜め上から細いスポットライト */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          background: "linear-gradient(145deg, rgba(120,100,180,0.06) 0%, transparent 35%, transparent 100%)",
          pointerEvents: "none",
          zIndex: 0,
        }}
      />
      {/* 霞（ヘイズ）極薄 */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          background: "radial-gradient(ellipse 100% 80% at 50% 30%, rgba(140,120,180,0.04) 0%, transparent 60%)",
          pointerEvents: "none",
          zIndex: 0,
        }}
      />
      <style>{`
        @keyframes hitfive-breathe {
          0%, 100% { opacity: 0.06; transform: scale(1); }
          50% { opacity: 0.12; transform: scale(1.02); }
        }
        @keyframes hitfive-tap-pulse {
          0%, 100% { opacity: 0.7; transform: scale(1); }
          50% { opacity: 1; transform: scale(1.03); }
        }
        @keyframes hitfive-gate-border {
          0%, 100% { opacity: 0.4; box-shadow: 0 0 0 1px rgba(212,175,55,0.35), inset 0 0 0 1px rgba(212,175,55,0.08); }
          50% { opacity: 0.85; box-shadow: 0 0 0 2px rgba(212,175,55,0.5), 0 0 28px rgba(180,140,60,0.15), inset 0 0 0 1px rgba(212,175,55,0.2); }
        }
        @keyframes hitfive-copy-glow {
          0%, 100% { opacity: 0.82; text-shadow: 0 0 12px rgba(212,175,55,0.15), 0 0 24px rgba(212,175,55,0.06); letter-spacing: 0.02em; }
          50% { opacity: 1; text-shadow: 0 0 16px rgba(212,175,55,0.28), 0 0 32px rgba(212,175,55,0.12); letter-spacing: 0.06em; }
        }
        @keyframes hitfive-impact-flash {
          0% { opacity: 0; }
          15% { opacity: 0.85; }
          100% { opacity: 0; }
        }
        @keyframes hitfive-hit-thud {
          0%, 100% { transform: translateX(0) translateY(0); }
          25% { transform: translateX(3px) translateY(-1px); }
          50% { transform: translateX(-3px) translateY(1px); }
          75% { transform: translateX(1px) translateY(0); }
        }
        @keyframes hitfive-saturation-pop {
          0%, 100% { filter: saturate(1); opacity: 1; }
          20% { filter: saturate(1.35); opacity: 1; }
        }
        @keyframes hitfive-hit {
          0% { transform: scale(0.96); filter: brightness(1); }
          8% { transform: scale(1.12); filter: brightness(1.25); }
          25% { transform: scale(1.38); filter: brightness(1.45); }
          50% { transform: scale(1.16); filter: brightness(1.25); }
          75% { transform: scale(1.26); filter: brightness(1.2); }
          100% { transform: scale(1); filter: brightness(1); }
        }
        @keyframes hitfive-hit-2 {
          0% { transform: scale(0.95); filter: brightness(1); }
          8% { transform: scale(1.15); filter: brightness(1.3); }
          25% { transform: scale(1.45); filter: brightness(1.55); }
          50% { transform: scale(1.2); filter: brightness(1.3); }
          100% { transform: scale(1); filter: brightness(1); }
        }
        @keyframes hitfive-hit-3 {
          0% { transform: scale(0.94); filter: brightness(1); }
          6% { transform: scale(1.18); filter: brightness(1.35); }
          22% { transform: scale(1.55); filter: brightness(1.65); }
          50% { transform: scale(1.22); filter: brightness(1.35); }
          100% { transform: scale(1); filter: brightness(1); }
        }
        @keyframes hitfive-hit-4 {
          0% { transform: scale(0.93); filter: brightness(1); }
          5% { transform: scale(1.2); filter: brightness(1.4); }
          20% { transform: scale(1.62); filter: brightness(1.75); }
          50% { transform: scale(1.24); filter: brightness(1.4); }
          100% { transform: scale(1); filter: brightness(1); }
        }
        @keyframes hitfive-hit-5 {
          0% { transform: scale(0.92); filter: brightness(1); }
          5% { transform: scale(1.22); filter: brightness(1.45); }
          18% { transform: scale(1.68); filter: brightness(1.85); }
          48% { transform: scale(1.26); filter: brightness(1.45); }
          100% { transform: scale(1); filter: brightness(1); }
        }
        @keyframes hitfive-frame-pulse {
          0%, 100% { opacity: 0.5; }
          50% { opacity: 0.75; }
        }
        @keyframes hitfive-miss-shake {
          0%, 100% { transform: translateX(0); }
          50% { transform: translateX(-3px); }
        }
        @keyframes hitfive-miss-flash {
          0% { opacity: 0; }
          15% { opacity: 0.28; }
          100% { opacity: 0; }
        }
        @keyframes hitfive-sparkle {
          0%, 100% { filter: drop-shadow(0 0 2px rgba(251,191,36,0)); }
          50% { filter: drop-shadow(0 0 8px rgba(251,191,36,0.9)); }
        }
        @keyframes hitfive-golden-ring {
          0% { transform: translate(-50%,-50%) scale(0.3); opacity: 0.9; }
          100% { transform: translate(-50%,-50%) scale(var(--ring-scale, 1.5)); opacity: 0; }
        }
        @keyframes hitfive-aura-expand {
          0% { transform: translate(-50%,-50%) scale(0.2); opacity: var(--aura-opacity, 0.5); }
          100% { transform: translate(-50%,-50%) scale(var(--aura-scale, 2)); opacity: 0; }
        }
        @keyframes hitfive-golden-ring-2 {
          0% { transform: translate(-50%,-50%) scale(0.2); opacity: 0.6; }
          100% { transform: translate(-50%,-50%) scale(var(--ring-scale-2, 2)); opacity: 0; }
        }
        @keyframes hitfive-hit-flash {
          0% { opacity: 0; }
          15% { opacity: var(--flash-opacity, 0.4); }
          100% { opacity: 0; }
        }
        @keyframes hitfive-burst-out {
          0% { transform: translate(-50%,-50%) scale(0); opacity: 0.95; }
          15% { opacity: 1; }
          100% { transform: translate(-50%,-50%) translate(var(--bx), var(--by)) scale(1); opacity: 0; }
        }
        @keyframes hitfive-pop-up {
          0% { transform: translateY(0) scale(0.8); opacity: 1; }
          100% { transform: translateY(-50px) scale(1.2); opacity: 0; }
        }
        @keyframes hitfive-stamp-in {
          0% { transform: translate(-50%,-50%) scale(1.5); opacity: 1; filter: brightness(1.4); }
          25% { transform: translate(-50%,-50%) scale(1); opacity: 1; filter: brightness(1); }
          40% { transform: translate(-50%,-50%) scale(1.08); opacity: 1; }
          60% { transform: translate(-50%,-50%) scale(0.98); opacity: 1; }
          100% { transform: translate(-50%,-50%) scale(1); opacity: 1; }
        }
        @keyframes hitfive-pop-down {
          0% { transform: translateY(0) scale(0.8); opacity: 1; }
          100% { transform: translateY(24px) scale(1); opacity: 0; }
        }
        @keyframes hitfive-result-panel {
          0% { transform: scale(0.92); opacity: 0; }
          50% { transform: scale(1.02); opacity: 1; }
          100% { transform: scale(1); opacity: 1; }
        }
        @keyframes hitfive-result-label {
          0% { opacity: 0; letter-spacing: 0.3em; }
          100% { opacity: 0.7; letter-spacing: 0.15em; }
        }
        @keyframes hitfive-result-score {
          0% { transform: scale(0.4); opacity: 0; filter: brightness(0.5); }
          55% { transform: scale(1.12); opacity: 1; filter: brightness(1.15); }
          75% { transform: scale(0.98); opacity: 1; filter: brightness(1); }
          100% { transform: scale(1); opacity: 1; filter: brightness(1); }
        }
        @keyframes hitfive-result-line {
          0% { opacity: 0; transform: translateY(6px); }
          100% { opacity: 1; transform: translateY(0); }
        }
        @keyframes hitfive-result-cta {
          0% { opacity: 0; }
          100% { opacity: 0.72; }
        }
        @keyframes hitfive-result-cta-pulse {
          0%, 100% { opacity: 0.72; }
          50% { opacity: 0.92; }
        }
        @keyframes hitfive-stamp {
          0% { transform: scale(2.2); opacity: 0; filter: brightness(1.5); }
          35% { transform: scale(1.05); opacity: 1; filter: brightness(1.1); }
          55% { transform: scale(0.97); opacity: 1; }
          100% { transform: scale(1); opacity: 1; filter: brightness(1); }
        }
      `}</style>
      {state === "ready" && (
        <div
          style={{
            position: "absolute",
            inset: 0,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            flexDirection: "column",
            zIndex: 1,
          }}
        >
          <div
            style={{
              position: "absolute",
              inset: 0,
              background: "radial-gradient(ellipse 75% 70% at 50% 45%, transparent 0%, rgba(8,12,28,0.5) 70%, rgba(4,6,18,0.85) 100%)",
              pointerEvents: "none",
            }}
          />
          <div
            style={{
              position: "absolute",
              top: "clamp(20px, 4vw, 32px)",
              left: "50%",
              transform: "translateX(-50%)",
              fontSize: "clamp(10px, 2.2vw, 14px)",
              letterSpacing: "0.2em",
              color: "rgba(212,175,55,0.4)",
              fontWeight: 500,
            }}
          >
            PRIVATE TABLE
          </div>
          <div
            style={{
              position: "absolute",
              inset: "clamp(60px, 15vmin, 120px)",
              borderRadius: "clamp(16px, 4vmin, 28px)",
              border: "1px solid rgba(212,175,55,0.25)",
              animation: "hitfive-gate-border 3.5s ease-in-out infinite",
              pointerEvents: "none",
            }}
          />
          <div
            style={{
              position: "absolute",
              fontSize: "clamp(140px, 42vmin, 280px)",
              fontWeight: 800,
              color: "rgba(255,255,255,0.12)",
              pointerEvents: "none",
              animation: "hitfive-breathe 3s ease-in-out infinite",
            }}
          >
            5
          </div>
          <div
            style={{
              fontSize: "clamp(22px, 5.5vw, 32px)",
              fontWeight: 600,
              textAlign: "center",
              color: "rgba(230,212,180,0.95)",
              animation: "hitfive-copy-glow 3s ease-in-out infinite",
            }}
          >
            5のときだけタップ
          </div>
          {pb !== null && (
            <div style={{ fontSize: "clamp(13px, 3vw, 17px)", opacity: 0.45, marginTop: "clamp(24px, 5vw, 36px)", fontWeight: 400 }}>BEST {pb}</div>
          )}
          <div
            style={{
              fontSize: "clamp(14px, 3.5vw, 18px)",
              opacity: 0.75,
              marginTop: "clamp(28px, 6vw, 44px)",
              letterSpacing: "0.05em",
              animation: "hitfive-tap-pulse 2s ease-in-out infinite",
            }}
          >
            タップしてスタート
          </div>
        </div>
      )}

      {state === "ready" && showReadyDemo && (
        <div
          style={{
            position: "absolute",
            inset: 0,
            background: "rgba(0,0,0,0.72)",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 2,
          }}
        >
          <div style={{ fontSize: "clamp(80px, 22vmin, 160px)", fontWeight: 800, color: "#64748b", marginBottom: "clamp(16px, 4vw, 24px)" }}>
            {demoStep === 0 ? "5" : demoStep === 1 ? "3" : demoStep === 2 ? "7" : "5"}
          </div>
          {demoStep === 3 && (
            <div
              style={{
                fontSize: "clamp(22px, 5vw, 32px)",
                color: "#fbbf24",
                fontWeight: 700,
                animation: "hitfive-tap-pulse 0.4s ease-out",
              }}
            >
              5でタップ！
            </div>
          )}
        </div>
      )}

      {isMiss && (
        <div
          key={`miss-${feedback.value}`}
          style={{
            position: "absolute",
            inset: 0,
            background: "rgba(88, 28, 39, 0.32)",
            pointerEvents: "none",
            zIndex: 1,
            animation: "hitfive-miss-flash 0.28s ease-out forwards",
          }}
        />
      )}

      {state === "playing" && (
        <>
          <div style={{ display: "flex", alignItems: "center", gap: "clamp(12px, 3vw, 20px)", marginBottom: "clamp(16px, 4vw, 28px)", zIndex: 1, minHeight: "clamp(28px, 6vw, 40px)" }}>
            <span style={{ fontSize: "clamp(12px, 2.8vw, 16px)", fontWeight: 500, letterSpacing: "0.05em", opacity: 0.6 }}>SCORE</span>
            <span style={{ fontSize: "clamp(15px, 3.5vw, 20px)", fontWeight: 600, fontVariantNumeric: "tabular-nums" }}>{displayScore}</span>
            <span style={{ width: "clamp(16px, 4vw, 24px)" }} />
            <div style={{ display: "flex", gap: "clamp(6px, 1.5vw, 10px)" }}>
              {Array.from({ length: ROUNDS }, (_, i) => (
                <div
                  key={i}
                  style={{
                    width: "clamp(22px, 5vw, 32px)",
                    height: "clamp(22px, 5vw, 32px)",
                    borderRadius: "50%",
                    background: i < fivesShown ? "radial-gradient(circle at 30% 30%, rgba(212,175,55,0.95), rgba(160,120,40,0.9))" : "rgba(255,255,255,0.08)",
                    border: i < fivesShown ? "1px solid rgba(255,220,120,0.4)" : "1px solid rgba(255,255,255,0.15)",
                    boxShadow: i < fivesShown ? "inset 0 1px 0 rgba(255,255,255,0.2), 0 1px 2px rgba(0,0,0,0.4)" : "none",
                  }}
                />
              ))}
            </div>
            <span style={{ fontSize: "clamp(12px, 2.8vw, 16px)", opacity: 0.5 }}>{fivesShown}/{ROUNDS}</span>
          </div>
          {hitStop && (
            <div
              style={{
                position: "absolute",
                inset: 0,
                background: "rgba(0,0,0,0.28)",
                pointerEvents: "none",
                zIndex: 2,
              }}
            />
          )}
          {showGoldenRing && (() => {
            const t = levelProgress(hitLevel);
            const inf = inflationFactor(hitLevel);
            const infMult = 1 + inf * 0.4;
            const ringScale = (1.4 + t * 1.4) * infMult;
            const ring2Scale = (2 + t * 1.2) * infMult;
            const particleCount = Math.min(4 + Math.floor(t * 18) + Math.floor(inf * 2.5), 120);
            const particleAngleCount = Math.max(12, particleCount);
            const particleR = (60 + t * 80) * (1 + inf * 0.12);
            const flashOp = Math.min(0.2 + t * 0.45 + inf * 0.015, 0.95);
            return (
              <>
                <div
                  style={{
                    position: "absolute",
                    inset: 0,
                    background: "radial-gradient(circle at center, rgba(255,240,200,0.9) 0%, rgba(251,191,36,0.4) 30%, transparent 70%)",
                    pointerEvents: "none",
                    zIndex: 2,
                    animation: "hitfive-impact-flash 0.06s ease-out forwards",
                    opacity: Math.min(0.85 + inf * 0.02, 1),
                  }}
                />
                <div
                  style={{
                    position: "absolute",
                    inset: 0,
                    background: "rgba(255,230,180,0.25)",
                    mixBlendMode: "saturation",
                    pointerEvents: "none",
                    zIndex: 2,
                    animation: "hitfive-hit-flash 0.35s ease-out forwards",
                    ["--flash-opacity"]: Math.min(0.5 + inf * 0.02, 1),
                  }}
                />
                <div
                  style={{
                    position: "absolute",
                    inset: 0,
                    background: "radial-gradient(circle at center, rgba(251,191,36,0.2) 0%, transparent 65%)",
                    pointerEvents: "none",
                    zIndex: 2,
                    animation: "hitfive-hit-flash 0.4s ease-out forwards",
                    ["--flash-opacity"]: flashOp,
                  }}
                />
                <div
                  style={{
                    position: "absolute",
                    left: "50%",
                    top: "50%",
                    width: "min(320px, 85vmin)",
                    height: "min(320px, 85vmin)",
                    borderRadius: "50%",
                    background: "radial-gradient(circle, rgba(251,191,36,0.4) 0%, rgba(251,191,36,0.15) 40%, transparent 70%)",
                    pointerEvents: "none",
                    zIndex: 2,
                    animation: "hitfive-aura-expand 0.6s ease-out forwards",
                    ["--aura-scale"]: (1.8 + t * 1.5) * infMult,
                    ["--aura-opacity"]: Math.min(0.4 + t * 0.4 + inf * 0.01, 0.95),
                  }}
                />
                <div
                  style={{
                    position: "absolute",
                    left: "50%",
                    top: "50%",
                    width: "min(240px, 65vmin)",
                    height: "min(240px, 65vmin)",
                    borderRadius: "50%",
                    border: `${Math.min(3 + Math.floor(t * 4) + Math.floor(inf * 0.3), 20)}px solid rgba(251,191,36,0.85)`,
                    pointerEvents: "none",
                    zIndex: 3,
                    animation: "hitfive-golden-ring 0.5s ease-out forwards",
                    ["--ring-scale"]: ringScale,
                  }}
                />
                {t > 0.1 && (
                  <div
                    style={{
                      position: "absolute",
                      left: "50%",
                      top: "50%",
                      width: "min(240px, 65vmin)",
                      height: "min(240px, 65vmin)",
                      borderRadius: "50%",
                      border: "3px solid rgba(251,204,100,0.6)",
                      pointerEvents: "none",
                      zIndex: 3,
                      animation: "hitfive-golden-ring-2 0.7s ease-out forwards",
                      ["--ring-scale-2"]: ring2Scale,
                    }}
                  />
                )}
                {t > 0.15 &&
                  Array.from({ length: particleCount }, (_, i) => {
                    const a = (i / particleAngleCount) * Math.PI * 2;
                    const r = particleR;
                    const bx = Math.cos(a) * r;
                    const by = Math.sin(a) * r;
                    return (
                      <div
                        key={i}
                        style={{
                          position: "absolute",
                          left: "50%",
                          top: "50%",
                          width: Math.min(6 + Math.floor(t * 4) + Math.floor(inf * 0.4), 24),
                          height: Math.min(6 + Math.floor(t * 4) + Math.floor(inf * 0.4), 24),
                          borderRadius: "50%",
                          background: "rgba(251,191,36,0.9)",
                          boxShadow: "0 0 6px rgba(251,191,36,0.8)",
                          pointerEvents: "none",
                          zIndex: 4,
                          animation: "hitfive-burst-out 0.5s ease-out forwards",
                          ["--bx"]: `${bx}px`,
                          ["--by"]: `${by}px`,
                        }}
                      />
                    );
                  })}
              </>
            );
          })()}
          {/* 台の窓：薄い金の枠（z-index 高めで5を最前面に） */}
          <div
            style={{
              padding: "clamp(28px, 8vw, 56px) clamp(40px, 12vw, 80px)",
              borderRadius: "clamp(12px, 3vw, 20px)",
              border: "1px solid rgba(212,175,55,0.35)",
              boxShadow: "inset 0 0 0 1px rgba(255,220,120,0.08)",
              animation: isHit ? "hitfive-hit-thud 0.05s ease-out" : "hitfive-frame-pulse 4s ease-in-out infinite",
              position: "relative",
              zIndex: 10,
            }}
          >
            <div
              key={feedbackKey}
              style={{
                position: "relative",
                animation: isMiss ? "hitfive-miss-shake 0.25s ease-out" : "none",
              }}
            >
              <div
                style={{
                  position: "relative",
                  display: "inline-block",
                  transform: num === TARGET ? `scale(${1 + levelProgress(hitCount) * 0.5 + Math.min(hitCount - 1, 400) * 0.018})` : "scale(1)",
                  transition: "transform 0.12s ease-out",
                }}
              >
                {/* +5は背面、5は常に手前。クリック中は5をさらに手前に */}
                {isHit && (
                  <div
                    style={{
                      position: "absolute",
                      left: "50%",
                      top: "50%",
                      transform: `translate(-50%, -50%) scale(${1 + Math.min(inflationFactor(hitLevel) * 0.08, 2.5)})`,
                      pointerEvents: "none",
                      zIndex: 1,
                    }}
                  >
                    <div
                      style={{
                        fontSize: `clamp(28px, ${6 + Math.min(hitLevel, 80) * 0.08}vmin, 72px)`,
                        fontWeight: 800,
                        color: "rgba(230,190,80,0.95)",
                        animation: "hitfive-stamp-in 0.5s ease-out forwards",
                        textShadow: "0 0 8px rgba(251,191,36,0.6)",
                      }}
                    >
                      +{HIT_POINTS}
                    </div>
                  </div>
                )}
                <div
                  style={{
                    position: "relative",
                    zIndex: isHit ? 50 : 20,
                    transform: isHit && num === TARGET ? "scale(1.06)" : "scale(1)",
                    transition: "transform 0.08s ease-out",
                  }}
                >
                  <div
                    style={{
                      fontSize: "clamp(88px, 28vmin, 200px)",
                      fontWeight: 800,
                      lineHeight: 1,
                      color: num === TARGET ? (isHit ? "#e5b227" : "#8b6914") : "#4a5568",
                      transition: "color 0.08s",
                      animation: sparkle ? "hitfive-sparkle 0.05s ease-out" : isHit ? (hitAnimTier(hitLevel) <= 1 ? "hitfive-hit 0.5s ease-out" : `hitfive-hit-${hitAnimTier(hitLevel)} 0.5s ease-out`) : "none",
                      textShadow: num === TARGET
                        ? (isHit ? "0 0 0 10px rgba(0,0,0,0.95), 0 0 0 18px rgba(0,0,0,0.88), 0 0 0 26px rgba(0,0,0,0.6), 0 0 24px rgba(251,191,36,0.7)" : "0 0 0 10px rgba(0,0,0,0.95), 0 0 0 18px rgba(0,0,0,0.88), 0 0 0 26px rgba(0,0,0,0.55), 0 0 0 1px rgba(212,175,55,0.4)")
                        : "none",
                    }}
                  >
                    {num}
                  </div>
                </div>
              {isMiss && (
                <>
                  <div
                    style={{
                      position: "absolute",
                      left: "50%",
                      top: "40%",
                      transform: "translate(-50%, -50%)",
                      fontSize: "clamp(14px, 3.5vw, 22px)",
                      fontWeight: 600,
                      color: "rgba(180,140,140,0.95)",
                      pointerEvents: "none",
                      animation: "hitfive-pop-down 0.4s ease-out forwards",
                    }}
                  >
                    ちがう！
                  </div>
                  {feedback?.value != null && (
                    <div
                      style={{
                        position: "absolute",
                        left: "50%",
                        top: "58%",
                        transform: "translate(-50%, -50%)",
                        fontSize: "clamp(24px, 6vmin, 44px)",
                        fontWeight: 800,
                        color: "rgba(160,100,100,0.95)",
                        pointerEvents: "none",
                        animation: "hitfive-pop-down 0.45s ease-out forwards",
                      }}
                    >
                      -{feedback.value}
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
          </div>
        </>
      )}

      {state === "result" && (
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            zIndex: 1,
          }}
        >
          <div
            style={{
              padding: "clamp(36px, 8vw, 56px) clamp(44px, 10vw, 72px)",
              borderRadius: "clamp(16px, 4vw, 24px)",
              border: "1px solid rgba(212,175,55,0.25)",
              background: "rgba(0,0,0,0.35)",
              boxShadow: "inset 0 0 0 1px rgba(255,255,255,0.03), 0 8px 32px rgba(0,0,0,0.4)",
              animation: "hitfive-result-panel 0.4s cubic-bezier(0.34, 1.2, 0.64, 1) forwards",
            }}
          >
            <div
              style={{
                fontSize: "clamp(11px, 2.5vw, 16px)",
                letterSpacing: "0.2em",
                fontWeight: 500,
                animation: "hitfive-result-label 0.35s ease-out 0.05s forwards",
                opacity: 0,
              }}
            >
              RESULT
            </div>
            <div
              style={{
                fontSize: "clamp(56px, 18vmin, 120px)",
                fontWeight: 800,
                marginTop: "clamp(14px, 3vw, 24px)",
                letterSpacing: "0.02em",
                fontVariantNumeric: "tabular-nums",
                color: "#e8e6e3",
                textShadow: "0 0 40px rgba(251,191,36,0.15)",
                animation: "hitfive-result-score 0.5s cubic-bezier(0.34, 1.3, 0.64, 1) 0.15s forwards",
                opacity: 0,
              }}
            >
              {displayScore}
            </div>
            <div
              style={{
                fontSize: "clamp(14px, 3.2vw, 20px)",
                marginTop: "clamp(18px, 4vw, 28px)",
                color: "rgba(200,195,188,0.9)",
                animation: "hitfive-result-line 0.35s ease-out 0.35s forwards",
                opacity: 0,
              }}
            >
              {hitCount} / {ROUNDS} HIT
            </div>
            {maxConsecutiveHits > 0 && (
              <div
                style={{
                  fontSize: "clamp(11px, 2.5vw, 15px)",
                  marginTop: 8,
                  color: "rgba(180,175,170,0.8)",
                  letterSpacing: "0.08em",
                  animation: "hitfive-result-line 0.35s ease-out 0.45s forwards",
                  opacity: 0,
                }}
              >
                MAX COMBO {maxConsecutiveHits}
              </div>
            )}
            {isNewBest && (
              <div
                style={{
                  marginTop: "clamp(20px, 4vw, 32px)",
                  padding: "clamp(8px, 2vw, 14px) clamp(18px, 4vw, 28px)",
                  fontSize: "clamp(11px, 2.5vw, 15px)",
                  fontWeight: 700,
                  letterSpacing: "0.22em",
                  color: "rgba(230,200,100,0.98)",
                  border: "1px solid rgba(212,175,55,0.55)",
                  boxShadow: "0 0 20px rgba(251,191,36,0.2)",
                  animation: "hitfive-stamp 0.45s cubic-bezier(0.34, 1.2, 0.64, 1) 0.5s forwards",
                  opacity: 0,
                }}
              >
                HOUSE RECORD
              </div>
            )}
            {pb !== null && !isNewBest && (
              <div
                style={{
                  fontSize: "clamp(11px, 2.5vw, 15px)",
                  marginTop: "clamp(14px, 3vw, 22px)",
                  color: "rgba(160,155,150,0.7)",
                  animation: "hitfive-result-line 0.3s ease-out 0.5s forwards",
                  opacity: 0,
                }}
              >
                BEST {pb}
              </div>
            )}
          </div>
          <div
            style={{
              fontSize: "clamp(14px, 3.2vw, 18px)",
              marginTop: "clamp(28px, 6vw, 44px)",
              color: "rgba(200,195,188,0.9)",
              animation: "hitfive-result-cta 0.4s ease-out 0.7s forwards, hitfive-result-cta-pulse 2.5s ease-in-out 1.2s infinite",
              opacity: 0,
            }}
          >
            タップでもう一度
          </div>
          <div
            style={{
              fontSize: "clamp(11px, 2.5vw, 14px)",
              marginTop: "clamp(8px, 2vw, 14px)",
              color: "rgba(160,155,150,0.5)",
              animation: "hitfive-result-cta 0.4s ease-out 0.85s forwards",
              opacity: 0,
            }}
          >
            上スワイプで次へ
          </div>
        </div>
      )}
    </div>
  );
}
