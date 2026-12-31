// Centro Interactivo de Tutoriales de Gordopoly Arcade:
// Guías visuales paso a paso para:
//  1) Menús, Wi-Fi y Modo Android TV
//  2) Monopoly 3D
//  3) Póker Texas Hold'em
//  4) Conquián Clásico Mexicano (40 cartas)
//  5) Dominó Doble-6
//  6) Crear, Exportar e Instalar Packs Comunitarios (.gordopack.json)
import { useEffect, useState, type ReactNode } from "react";

export type TutorialTopic =
  | "hub"
  | "monopoly"
  | "poker"
  | "conquian"
  | "domino"
  | "serpientes"
  | "ocho"
  | "loteria"
  | "packs";

interface TutorialSlide {
  badge: string;
  title: string;
  summary: string;
  visual: ReactNode;
  tips: string[];
}

interface TutorialGuide {
  id: TutorialTopic;
  icon: string;
  label: string;
  accent: string;
  slides: TutorialSlide[];
}

function MiniCard({
  rank,
  suit,
  color = "#0f172a",
  highlight = false,
}: {
  rank: string;
  suit: string;
  color?: string;
  highlight?: boolean;
}) {
  return (
    <span
      className={`card-3d inline-flex h-16 w-12 flex-col justify-between rounded-lg border-2 bg-[#fffdf5] p-1 text-xs font-black ${
        highlight ? "border-[#ffcb05] ring-2 ring-[#ffcb05]/60" : "border-slate-300"
      }`}
      style={{ color }}
    >
      <span className="leading-none">{rank}</span>
      <span className="text-center text-lg leading-none">{suit}</span>
      <span className="text-right leading-none">{rank}</span>
    </span>
  );
}

function MiniDomino({ a, b, highlight = false }: { a: number; b: number; highlight?: boolean }) {
  return (
    <span
      className={`domino-3d inline-flex items-center gap-1.5 rounded-lg border-2 bg-[#fffdf5] px-2.5 py-1.5 font-display text-base font-black text-[#1b2a4a] ${
        highlight ? "border-emerald-400 ring-2 ring-emerald-400/50" : "border-slate-300"
      }`}
    >
      <span>{a}</span>
      <span className="h-4 w-[2px] bg-slate-400" />
      <span>{b}</span>
    </span>
  );
}

const TUTORIAL_GUIDES: TutorialGuide[] = [
  {
    id: "hub",
    icon: "🏠",
    label: "Menús y TV",
    accent: "#ffcb05",
    slides: [
      {
        badge: "PASO 1 · HUB ARCADE",
        title: "Un menú central para todos tus juegos de mesa",
        summary:
          "Al abrir Gordopoly eliges primero el juego de mesa (Monopoly 3D, Cartas o Dominó). Cada uno abre su propio submenú con modos de juego, editor visual, reglas y Modo TV.",
        visual: (
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            {[
              ["🎲", "Monopoly 3D", "#ef4444"],
              ["🃏", "Cartas", "#f59e0b"],
              ["🁣", "Dominó", "#10b981"],
              ["📦", "Packs", "#a855f7"],
            ].map(([ic, nm, col]) => (
              <div
                key={nm}
                className="flex flex-col items-center rounded-2xl border-2 bg-[#0b1122] px-4 py-3 text-center"
                style={{ borderColor: col }}
              >
                <span className="text-2xl">{ic}</span>
                <span className="mt-1 font-display text-xs font-extrabold text-white">{nm}</span>
              </div>
            ))}
          </div>
        ),
        tips: [
          "Cada juego guarda tus temas y preferencias por separado.",
          "La APK base incluye juegos 100 % originales; los temas extra se instalan desde Packs Comunitarios.",
        ],
      },
      {
        badge: "PASO 2 · CELULARES + ANDROID TV",
        title: "Juega en tu celular y proyecta en Android TV",
        summary:
          "En reuniones, abre el Modo Visor Android TV en la tele de la sala y comparte el código QR desde 📲 Compartir APK y QR para que cada invitado entre con su teléfono.",
        visual: (
          <div className="flex flex-wrap items-center justify-center gap-3">
            <div className="rounded-2xl border-2 border-[#38bdf8] bg-[#0b1122] px-4 py-3 text-center">
              <span className="text-3xl">📺</span>
              <p className="mt-1 font-pixel text-[8px] text-[#7dd3fc]">ANDROID TV 16:9</p>
              <p className="text-[11px] text-slate-300">Tablero gigante + marcador</p>
            </div>
            <span className="font-display text-2xl font-black text-[#ffcb05]">⇄</span>
            <div className="rounded-2xl border-2 border-emerald-400 bg-[#0b1122] px-4 py-3 text-center">
              <span className="text-3xl">📱</span>
              <p className="mt-1 font-pixel text-[8px] text-emerald-300">CELULARES</p>
              <p className="text-[11px] text-slate-300">Tus cartas, turnos y compras</p>
            </div>
          </div>
        ),
        tips: [
          "En Póker y Conquián el Modo TV oculta automáticamente tus cartas privadas en pantalla.",
          "Si estás sin Wi-Fi (ej. en un viaje), el APK funciona 100 % Offline con bots o pasa-y-juega.",
        ],
      },
    ],
  },
  {
    id: "monopoly",
    icon: "🎲",
    label: "Monopoly 3D",
    accent: "#ef4444",
    slides: [
      {
        badge: "MONOPOLY 3D · BASES",
        title: "Compra propiedades, completa colores y construye en 3D",
        summary:
          "Tira los dados 3D (o agita el celular), avanza tu figura viva por el tablero y compra propiedades libres. Si completas un grupo de color, la renta se duplica y puedes construir casas y hoteles.",
        visual: (
          <div className="flex flex-wrap items-center justify-center gap-3">
            <div className="rounded-2xl border-2 border-[#ef4444] bg-[#0b1122] px-4 py-2.5 text-center">
              <span className="text-2xl">🎲🎲</span>
              <p className="mt-1 text-xs font-extrabold text-white">Tira o agita</p>
            </div>
            <span className="text-[#ffcb05]">➜</span>
            <div className="rounded-2xl border-2 border-[#ffcb05] bg-[#0b1122] px-4 py-2.5 text-center">
              <span className="text-2xl">🏠🏨</span>
              <p className="mt-1 text-xs font-extrabold text-white">Sube rentas</p>
            </div>
            <span className="text-[#ffcb05]">➜</span>
            <div className="rounded-2xl border-2 border-emerald-400 bg-[#0b1122] px-4 py-2.5 text-center">
              <span className="text-2xl">🏆</span>
              <p className="mt-1 text-xs font-extrabold text-white">Gana la mesa</p>
            </div>
          </div>
        ),
        tips: [
          "Arrastra el tablero 3D con un dedo para girar la cámara, o toca cualquier casilla para ver su tarjeta.",
          "Puedes alternar acabado entre Plástico 3D (figuras vivas sin disco) y Metalizado.",
        ],
      },
      {
        badge: "MONOPOLY 3D · REGLAS Y PODERES",
        title: "Metas rápidas, contrarreloj y poderes de dobles",
        summary:
          "Configura partidas rápidas antes de empezar: gana el primero en juntar cierta cantidad de dinero, número de propiedades, grupos completos o mayor patrimonio al terminar el reloj.",
        visual: (
          <div className="grid grid-cols-2 gap-2 text-left text-xs">
            <div className="rounded-xl border border-white/15 bg-[#0b1122] p-2.5">
              <p className="font-extrabold text-[#ffcb05]">✨ Dobles 2+2</p>
              <p className="text-slate-300">Teletransporte a cualquier casilla del tablero.</p>
            </div>
            <div className="rounded-xl border border-white/15 bg-[#0b1122] p-2.5">
              <p className="font-extrabold text-emerald-300">⏱️ Contrarreloj</p>
              <p className="text-slate-300">Partidas de 10 a 30 min con cronómetro en vivo.</p>
            </div>
          </div>
        ),
        tips: [
          "Si no compras una casilla libre, se subasta automáticamente entre todos los jugadores.",
          "En Gordopoly Studio puedes editar las 40 casillas, precios, moneda y crear tu propio tablero.",
        ],
      },
    ],
  },
  {
    id: "poker",
    icon: "♠️",
    label: "Póker",
    accent: "#f59e0b",
    slides: [
      {
        badge: "PÓKER TEXAS HOLD'EM · RONDAS",
        title: "2 cartas privadas + 5 comunitarias en el centro",
        summary:
          "Cada jugador recibe 2 cartas secretas. Se revelan 5 cartas comunitarias en 3 fases: Flop (3), Turn (1) y River (1). Combina tus cartas con la mesa para formar la mejor mano de 5.",
        visual: (
          <div className="flex flex-wrap items-center justify-center gap-2">
            <MiniCard rank="A" suit="♠" highlight />
            <MiniCard rank="K" suit="♠" highlight />
            <span className="px-1 font-display text-lg font-black text-[#ffcb05]">+</span>
            <MiniCard rank="Q" suit="♠" />
            <MiniCard rank="J" suit="♠" />
            <MiniCard rank="10" suit="♠" />
          </div>
        ),
        tips: [
          "El juego evalúa tu mano en tiempo real (ej. ✨ Doble Par o ✨ Escalera) debajo de tus fichas.",
          "Usa Pasar, Igualar, Subir o 🔥 All-In según la fuerza de tu jugada.",
        ],
      },
      {
        badge: "PÓKER · JERARQUÍA DE MANOS",
        title: "De mayor a menor valor en el Showdown",
        summary:
          "Si dos o más jugadores llegan al final sin retirarse, gana la mano más alta (si empatan, el bote se reparte):",
        visual: (
          <div className="grid grid-cols-2 gap-1.5 text-left text-[11px] font-bold">
            {[
              "1. 👑 Escalera Real (10-J-Q-K-A mismo palo)",
              "2. 🌈 Escalera de Color",
              "3. 💎 Póker (4 iguales)",
              "4. 🏠 Full House (Trío + Par)",
              "5. 🎨 Color (5 del mismo palo)",
              "6. 📈 Escalera (5 seguidas)",
              "7. 🎯 Trío / 8. Doble Par / 9. Par",
              "10. 🃏 Carta Alta",
            ].map((item) => (
              <div key={item} className="rounded-lg border border-white/10 bg-[#0b1122] px-2.5 py-1.5 text-slate-200">
                {item}
              </div>
            ))}
          </div>
        ),
        tips: [
          "El As sirve tanto arriba (10-J-Q-K-A) como abajo (A-2-3-4-5).",
          "En Modo TV tus cartas privadas se muestran boca abajo hasta el Showdown.",
        ],
      },
    ],
  },
  {
    id: "conquian",
    icon: "🎴",
    label: "Conquián",
    accent: "#ec4899",
    slides: [
      {
        badge: "CONQUIÁN MEXICANO · 40 CARTAS",
        title: "Forma Tercias y Corridas hasta bajar 9 cartas",
        summary:
          "Se juega con baraja de 40 cartas (del 1 al 7 y 10, 11, 12 — sin ochos ni nueves, por eso el 7 conecta directo con el 10). Empiezas con 8 cartas y ganas al bajar 9 sobre la mesa.",
        visual: (
          <div className="flex flex-wrap items-center justify-center gap-4">
            <div className="flex flex-col items-center gap-1">
              <div className="flex gap-1">
                <MiniCard rank="7" suit="🔥" color="#dc2626" highlight />
                <MiniCard rank="10" suit="🔥" color="#dc2626" highlight />
                <MiniCard rank="11" suit="🔥" color="#dc2626" highlight />
              </div>
              <span className="font-pixel text-[8px] text-emerald-300">CORRIDA (7→10→11)</span>
            </div>
            <div className="flex flex-col items-center gap-1">
              <div className="flex gap-1">
                <MiniCard rank="3" suit="⚡" color="#d97706" />
                <MiniCard rank="3" suit="💧" color="#0284c7" />
                <MiniCard rank="3" suit="🌿" color="#15803d" />
              </div>
              <span className="font-pixel text-[8px] text-[#ffcb05]">TERCIA (3 IGUALES)</span>
            </div>
          </div>
        ),
        tips: [
          "Cuando tienes una jugada válida lista, aparece un botón verde ✨ Bajar jugada en 1 toque.",
          "También puedes tocar 3 o más cartas manualmente para armar tu propia combinación.",
        ],
      },
      {
        badge: "CONQUIÁN · FLUJO DEL TURNO",
        title: "Voltea, baja o pega… y descarta para cerrar",
        summary:
          "En tu turno saca una carta del mazo (o roba la última del descarte si te sirve para bajar de inmediato). Si bajas o pegas a una jugada tuya, luego toca 1 carta de tu mano para descartarla.",
        visual: (
          <div className="flex flex-wrap items-center justify-center gap-2 text-xs font-extrabold">
            <span className="rounded-xl border border-[#ffcb05] bg-[#0b1122] px-3 py-2">1. 🃏 Voltear mazo</span>
            <span className="text-[#ffcb05]">➜</span>
            <span className="rounded-xl border border-emerald-400 bg-[#0b1122] px-3 py-2">2. ✨ Bajar o Pegar</span>
            <span className="text-[#ffcb05]">➜</span>
            <span className="rounded-xl border border-sky-400 bg-[#0b1122] px-3 py-2">3. 👆 Descartar 1</span>
          </div>
        ),
        tips: [
          "Si la carta volteada no te sirve, pulsa ⏭ Pasar carta y pasa al descarte para el siguiente jugador.",
          "¡Al bajar tu novena carta ganas automáticamente con ¡CONQUIÁN!!",
        ],
      },
    ],
  },
  {
    id: "domino",
    icon: "🁣",
    label: "Dominó",
    accent: "#10b981",
    slides: [
      {
        badge: "DOMINÓ DOBLE-6 · REGLAS",
        title: "Conecta los extremos de la cadena y vacía tu mano",
        summary:
          "Cada jugador recibe 7 fichas (del 0|0 al 6|6). Inicia quien tenga la mula (doble) más alta. En tu turno toca una ficha iluminada en verde que coincida con el extremo izquierdo o derecho.",
        visual: (
          <div className="flex flex-wrap items-center justify-center gap-2">
            <MiniDomino a={4} b={6} />
            <MiniDomino a={6} b={6} highlight />
            <MiniDomino a={6} b={2} />
            <MiniDomino a={2} b={5} highlight />
          </div>
        ),
        tips: [
          "Si una ficha encaja en ambos extremos, te aparecerán botones para elegir Izquierda o Derecha.",
          "En los temas con imágenes (como los Packs Comunitarios), cada ficha conserva su número en la esquina para leerla al instante.",
        ],
      },
      {
        badge: "DOMINÓ · POZO, TRANCADO Y 100 PUNTOS",
        title: "Roba del pozo o gana el juego trancado",
        summary:
          "Si no tienes ficha jugable, robas del pozo (en partidas de 2–3 jugadores) o pasas turno. Si todos pasan sin pozo, el juego se tranca y gana quien sume menos puntos en su mano.",
        visual: (
          <div className="grid grid-cols-2 gap-2 text-left text-xs">
            <div className="rounded-xl border border-emerald-400/50 bg-[#0b1122] p-3">
              <p className="font-extrabold text-emerald-300">🏆 Modo Clásico a 100 pts</p>
              <p className="mt-0.5 text-slate-300">El ganador de cada ronda suma todos los puntos que sobraron a los rivales.</p>
            </div>
            <div className="rounded-xl border border-amber-400/50 bg-[#0b1122] p-3">
              <p className="font-extrabold text-amber-300">⚡ Ronda Rápida</p>
              <p className="mt-0.5 text-slate-300">Partida relámpago a una sola ronda ideal para reuniones.</p>
            </div>
          </div>
        ),
        tips: [
          "Procura soltar primero tus mulas y fichas altas (6 y 5) para no quedarte cargado si se tranca la mesa.",
        ],
      },
    ],
  },
  {
    id: "serpientes",
    icon: "🐍",
    label: "Serpientes 3D",
    accent: "#22c55e",
    slides: [
      {
        badge: "SERPIENTES Y ESCALERAS 3D",
        title: "Sube por escaleras de madera 3D y esquiva serpientes",
        summary:
          "Tira el dado para avanzar tu ficha 3D por el tablero (49 casillas Exprés o 100 Clásico). Si caes al pie de una escalera subes rápido; si caes en la cabeza de una serpiente resbalas hacia abajo.",
        visual: (
          <div className="flex flex-wrap items-center justify-center gap-3 text-xs font-extrabold">
            <span className="rounded-xl border border-emerald-400 bg-[#0b1122] px-3 py-2">🪜 Escalera = ¡Atajo arriba!</span>
            <span className="rounded-xl border border-red-400 bg-[#0b1122] px-3 py-2">🐍 Serpiente = Bajas</span>
            <span className="rounded-xl border border-[#ffcb05] bg-[#0b1122] px-3 py-2">🎲 Sacar 6 = Tiro extra</span>
          </div>
        ),
        tips: [
          "Arrastra con el dedo o mouse para girar la cámara 3D del tablero.",
          "Puedes activar la regla de llegada exacta para que el final sea más tenso.",
        ],
      },
    ],
  },
  {
    id: "ocho",
    icon: "🌈",
    label: "Ocho Loco",
    accent: "#ec4899",
    slides: [
      {
        badge: "OCHO LOCO (GORDOUNO) 3D",
        title: "Combina color o número y quédate sin cartas",
        summary:
          "Juega una carta que coincida en color o número con la del centro. Usa cartas especiales (+2, +4, ⇄ Reversa, ⊘ Salto y Comodín de Color) para frenar a tus rivales.",
        visual: (
          <div className="flex flex-wrap items-center justify-center gap-2 text-xs font-extrabold">
            <span className="rounded-xl bg-[#ef4444] px-3 py-2 text-white">+2 Roba 2</span>
            <span className="rounded-xl bg-[#2563eb] px-3 py-2 text-white">⇄ Reversa</span>
            <span className="rounded-xl bg-[#16a34a] px-3 py-2 text-white">⊘ Salto</span>
            <span className="rounded-xl bg-gradient-to-r from-[#ef4444] via-[#eab308] to-[#2563eb] px-3 py-2 text-white">🌈 +4 / Color</span>
          </div>
        ),
        tips: [
          "Las cartas jugables se iluminan con borde dorado; si no puedes tirar, roba una del mazo.",
          "Personaliza los 4 colores e íconos en el Editor de Ocho Loco o instala packs comunitarios.",
        ],
      },
    ],
  },
  {
    id: "loteria",
    icon: "🎺",
    label: "Lotería",
    accent: "#f59e0b",
    slides: [
      {
        badge: "LOTERÍA MEXICANA 3D",
        title: "Marca tu Tabla 4×4 y grita ¡BUENAS!",
        summary:
          "El Cantor va sacando cartas del mazo (en automático con voz opcional o manual). Toca en tu tabla las cartas que ya salieron para colocar un frijolito 3D y completa el patrón elegido.",
        visual: (
          <div className="grid grid-cols-2 gap-2 text-left text-xs font-bold sm:grid-cols-4">
            <div className="rounded-xl border border-amber-400/50 bg-[#0b1122] p-2">📏 Línea de 4</div>
            <div className="rounded-xl border border-amber-400/50 bg-[#0b1122] p-2">📐 4 Esquinas</div>
            <div className="rounded-xl border border-amber-400/50 bg-[#0b1122] p-2">🎯 Centro 2×2</div>
            <div className="rounded-xl border border-amber-400/50 bg-[#0b1122] p-2">👑 Tabla Llena</div>
          </div>
        ),
        tips: [
          "En Modo Cantor TV la tele muestra la carta gigante y el historial para toda la sala.",
          "En el Editor de Lotería puedes crear tu propia Lotería familiar o de la comunidad con fotos y versos.",
        ],
      },
    ],
  },
  {
    id: "packs",
    icon: "📦",
    label: "Crear Packs",
    accent: "#a855f7",
    slides: [
      {
        badge: "PACKS COMUNITARIOS · QUÉ SON",
        title: "Un solo archivo .gordopack.json transforma los 3 juegos",
        summary:
          "Gordopoly separa la APK base (100 % original) del contenido comunitario. Con un solo archivo .gordopack.json puedes añadir tableros 3D de Monopoly, barajas de Cartas y fichas de Dominó.",
        visual: (
          <div className="flex flex-wrap items-center justify-center gap-2 text-xs font-extrabold">
            <div className="rounded-2xl border-2 border-[#a855f7] bg-[#0b1122] px-4 py-3 text-center">
              <span className="text-2xl">📦</span>
              <p className="mt-1 font-mono text-[10px] text-[#e9d5ff]">mi-universo.gordopack.json</p>
            </div>
            <span className="text-[#ffcb05]">➜</span>
            <div className="space-y-1 text-left">
              <p className="rounded-lg bg-red-500/20 px-2.5 py-1 text-red-200">🎲 Tableros 3D + fichas</p>
              <p className="rounded-lg bg-amber-500/20 px-2.5 py-1 text-amber-200">🃏 Barajas Póker y Conquián</p>
              <p className="rounded-lg bg-emerald-500/20 px-2.5 py-1 text-emerald-200">🁣 Fichas Dominó 0–6</p>
            </div>
          </div>
        ),
        tips: [
          "Los packs pesan pocos kilobytes y se activan o desactivan al instante sin reinstalar la APK.",
        ],
      },
      {
        badge: "PACKS · CÓMO CREAR E INSTALAR",
        title: "Crea con los editores integrados y comparte en 3 pasos",
        summary:
          "No necesitas programar para crear contenido comunitario: usa los editores visuales incluidos dentro de cada juego y exporta tu paquete listo para compartir.",
        visual: (
          <div className="grid gap-2 text-left text-xs sm:grid-cols-3">
            <div className="rounded-xl border border-emerald-400/50 bg-[#0b1122] p-3">
              <p className="font-pixel text-[8px] text-emerald-300">PASO 1 · EDITAR</p>
              <p className="mt-1 text-slate-200">Abre <strong>Studio</strong> (Monopoly), <strong>Editor de Cartas</strong> o <strong>Editor de Dominó</strong> y cambia nombres, colores, precios o imágenes.</p>
            </div>
            <div className="rounded-xl border border-amber-400/50 bg-[#0b1122] p-3">
              <p className="font-pixel text-[8px] text-amber-300">PASO 2 · EXPORTAR</p>
              <p className="mt-1 text-slate-200">Pulsa <strong>⬇️ Exportar .gordopack.json</strong> y envíalo por WhatsApp o súbelo a GitHub.</p>
            </div>
            <div className="rounded-xl border border-sky-400/50 bg-[#0b1122] p-3">
              <p className="font-pixel text-[8px] text-sky-300">PASO 3 · INSTALAR</p>
              <p className="mt-1 text-slate-200">En <strong>📦 Packs Comunitarios</strong> sube el archivo, pega la URL o usa el catálogo de 1 clic.</p>
            </div>
          </div>
        ),
        tips: [
          "Para imágenes en tus packs usa enlaces públicos (PNG/WebP) para que cualquier celular las cargue al instante.",
          "Puedes combinar varios juegos en un mismo .gordopack.json siguiendo la plantilla en 📦 Packs Comunitarios.",
        ],
      },
    ],
  },
];

export function TutorialModal({
  initialTopic = "hub",
  onClose,
}: {
  initialTopic?: TutorialTopic;
  onClose: () => void;
}) {
  const [topic, setTopic] = useState<TutorialTopic>(initialTopic);
  const [slideIdx, setSlideIdx] = useState(0);

  const guide = TUTORIAL_GUIDES.find((g) => g.id === topic) ?? TUTORIAL_GUIDES[0]!;
  const slide = guide.slides[Math.min(slideIdx, guide.slides.length - 1)]!;

  const switchTopic = (next: TutorialTopic) => {
    setTopic(next);
    setSlideIdx(0);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowRight") {
        setSlideIdx((i) => Math.min(guide.slides.length - 1, i + 1));
      } else if (e.key === "ArrowLeft") {
        setSlideIdx((i) => Math.max(0, i - 1));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [guide.slides.length, onClose]);

  const isLastSlide = slideIdx >= guide.slides.length - 1;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 backdrop-blur-xs sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Centro de Tutoriales de Gordopoly"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="max-h-[94vh] w-full max-w-2xl overflow-y-auto rounded-3xl border-[3px] bg-[#10192e] p-4 text-white shadow-[0_14px_0_#060a14] sm:p-6"
        style={{ borderColor: guide.accent }}
      >
        {/* Cabecera */}
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="font-pixel text-[9px] tracking-widest" style={{ color: guide.accent }}>
              ACADEMIA GORDOPOLY · GUÍA INTERACTIVA
            </p>
            <h2 className="font-display mt-1 text-2xl font-black text-white">
              🎓 Cómo Jugar y Crear Packs
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="retro-btn rounded-xl border-2 border-white/25 bg-[#1e2948] px-3 py-1 text-sm font-extrabold text-white"
          >
            ✕
          </button>
        </div>

        {/* Selector de temas */}
        <div className="mt-3.5 flex flex-wrap gap-1.5">
          {TUTORIAL_GUIDES.map((g) => {
            const active = g.id === topic;
            return (
              <button
                key={g.id}
                type="button"
                onClick={() => switchTopic(g.id)}
                className={`rounded-xl border-2 px-3 py-1.5 text-xs font-extrabold transition ${
                  active
                    ? "bg-white/15 text-white shadow-sm"
                    : "border-white/10 bg-[#0b1122] text-slate-300 hover:border-white/30"
                }`}
                style={active ? { borderColor: g.accent } : undefined}
              >
                {g.icon} {g.label}
              </button>
            );
          })}
        </div>

        {/* Tarjeta del paso actual */}
        <div className="mt-4 space-y-4 rounded-2xl border-2 border-white/15 bg-[#0b1122]/90 p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <span
              className="rounded-full px-2.5 py-0.5 font-pixel text-[8px] tracking-wider text-[#10192e]"
              style={{ background: guide.accent }}
            >
              {slide.badge}
            </span>
            <span className="font-pixel text-[9px] text-slate-400">
              {slideIdx + 1} / {guide.slides.length}
            </span>
          </div>

          <div>
            <h3 className="font-display text-xl font-extrabold text-[#ffcb05] sm:text-2xl">
              {slide.title}
            </h3>
            <p className="mt-1 text-sm font-semibold leading-relaxed text-slate-200">
              {slide.summary}
            </p>
          </div>

          {/* Escena visual interactiva del paso */}
          <div className="rounded-2xl border border-white/10 bg-gradient-to-b from-[#152242] to-[#0c1428] p-4">
            {slide.visual}
          </div>

          {/* Consejos rápidos */}
          <ul className="space-y-1.5 text-xs font-semibold text-slate-300">
            {slide.tips.map((tip, idx) => (
              <li key={idx} className="flex items-start gap-2">
                <span className="text-[#ffcb05]">★</span>
                <span>{tip}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Navegación inferior */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            {guide.slides.map((_, idx) => (
              <button
                key={idx}
                type="button"
                aria-label={`Ir al paso ${idx + 1}`}
                onClick={() => setSlideIdx(idx)}
                className={`h-2.5 rounded-full transition-all ${
                  idx === slideIdx ? "w-7 bg-[#ffcb05]" : "w-2.5 bg-white/25"
                }`}
              />
            ))}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={slideIdx === 0}
              onClick={() => setSlideIdx((i) => Math.max(0, i - 1))}
              className="retro-btn rounded-xl border-2 border-white/20 bg-[#1e2948] px-4 py-2 text-xs font-extrabold text-white disabled:opacity-35"
            >
              ← Anterior
            </button>
            {isLastSlide ? (
              <button
                type="button"
                onClick={onClose}
                className="retro-btn rounded-xl border-2 border-emerald-300 bg-[#16a34a] px-5 py-2 text-xs font-extrabold text-white"
              >
                ✓ ¡Entendido, a jugar!
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setSlideIdx((i) => Math.min(guide.slides.length - 1, i + 1))}
                className="retro-btn rounded-xl border-2 border-[#fde047] bg-[#e3350d] px-5 py-2 text-xs font-extrabold text-white"
              >
                Siguiente →
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
