import React, { useEffect, useMemo, useRef, useState } from "react";
import { migrateToSecureNumber, setSecureNumber } from "../src/utils/storage.js";

export default function BurstMeter() {
  // ========= Tunables =========
  const GAME_MS = 30_000;

  const HOLD_DEBOUNCE_MS = 60; // 長押し開始の微小遅延（スワイプと干渉しにくくする）
  const HOLD_MOVE_CANCEL_PX = 12; // これ以上動いたら「スワイプ/ドラッグ」とみなして長押し開始キャンセル
  const STUN_MS = 1_000;

  // ゲージ増加（後半ほど速い＝怖い）
  const BASE_RATE = 22; // g=0のときの毎秒増加
  const SLOPE_RATE = 0.18; // gに応じて増える（大きいほど怖い）

  // 危険ゾーン（予告→発動）
  const WARN_MS = 600;
  const ACTIVE_MS = 1_000;
  const OD_MULT = 2.8;
  const OD_BONUS = 0.2;

  const OD_GAP_MIN = 2_500;
  const OD_GAP_MAX = 7_000;
  const OD_START_GRACE_MS = 2_000;
  const OD_AFTER_BURST_GRACE_MS = 2_000;

  // コンボ（ノーバースト連続リリース）
  const COMBO_START = 3;
  const COMBO_STEP = 0.02;
  const COMBO_CAP = 0.2;

  // ========= Helpers =========
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const randBetween = (min, max) => min + Math.random() * (max - min);

  // ========= Audio =========
  const audioRef = useRef({ ctx: null, enabled: true, primed: false });

  const primeAudio = async () => {
    const a = audioRef.current;
    if (!a.primed) {
      try {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (!Ctx) return;
        a.ctx = new Ctx();
        a.primed = true;
      } catch {
        return;
      }
    }
    try {
      if (a.ctx && a.ctx.state === "suspended") {
        await a.ctx.resume();
      }
    } catch {
      // ignore
    }
  };

  const beep = (freq = 440, dur = 0.06, gain = 0.05) => {
    const a = audioRef.current;
    if (!a.enabled || !a.primed || !a.ctx) return;

    const ctx = a.ctx;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();

    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, now);

    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(gain, now + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    osc.connect(g);
    g.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + dur + 0.02);
  };

  // ========= Game State (refs for smooth updates) =========
  const modeRef = useRef("READY"); // READY | PLAYING | STUN | RESULT
  const pressedRef = useRef(false);

  const pointerIdRef = useRef(null);
  const downPosRef = useRef({ x: 0, y: 0 });
  const movedTooMuchRef = useRef(false);

  const gaugeRef = useRef(0);
  const scoreRef = useRef(0);
  const maxReleaseRef = useRef(0);
  const burstsRef = useRef(0);
  const safeStreakRef = useRef(0);

  const startAtRef = useRef(0);
  const endAtRef = useRef(0);
  const stunUntilRef = useRef(0);

  const zoneRef = useRef({
    phase: "none", // none | warn | active
    phaseUntil: 0,
    nextAt: 0,
  });

  const rafRef = useRef(0);
  const lastTickRef = useRef(0);
  const lastUiPushRef = useRef(0);

  const holdTimerRef = useRef(0);
  const holdPendingRef = useRef(false);

  // PB
  const [pb, setPb] = useState(0);
  useEffect(() => {
    migrateToSecureNumber("burstmeter_pb", 0).then(setPb);
  }, []);

  // UI snapshot
  const [ui, setUi] = useState(() => ({
    mode: "READY",
    timeLeft: 30.0,
    gauge: 0,
    score: 0,
    zone: "none",
    comboMul: 1.0,
    maxRelease: 0,
    bursts: 0,
    message: "",
    soundOn: true,
  }));

  const comboMul = () => {
    const s = safeStreakRef.current;
    if (s < COMBO_START) return 1;
    const steps = s - (COMBO_START - 1);
    return 1 + Math.min(COMBO_CAP, steps * COMBO_STEP);
  };

  const scheduleNextZone = (now, extraDelay = 0) => {
    const z = zoneRef.current;
    z.phase = "none";
    z.phaseUntil = 0;
    z.nextAt = now + randBetween(OD_GAP_MIN, OD_GAP_MAX) + extraDelay;
  };

  const pushUi = (now, force = false) => {
    const since = now - lastUiPushRef.current;
    if (!force && since < 33) return; // ~30fps
    lastUiPushRef.current = now;

    const mode = modeRef.current;
    const timeLeft =
      mode === "READY" ? 30.0 : Math.max(0, (endAtRef.current - now) / 1000);
    const z = zoneRef.current;

    let message = "";
    if (mode === "READY") message = "HOLD TO CHARGE";
    else if (mode === "RESULT") message = "TAP TO RETRY";
    else if (mode === "STUN") message = "BURST! +0";
    else if (z.phase === "warn") message = "DANGER INCOMING";
    else if (z.phase === "active") message = "OVERDRIVE";

    setUi((prev) => ({
      ...prev,
      mode,
      timeLeft,
      gauge: gaugeRef.current,
      score: scoreRef.current,
      zone: z.phase,
      comboMul: comboMul(),
      maxRelease: maxReleaseRef.current,
      bursts: burstsRef.current,
      message,
      soundOn: audioRef.current.enabled,
    }));
  };

  const startGame = (now) => {
    modeRef.current = "PLAYING";
    pressedRef.current = false;

    gaugeRef.current = 0;
    scoreRef.current = 0;
    maxReleaseRef.current = 0;
    burstsRef.current = 0;
    safeStreakRef.current = 0;

    startAtRef.current = now;
    endAtRef.current = now + GAME_MS;
    stunUntilRef.current = 0;

    const z = zoneRef.current;
    z.phase = "none";
    z.phaseUntil = 0;
    z.nextAt = now + OD_START_GRACE_MS + randBetween(1_800, 3_800);

    beep(220, 0.08, 0.05);
    pushUi(now, true);
  };

  const endGame = (now) => {
    modeRef.current = "RESULT";
    pressedRef.current = false;

    const finalScore = scoreRef.current;
    const prevPb = pb;
    if (finalScore > prevPb) {
      void setSecureNumber("burstmeter_pb", finalScore);
      setPb(finalScore);
    }

    beep(660, 0.08, 0.05);
    setTimeout(() => beep(880, 0.08, 0.04), 90);
    pushUi(now, true);
  };

  const resetToReady = () => {
    modeRef.current = "READY";
    pressedRef.current = false;

    pointerIdRef.current = null;
    movedTooMuchRef.current = false;
    holdPendingRef.current = false;
    clearTimeout(holdTimerRef.current);

    gaugeRef.current = 0;
    scoreRef.current = 0;
    maxReleaseRef.current = 0;
    burstsRef.current = 0;
    safeStreakRef.current = 0;

    startAtRef.current = 0;
    endAtRef.current = 0;
    stunUntilRef.current = 0;

    zoneRef.current = { phase: "none", phaseUntil: 0, nextAt: 0 };

    setUi((u) => ({
      ...u,
      mode: "READY",
      timeLeft: 30.0,
      gauge: 0,
      score: 0,
      zone: "none",
      comboMul: 1.0,
      maxRelease: 0,
      bursts: 0,
      message: "HOLD TO CHARGE",
    }));
  };

  const burst = (now) => {
    burstsRef.current += 1;
    safeStreakRef.current = 0;
    pressedRef.current = false;
    gaugeRef.current = 0;

    modeRef.current = "STUN";
    stunUntilRef.current = now + STUN_MS;

    // バースト直後は危険ゾーンを遅らせる（理不尽感カット）
    const z = zoneRef.current;
    const delay = OD_AFTER_BURST_GRACE_MS;
    if (z.nextAt < now + delay) z.nextAt = now + delay;

    beep(120, 0.12, 0.08);
    pushUi(now, true);
  };

  const release = (now) => {
    if (!pressedRef.current) return;
    pressedRef.current = false;

    const g = clamp(gaugeRef.current, 0, 200);
    const base = Math.floor(g);

    const z = zoneRef.current;
    const inOD = z.phase === "active";
    const bonus = inOD ? Math.floor(g * OD_BONUS) : 0;

    safeStreakRef.current += 1;
    const mul = comboMul();
    const raw = base + bonus;
    const gained = Math.max(0, Math.floor(raw * mul));

    scoreRef.current += gained;
    maxReleaseRef.current = Math.max(maxReleaseRef.current, base);
    gaugeRef.current = 0;

    beep(inOD ? 740 : 420, 0.05, 0.045);
    pushUi(now, true);
  };

  const beginCharge = (now) => {
    if (modeRef.current === "READY") startGame(now);
    if (modeRef.current === "RESULT") {
      resetToReady();
      return;
    }
    if (modeRef.current !== "PLAYING") return;
    if (now < stunUntilRef.current) return;

    pressedRef.current = true;
    beep(200, 0.03, 0.02);
  };

  const tick = (now) => {
    if (!lastTickRef.current) lastTickRef.current = now;
    const dt = Math.min(0.05, (now - lastTickRef.current) / 1000);
    lastTickRef.current = now;

    const mode = modeRef.current;

    if (mode === "PLAYING" || mode === "STUN") {
      if (now >= endAtRef.current) {
        endGame(now);
        return;
      }

      if (mode === "STUN" && now >= stunUntilRef.current) {
        modeRef.current = "PLAYING";
      }

      // 危険ゾーン制御
      const z = zoneRef.current;
      if (z.phase === "none" && z.nextAt && now >= z.nextAt) {
        z.phase = "warn";
        z.phaseUntil = now + WARN_MS;
        beep(520, 0.05, 0.04);
      } else if (z.phase === "warn" && now >= z.phaseUntil) {
        z.phase = "active";
        z.phaseUntil = now + ACTIVE_MS;
        beep(880, 0.05, 0.04);
      } else if (z.phase === "active" && now >= z.phaseUntil) {
        scheduleNextZone(now, 800);
        beep(360, 0.04, 0.03);
      }

      // チャージ中のゲージ更新
      if (modeRef.current === "PLAYING" && pressedRef.current) {
        const g = gaugeRef.current;
        const rate = BASE_RATE + SLOPE_RATE * g;
        const mult = zoneRef.current.phase === "active" ? OD_MULT : 1;
        const next = g + rate * mult * dt;
        gaugeRef.current = next;

        if (next > 100) burst(now);
      }
    }

    pushUi(now, false);
    rafRef.current = requestAnimationFrame(tick);
  };

  // ========= Input =========
  const handlePointerEnd = () => {
    clearTimeout(holdTimerRef.current);
    holdPendingRef.current = false;

    const now = performance.now();
    if (modeRef.current === "RESULT") {
      resetToReady();
      return;
    }
    release(now);
    pointerIdRef.current = null;
    movedTooMuchRef.current = false;
  };

  const onPointerDown = async (e) => {
    await primeAudio();

    if (modeRef.current === "RESULT") {
      resetToReady();
      return;
    }

    // 既に押下中 or 長押し判定待ちなら無視
    if (pressedRef.current || holdPendingRef.current) return;

    pointerIdRef.current = e.pointerId;
    movedTooMuchRef.current = false;
    downPosRef.current = { x: e.clientX, y: e.clientY };

    holdPendingRef.current = true;
    clearTimeout(holdTimerRef.current);

    holdTimerRef.current = window.setTimeout(() => {
      holdPendingRef.current = false;
      if (movedTooMuchRef.current) return; // スワイプっぽい動きなら開始しない
      beginCharge(performance.now());
    }, HOLD_DEBOUNCE_MS);
  };

  const onPointerMove = (e) => {
    if (!holdPendingRef.current) return;
    if (pointerIdRef.current == null) return;
    if (e.pointerId !== pointerIdRef.current) return;

    const dx = Math.abs(e.clientX - downPosRef.current.x);
    const dy = Math.abs(e.clientY - downPosRef.current.y);
    if (dx > HOLD_MOVE_CANCEL_PX || dy > HOLD_MOVE_CANCEL_PX) {
      movedTooMuchRef.current = true;
      clearTimeout(holdTimerRef.current);
      holdPendingRef.current = false;
    }
  };

  const onPointerUp = () => handlePointerEnd();
  const onPointerCancel = () => handlePointerEnd();

  // windowでも拾って離し漏れ防止（要素外で指を離しても止める）
  useEffect(() => {
    const up = (e) => {
      if (pointerIdRef.current == null) return;
      if (e.pointerId !== pointerIdRef.current) return;
      handlePointerEnd();
    };
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    return () => {
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Space key
  useEffect(() => {
    const down = async (e) => {
      if (e.code !== "Space") return;
      await primeAudio();

      if (modeRef.current === "RESULT") {
        resetToReady();
        return;
      }
      if (pressedRef.current || holdPendingRef.current) return;

      holdPendingRef.current = true;
      movedTooMuchRef.current = false;
      clearTimeout(holdTimerRef.current);

      holdTimerRef.current = window.setTimeout(() => {
        holdPendingRef.current = false;
        beginCharge(performance.now());
      }, HOLD_DEBOUNCE_MS);
    };

    const up = (e) => {
      if (e.code !== "Space") return;
      clearTimeout(holdTimerRef.current);
      holdPendingRef.current = false;
      release(performance.now());
    };

    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
    };
  }, []);

  // RAF loop
  useEffect(() => {
    rafRef.current = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafRef.current);
      clearTimeout(holdTimerRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ========= UI computed =========
  const gauge01 = clamp(ui.gauge, 0, 100) / 100;

  const ringStyle = useMemo(() => {
    const color =
      ui.zone === "active"
        ? "rgba(255, 80, 80, 0.95)"
        : ui.zone === "warn"
        ? "rgba(255, 210, 80, 0.95)"
        : "rgba(80, 220, 255, 0.95)";

    return {
      width: 280,
      height: 280,
      borderRadius: "50%",
      background: `conic-gradient(${color} ${gauge01 * 360}deg, rgba(255,255,255,0.12) 0deg)`,
      WebkitMaskImage: "radial-gradient(circle, transparent 58%, black 60%)",
      maskImage: "radial-gradient(circle, transparent 58%, black 60%)",
      filter: ui.mode === "STUN" ? "brightness(1.2)" : "none",
      transition: "filter 120ms linear",
    };
  }, [gauge01, ui.zone, ui.mode]);

  const containerStyle = useMemo(() => {
    const flash = ui.mode === "STUN" ? "rgba(255,255,255,0.12)" : "rgba(0,0,0,0)";
    return {
      height: "100vh",
      width: "100%",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      background:
        "radial-gradient(1200px 800px at 50% 35%, rgba(120,140,255,0.14), rgba(0,0,0,0) 60%), linear-gradient(180deg, rgba(12,12,18,1), rgba(8,8,10,1))",
      color: "white",
      fontFamily:
        'ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial, "Apple Color Emoji", "Segoe UI Emoji"',
      userSelect: "none",
      WebkitUserSelect: "none",
      WebkitTapHighlightColor: "transparent",
      touchAction: "manipulation",
      position: "relative",
      overflow: "hidden",
      boxShadow: `inset 0 0 0 1px rgba(255,255,255,0.05), inset 0 0 120px ${flash}`,
    };
  }, [ui.mode]);

  const shakeStyle = useMemo(() => {
    if (ui.mode !== "STUN") return {};
    return { animation: "bm_shake 220ms linear" };
  }, [ui.mode]);

  const scoreText = useMemo(() => ui.score.toLocaleString(), [ui.score]);
  const pbText = useMemo(() => pb.toLocaleString(), [pb]);

  const rank = useMemo(() => {
    const s = ui.mode === "RESULT" ? ui.score : pb;
    if (s >= 1300) return "SS";
    if (s >= 1100) return "S";
    if (s >= 900) return "A";
    if (s >= 700) return "B";
    return "C";
  }, [ui.mode, ui.score, pb]);

  const comboPct = useMemo(() => {
    const pct = Math.round((ui.comboMul - 1) * 100);
    return pct > 0 ? `+${pct}%` : "";
  }, [ui.comboMul]);

  // ========= Render =========
  return (
    <div
      style={containerStyle}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerCancel}
    >
      <style>{`
        @keyframes bm_shake {
          0% { transform: translate3d(0,0,0); }
          20% { transform: translate3d(-6px, 2px, 0); }
          40% { transform: translate3d(6px, -2px, 0); }
          60% { transform: translate3d(-4px, -1px, 0); }
          80% { transform: translate3d(4px, 1px, 0); }
          100% { transform: translate3d(0,0,0); }
        }
        @keyframes bm_pulse {
          0% { transform: scale(1); opacity: 0.85; }
          50% { transform: scale(1.03); opacity: 1; }
          100% { transform: scale(1); opacity: 0.85; }
        }
      `}</style>

      {/* Top HUD */}
      <div
        style={{
          position: "absolute",
          top: 14,
          left: 14,
          right: 14,
          display: "flex",
          justifyContent: "space-between",
          gap: 10,
          opacity: 0.92,
          fontSize: 13,
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
          <div style={{ letterSpacing: 0.5 }}>
            TIME{" "}
            <span style={{ fontVariantNumeric: "tabular-nums" }}>
              {ui.mode === "READY" ? "30.0" : ui.timeLeft.toFixed(1)}
            </span>
          </div>
          <div style={{ opacity: 0.8 }}>
            PB <span style={{ fontVariantNumeric: "tabular-nums" }}>{pbText}</span>
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 2 }}>
          <div style={{ letterSpacing: 0.5 }}>
            SCORE <span style={{ fontVariantNumeric: "tabular-nums" }}>{scoreText}</span>
          </div>
          <div style={{ opacity: 0.8 }}>
            BURSTS <span style={{ fontVariantNumeric: "tabular-nums" }}>{ui.bursts}</span>
          </div>
        </div>
      </div>

      {/* Sound toggle */}
      <button
        type="button"
        onPointerDown={(e) => e.stopPropagation()}
        onPointerUp={(e) => e.stopPropagation()}
        onPointerMove={(e) => e.stopPropagation()}
        onClick={async (e) => {
          e.stopPropagation();
          await primeAudio();
          audioRef.current.enabled = !audioRef.current.enabled;
          setUi((u) => ({ ...u, soundOn: audioRef.current.enabled }));
          beep(520, 0.05, 0.03);
        }}
        style={{
          position: "absolute",
          top: 14,
          right: 14,
          transform: "translateY(44px)",
          background: "rgba(255,255,255,0.08)",
          color: "white",
          border: "1px solid rgba(255,255,255,0.12)",
          borderRadius: 10,
          padding: "6px 10px",
          fontSize: 12,
          cursor: "pointer",
        }}
      >
        {ui.soundOn ? "Sound: ON" : "Sound: OFF"}
      </button>

      {/* Center */}
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 14, ...shakeStyle }}>
        <div style={{ position: "relative", width: 300, height: 300, display: "grid", placeItems: "center" }}>
          <div style={ringStyle} />

          <div
            style={{
              position: "absolute",
              width: 220,
              height: 220,
              borderRadius: "50%",
              background: "rgba(0,0,0,0.28)",
              border: "1px solid rgba(255,255,255,0.08)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flexDirection: "column",
              gap: 6,
              backdropFilter: "blur(6px)",
            }}
          >
            <div
              style={{
                fontSize: 56,
                fontWeight: 800,
                letterSpacing: -1,
                fontVariantNumeric: "tabular-nums",
                lineHeight: 1.0,
              }}
            >
              {Math.floor(clamp(ui.gauge, 0, 999))}
            </div>

            <div style={{ fontSize: 12, opacity: 0.8, letterSpacing: 1.2 }}>/ 100</div>

            {comboPct && ui.mode !== "READY" && ui.mode !== "RESULT" && (
              <div
                style={{
                  marginTop: 6,
                  padding: "6px 10px",
                  borderRadius: 999,
                  border: "1px solid rgba(255,255,255,0.14)",
                  background: "rgba(255,255,255,0.06)",
                  fontSize: 12,
                  letterSpacing: 0.6,
                }}
              >
                COMBO {comboPct}
              </div>
            )}
          </div>

          <div
            style={{
              position: "absolute",
              bottom: -8,
              left: 0,
              right: 0,
              textAlign: "center",
              fontSize: 14,
              letterSpacing: 1.2,
              opacity: 0.9,
              animation: ui.zone === "active" ? "bm_pulse 700ms ease-in-out infinite" : "none",
            }}
          >
            {ui.message}
          </div>
        </div>

        <div style={{ display: "flex", gap: 14, opacity: 0.88, fontSize: 12 }}>
          <div
            style={{
              padding: "8px 10px",
              borderRadius: 12,
              border: "1px solid rgba(255,255,255,0.10)",
              background: "rgba(255,255,255,0.05)",
            }}
          >
            Max Release{" "}
            <span style={{ fontVariantNumeric: "tabular-nums", fontWeight: 700 }}>
              {ui.maxRelease}
            </span>
          </div>
          <div
            style={{
              padding: "8px 10px",
              borderRadius: 12,
              border: "1px solid rgba(255,255,255,0.10)",
              background: "rgba(255,255,255,0.05)",
            }}
          >
            Rank <span style={{ fontWeight: 900, letterSpacing: 0.8 }}>{rank}</span>
          </div>
        </div>

        <div style={{ opacity: 0.55, fontSize: 12, textAlign: "center", maxWidth: 320, lineHeight: 1.35 }}>
          {ui.mode === "READY" && (
            <>
              Press &amp; hold to charge. Release to score.
              <br />
              Over 100 = <b>BURST</b> (+0).
            </>
          )}
          {ui.mode === "PLAYING" && (
            <>
              Tip: play safe around 70, then gamble during <b>OVERDRIVE</b>.
              <br />
              (Space key works on PC)
            </>
          )}
          {ui.mode === "RESULT" && (
            <>
              Your score: <b>{scoreText}</b>
              {ui.score > pb ? (
                <>
                  {" "}
                  — <b>NEW PB!</b>
                </>
              ) : null}
              <br />
              Tap to retry.
            </>
          )}
        </div>
      </div>
    </div>
  );
}
