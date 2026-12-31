// Avatares de entrenadores originales con su vestimenta clásica (Kanto, Johto, Hoenn, Sinnoh).
// Renderizados como retratos vectoriales SVG ligeros y nítidos en cualquier resolución.

export interface TrainerDef {
  id: string;
  name: string;
  region: string;
  title: string;
  bg: string;
  accent: string;
  skin: string;
  hair: string;
  outfit: string;
  outfit2: string;
  hat?: "redCap" | "leafHat" | "ashCap" | "ethanCap" | "lyraHat" | "brendanHat" | "mayBandana" | "dawnBeanie" | "rocketCap";
  hairStyle: "spiky" | "long" | "ponytail" | "bob" | "short" | "cynthia" | "oak";
  cheekMark?: boolean;
  glasses?: boolean;
  emblem?: string;
}

export const TRAINERS: TrainerDef[] = [
  {
    id: "red",
    name: "Rojo",
    region: "Kanto",
    title: "Entrenador Rojo (1996)",
    bg: "#c92a2a",
    accent: "#ffffff",
    skin: "#f6c9a5",
    hair: "#1d222c",
    outfit: "#d92b2b",
    outfit2: "#ffffff",
    hat: "redCap",
    hairStyle: "spiky",
  },
  {
    id: "leaf",
    name: "Hoja",
    region: "Kanto",
    title: "Entrenadora Hoja",
    bg: "#2b8a3e",
    accent: "#51cf66",
    skin: "#f8cfb0",
    hair: "#7a4424",
    outfit: "#3bc9db",
    outfit2: "#e3350d",
    hat: "leafHat",
    hairStyle: "long",
  },
  {
    id: "blue",
    name: "Azul",
    region: "Kanto",
    title: "Rival Azul (Gary)",
    bg: "#1c5da6",
    accent: "#74c0fc",
    skin: "#f3c5a2",
    hair: "#7c4724",
    outfit: "#2b5f46",
    outfit2: "#1f2937",
    hairStyle: "spiky",
  },
  {
    id: "ash",
    name: "Ash",
    region: "Kanto",
    title: "Ash Ketchum (Clásico)",
    bg: "#1d4ed8",
    accent: "#facc15",
    skin: "#f4c29f",
    hair: "#171c26",
    outfit: "#2563eb",
    outfit2: "#ffffff",
    hat: "ashCap",
    hairStyle: "spiky",
    cheekMark: true,
  },
  {
    id: "misty",
    name: "Misty",
    region: "Kanto",
    title: "Líder de Ciudad Celeste",
    bg: "#0284c7",
    accent: "#fde047",
    skin: "#f9d2b5",
    hair: "#ea580c",
    outfit: "#facc15",
    outfit2: "#dc2626",
    hairStyle: "ponytail",
  },
  {
    id: "brock",
    name: "Brock",
    region: "Kanto",
    title: "Líder de Ciudad Plateada",
    bg: "#854d0e",
    accent: "#4ade80",
    skin: "#d89c72",
    hair: "#3b2718",
    outfit: "#925728",
    outfit2: "#2f7d4b",
    hairStyle: "spiky",
  },
  {
    id: "ethan",
    name: "Oro",
    region: "Johto",
    title: "Eco / Oro (Johto)",
    bg: "#d97706",
    accent: "#fde047",
    skin: "#f5c7a3",
    hair: "#1b2434",
    outfit: "#dc2626",
    outfit2: "#f8fafc",
    hat: "ethanCap",
    hairStyle: "short",
  },
  {
    id: "lyra",
    name: "Lira",
    region: "Johto",
    title: "Entrenadora Lira (Johto)",
    bg: "#e11d48",
    accent: "#fecdd3",
    skin: "#f9d3b6",
    hair: "#6d3b1e",
    outfit: "#ef4444",
    outfit2: "#2563eb",
    hat: "lyraHat",
    hairStyle: "bob",
  },
  {
    id: "brendan",
    name: "Bruno",
    region: "Hoenn",
    title: "Entrenador Bruno (Hoenn)",
    bg: "#b91c1c",
    accent: "#4ade80",
    skin: "#f3c5a2",
    hair: "#1e293b",
    outfit: "#dc2626",
    outfit2: "#1e293b",
    hat: "brendanHat",
    hairStyle: "short",
  },
  {
    id: "may",
    name: "Aura",
    region: "Hoenn",
    title: "Entrenadora Aura (Hoenn)",
    bg: "#ea580c",
    accent: "#fed7aa",
    skin: "#f8d0b1",
    hair: "#7c4724",
    outfit: "#e11d48",
    outfit2: "#ffffff",
    hat: "mayBandana",
    hairStyle: "bob",
  },
  {
    id: "dawn",
    name: "Maya",
    region: "Sinnoh",
    title: "Entrenadora Maya (Sinnoh)",
    bg: "#db2777",
    accent: "#fbcfe8",
    skin: "#fae0ca",
    hair: "#1e3a8a",
    outfit: "#1e293b",
    outfit2: "#ec4899",
    hat: "dawnBeanie",
    hairStyle: "long",
  },
  {
    id: "cynthia",
    name: "Cintia",
    region: "Sinnoh",
    title: "Campeona de Sinnoh",
    bg: "#334155",
    accent: "#facc15",
    skin: "#f9d7bd",
    hair: "#fde047",
    outfit: "#0f172a",
    outfit2: "#cbd5e1",
    hairStyle: "cynthia",
  },
  {
    id: "oak",
    name: "Prof. Oak",
    region: "Kanto",
    title: "Profesor Samuel Oak",
    bg: "#475569",
    accent: "#e2e8f0",
    skin: "#efc19d",
    hair: "#94a3b8",
    outfit: "#f8fafc",
    outfit2: "#b91c1c",
    hairStyle: "oak",
  },
  {
    id: "rocket",
    name: "Rocket",
    region: "Kanto",
    title: "Recluta Equipo Rocket",
    bg: "#18181b",
    accent: "#ef4444",
    skin: "#f4c8a6",
    hair: "#312e81",
    outfit: "#18181b",
    outfit2: "#ef4444",
    hat: "rocketCap",
    hairStyle: "short",
    emblem: "R",
  },
];

export function getTrainer(id?: string): TrainerDef {
  return TRAINERS.find((t) => t.id === id) ?? TRAINERS[0]!;
}

export function TrainerAvatar({
  trainerId,
  size = 44,
  ringColor,
  className = "",
}: {
  trainerId?: string;
  size?: number;
  ringColor?: string;
  className?: string;
}) {
  const t = getTrainer(trainerId);
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      className={`shrink-0 rounded-full shadow-sm ${className}`}
      style={{ border: `2px solid ${ringColor ?? t.accent}` }}
      role="img"
      aria-label={`Avatar de ${t.name}`}
    >
      <defs>
        <linearGradient id={`bg-${t.id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={t.bg} />
          <stop offset="100%" stopColor="#0f172a" />
        </linearGradient>
      </defs>
      {/* Fondo */}
      <circle cx="32" cy="32" r="32" fill={`url(#bg-${t.id})`} />
      {/* Poké Ball decorativa sutil en el fondo */}
      <circle cx="32" cy="32" r="24" fill="none" stroke="rgba(255,255,255,0.14)" strokeWidth="2" />
      <line x1="8" y1="32" x2="56" y2="32" stroke="rgba(255,255,255,0.12)" strokeWidth="2" />

      {/* Cabello trasero para estilos largos */}
      {(t.hairStyle === "long" || t.hairStyle === "cynthia") && (
        <path d="M16 26 Q14 48 20 56 L44 56 Q50 48 48 26 Z" fill={t.hair} />
      )}
      {t.hairStyle === "ponytail" && (
        <path d="M44 24 Q56 20 54 34 Q50 38 44 33 Z" fill={t.hair} />
      )}
      {t.hairStyle === "bob" && (
        <path d="M17 26 Q16 42 22 46 L42 46 Q48 42 47 26 Z" fill={t.hair} />
      )}

      {/* Hombros / Vestimenta original */}
      <path d="M12 64 C13 48 22 44 32 44 C42 44 51 48 52 64 Z" fill={t.outfit} />
      {/* Solapas / camiseta interior / detalles del traje */}
      {t.id === "oak" ? (
        <>
          <path d="M25 45 L32 58 L39 45 Z" fill={t.outfit2} />
          <path d="M23 45 L28 64 L16 64 Z" fill="#e2e8f0" opacity="0.5" />
        </>
      ) : t.id === "misty" ? (
        <>
          <rect x="24" y="45" width="3.5" height="19" fill={t.outfit2} />
          <rect x="36.5" y="45" width="3.5" height="19" fill={t.outfit2} />
        </>
      ) : t.id === "dawn" ? (
        <>
          <path d="M22 45 Q32 53 42 45 L40 53 Q32 59 24 53 Z" fill="#e11d48" />
          <rect x="33" y="51" width="5" height="13" rx="2" fill="#e11d48" />
        </>
      ) : t.id === "cynthia" ? (
        <>
          <path d="M21 45 Q32 52 43 45 L45 50 Q32 56 19 50 Z" fill={t.outfit2} />
          <circle cx="32" cy="54" r="2.2" fill="#facc15" />
        </>
      ) : (
        <>
          <path d="M26 44 L32 56 L38 44 Z" fill={t.outfit2} />
          <path d="M24 44 L29 53 L26 64 L22 64 Z" fill={t.outfit2} opacity="0.85" />
          <path d="M40 44 L35 53 L38 64 L42 64 Z" fill={t.outfit2} opacity="0.85" />
        </>
      )}
      {t.emblem && (
        <text
          x="32"
          y="60"
          textAnchor="middle"
          fill="#ef4444"
          fontSize="14"
          fontWeight="900"
          fontFamily="system-ui, sans-serif"
        >
          {t.emblem}
        </text>
      )}

      {/* Cuello y cabeza */}
      <rect x="28" y="38" width="8" height="8" rx="3" fill={t.skin} />
      <circle cx="32" cy="30" r="13.5" fill={t.skin} />

      {/* Fleco / cabello frontal */}
      {t.hairStyle === "spiky" && (
        <path
          d="M18 28 Q18 16 32 15 Q46 16 46 28 L43 24 L39 27 L34 22 L29 27 L24 23 Z"
          fill={t.hair}
        />
      )}
      {t.hairStyle === "short" && (
        <path d="M18 28 Q19 16 32 16 Q45 16 46 28 L42 23 Q32 21 22 23 Z" fill={t.hair} />
      )}
      {t.hairStyle === "long" && (
        <path d="M18 29 Q19 16 32 16 Q45 16 46 29 L42 24 Q32 23 22 24 Z" fill={t.hair} />
      )}
      {t.hairStyle === "bob" && (
        <path d="M18 29 Q19 16 32 16 Q45 16 46 29 L41 25 L32 23 L23 25 Z" fill={t.hair} />
      )}
      {t.hairStyle === "ponytail" && (
        <path d="M18 29 Q19 16 32 15 Q45 16 46 29 L41 24 L35 26 L28 23 L22 25 Z" fill={t.hair} />
      )}
      {t.hairStyle === "oak" && (
        <path d="M18 27 Q18 15 32 14 Q46 15 46 27 L42 21 L36 22 L28 20 L21 22 Z" fill={t.hair} />
      )}
      {t.hairStyle === "cynthia" && (
        <>
          <path d="M18 29 Q19 15 32 15 Q45 15 46 29 L42 23 L28 23 L23 36 L19 32 Z" fill={t.hair} />
          {/* Broches característicos de Cintia */}
          <circle cx="20" cy="24" r="3" fill="#0f172a" stroke="#facc15" strokeWidth="1.2" />
          <circle cx="44" cy="24" r="3" fill="#0f172a" stroke="#facc15" strokeWidth="1.2" />
        </>
      )}

      {/* Ojos y expresión */}
      {t.id === "brock" ? (
        <>
          <line x1="25" y1="31" x2="29" y2="31" stroke="#1e293b" strokeWidth="2.2" strokeLinecap="round" />
          <line x1="35" y1="31" x2="39" y2="31" stroke="#1e293b" strokeWidth="2.2" strokeLinecap="round" />
        </>
      ) : (
        <>
          <ellipse cx="27" cy="31" rx="2" ry="2.5" fill="#1e293b" />
          <ellipse cx="37" cy="31" rx="2" ry="2.5" fill="#1e293b" />
          <circle cx="27.6" cy="30.2" r="0.7" fill="#ffffff" />
          <circle cx="37.6" cy="30.2" r="0.7" fill="#ffffff" />
        </>
      )}
      {/* Rayitas de Ash */}
      {t.cheekMark && (
        <>
          <path d="M21 34 L24 33 L22 35.5" fill="none" stroke="#92400e" strokeWidth="1" />
          <path d="M43 34 L40 33 L42 35.5" fill="none" stroke="#92400e" strokeWidth="1" />
        </>
      )}
      {/* Sonrisa */}
      <path d="M29 37 Q32 39.5 35 37" fill="none" stroke="#7c2d12" strokeWidth="1.6" strokeLinecap="round" />

      {/* Gorras y sombreros icónicos */}
      {t.hat === "redCap" && (
        <>
          <path d="M18 24 C18 13 46 13 46 24 Z" fill="#dc2626" />
          <path d="M24 23 C25 16 39 16 40 23 Z" fill="#ffffff" />
          <path d="M16 24 Q32 20 48 24 L46 27 Q32 23 18 27 Z" fill="#b91c1c" />
        </>
      )}
      {t.hat === "ashCap" && (
        <>
          <path d="M18 24 C18 13 46 13 46 24 Z" fill="#dc2626" />
          <path d="M24 23 C25 16 39 16 40 23 Z" fill="#ffffff" />
          <path d="M28 21 L32 17 L36 21" fill="none" stroke="#16a34a" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M16 24 Q32 20 48 24 L46 27 Q32 23 18 27 Z" fill="#b91c1c" />
        </>
      )}
      {t.hat === "leafHat" && (
        <>
          <ellipse cx="32" cy="23" rx="18" ry="4.5" fill="#f8fafc" />
          <path d="M20 22 C20 12 44 12 44 22 Z" fill="#ffffff" />
          <rect x="20" y="19" width="24" height="3.2" fill="#e3350d" />
          <circle cx="32" cy="20.6" r="2.2" fill="#22c55e" />
        </>
      )}
      {t.hat === "ethanCap" && (
        <>
          <path d="M18 24 C18 13 46 13 46 24 Z" fill="#facc15" />
          <path d="M21 23 C22 16 38 16 39 23 Z" fill="#1e293b" />
          <path d="M36 22 L51 24 L49 27 L36 25 Z" fill="#eab308" />
        </>
      )}
      {t.hat === "lyraHat" && (
        <>
          <ellipse cx="32" cy="18" rx="17" ry="8" fill="#ffffff" />
          <path d="M18 22 Q32 19 46 22" fill="none" stroke="#e11d48" strokeWidth="3" />
          <circle cx="42" cy="21" r="3" fill="#e11d48" />
        </>
      )}
      {t.hat === "brendanHat" && (
        <>
          <path d="M18 24 C18 12 46 12 46 24 Z" fill="#f8fafc" />
          <rect x="18" y="20" width="28" height="3.5" fill="#16a34a" />
          <circle cx="32" cy="21.8" r="2.2" fill="#ffffff" />
        </>
      )}
      {t.hat === "mayBandana" && (
        <>
          <path d="M17 24 C18 14 46 14 47 24 Z" fill="#dc2626" />
          <path d="M20 22 Q32 17 44 22" fill="none" stroke="#ffffff" strokeWidth="2.5" />
          <circle cx="32" cy="19.5" r="2.5" fill="#ffffff" />
        </>
      )}
      {t.hat === "dawnBeanie" && (
        <>
          <path d="M18 24 C18 11 46 11 46 24 Z" fill="#ffffff" />
          <path d="M26 20 A6 6 0 0 1 38 20 Z" fill="#ec4899" />
          <circle cx="32" cy="20" r="2" fill="#ffffff" stroke="#ec4899" strokeWidth="1" />
        </>
      )}
      {t.hat === "rocketCap" && (
        <>
          <path d="M18 24 C18 13 46 13 46 24 Z" fill="#18181b" />
          <path d="M16 24 Q32 20 48 24 L46 27 Q32 23 18 27 Z" fill="#27272a" />
          <text x="32" y="21" textAnchor="middle" fill="#ef4444" fontSize="9" fontWeight="900">
            R
          </text>
        </>
      )}
    </svg>
  );
}
