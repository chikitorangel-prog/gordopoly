// Motor de audio de Gordopoly:
// - Gritos oficiales de Pokémon (PokeAPI/cries bajo demanda, ~8 KB c/u)
// - Efectos de mesa ricos vía Web Audio API (dados, compra, construcción, mazo, cárcel, victoria)
// - Música ambiental alegre estilo juego de mesa (sintetizador ligero 0 KB)
// - Hook de acelerómetro (agitar el celular para tirar los dados)
import { useEffect, useRef } from "react";

let audioCtx: AudioContext | null = null;
function getCtx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  try {
    audioCtx ??= new (window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
    if (audioCtx.state === "suspended") void audioCtx.resume();
    return audioCtx;
  } catch {
    return null;
  }
}

export type SfxKind = "dice" | "card" | "cash" | "buy" | "build" | "gavel" | "jail" | "win" | "step";

export function playSfx(kind: SfxKind, enabled = true) {
  if (!enabled) return;
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime;
  const tone = (
    freq: number,
    delay: number,
    dur: number,
    type: OscillatorType = "triangle",
    vol = 0.08,
  ) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now + delay);
    gain.gain.setValueAtTime(0.0001, now + delay);
    gain.gain.exponentialRampToValueAtTime(vol, now + delay + 0.014);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + delay + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + delay);
    osc.stop(now + delay + dur + 0.02);
  };

  if (kind === "dice") {
    for (let i = 0; i < 6; i++) tone(190 + (i % 3) * 115 + Math.random() * 40, i * 0.055, 0.045, "square", 0.05);
  } else if (kind === "cash") {
    tone(988, 0, 0.09, "sine", 0.09);
    tone(1319, 0.08, 0.19, "sine", 0.1);
  } else if (kind === "buy") {
    // Sonido tipo captura + moneda
    tone(523, 0, 0.08, "triangle", 0.08);
    tone(659, 0.07, 0.08, "triangle", 0.09);
    tone(784, 0.14, 0.1, "triangle", 0.09);
    tone(1047, 0.22, 0.24, "sine", 0.11);
  } else if (kind === "build") {
    tone(330, 0, 0.07, "square", 0.06);
    tone(440, 0.06, 0.08, "triangle", 0.08);
    tone(659, 0.13, 0.16, "triangle", 0.09);
  } else if (kind === "card") {
    tone(440, 0, 0.07, "triangle", 0.06);
    tone(659, 0.06, 0.11, "triangle", 0.07);
  } else if (kind === "gavel") {
    tone(155, 0, 0.1, "sawtooth", 0.075);
    tone(115, 0.11, 0.12, "sawtooth", 0.065);
  } else if (kind === "jail") {
    tone(294, 0, 0.14, "sawtooth", 0.06);
    tone(220, 0.15, 0.22, "sawtooth", 0.065);
  } else if (kind === "step") {
    tone(320, 0, 0.035, "sine", 0.04);
  } else if (kind === "win") {
    [523, 659, 784, 1047, 784, 1047].forEach((f, i) =>
      tone(f, i * 0.11, i === 5 ? 0.45 : 0.14, "triangle", 0.1),
    );
  }
}

// Gritos oficiales de Pokémon (bajo demanda, en caché del navegador)
const cryCache = new Map<number, HTMLAudioElement>();
export function playPokemonCry(dex: number | undefined, enabled = true, volume = 0.35) {
  if (!enabled || !dex || dex < 1 || dex > 1025 || typeof Audio === "undefined") return;
  try {
    let audio = cryCache.get(dex);
    if (!audio) {
      audio = new Audio(
        `https://raw.githubusercontent.com/PokeAPI/cries/main/cries/pokemon/latest/${dex}.ogg`,
      );
      audio.preload = "none";
      cryCache.set(dex, audio);
    }
    audio.volume = Math.min(1, Math.max(0, volume));
    audio.currentTime = 0;
    void audio.play().catch(() => undefined);
  } catch {
    // Silencioso si el navegador bloquea autoplay
  }
}

// Música ambiental ligera estilo tablero Nintendo (Web Audio marimba/campanas)
let musicTimer: ReturnType<typeof setInterval> | null = null;
let musicStep = 0;

// Melodía suave en Do mayor / Fa mayor / Sol mayor (16 pasos por compás)
const MELODY_NOTES = [
  523.25, 659.25, 783.99, 659.25, 880.0, 783.99, 659.25, 587.33,
  523.25, 587.33, 659.25, 783.99, 698.46, 659.25, 587.33, 523.25,
];
const BASS_NOTES = [
  261.63, 0, 196.0, 0, 220.0, 0, 174.61, 0,
  261.63, 0, 220.0, 0, 174.61, 0, 196.0, 0,
];

export function setBackgroundMusic(enabled: boolean, volume = 0.045) {
  if (musicTimer) {
    clearInterval(musicTimer);
    musicTimer = null;
  }
  if (!enabled || typeof window === "undefined") return;

  const tick = () => {
    if (document.hidden) return;
    const ctx = getCtx();
    if (!ctx || ctx.state !== "running") return;
    const now = ctx.currentTime;
    const idx = musicStep % MELODY_NOTES.length;
    musicStep += 1;

    const note = MELODY_NOTES[idx]!;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(note, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.32);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.35);

    const bass = BASS_NOTES[idx]!;
    if (bass > 0) {
      const bOsc = ctx.createOscillator();
      const bGain = ctx.createGain();
      bOsc.type = "sine";
      bOsc.frequency.setValueAtTime(bass, now);
      bGain.gain.setValueAtTime(0.0001, now);
      bGain.gain.exponentialRampToValueAtTime(volume * 0.75, now + 0.03);
      bGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.45);
      bOsc.connect(bGain);
      bGain.connect(ctx.destination);
      bOsc.start(now);
      bOsc.stop(now + 0.48);
    }
  };

  musicTimer = setInterval(tick, 340);
}

// Hook para agitar el celular y lanzar dados (DeviceMotionEvent)
export function useShakeToRoll(enabled: boolean, canRoll: boolean, onRoll: () => void) {
  const lastRef = useRef(0);
  const cbRef = useRef(onRoll);
  cbRef.current = onRoll;

  useEffect(() => {
    if (!enabled || !canRoll || typeof window === "undefined") return;
    if (!("DeviceMotionEvent" in window)) return;

    const handleMotion = (e: DeviceMotionEvent) => {
      const acc = e.accelerationIncludingGravity ?? e.acceleration;
      if (!acc) return;
      const mag = Math.hypot(acc.x ?? 0, acc.y ?? 0, acc.z ?? 0);
      // Gravedad ~9.8; sacudida firme supera ~21 m/s²
      if (mag > 21) {
        const now = Date.now();
        if (now - lastRef.current > 2200) {
          lastRef.current = now;
          cbRef.current();
        }
      }
    };

    window.addEventListener("devicemotion", handleMotion);
    return () => window.removeEventListener("devicemotion", handleMotion);
  }, [enabled, canRoll]);
}
