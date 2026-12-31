# Proyecto: Gordopoly Arcade (Plataforma Multi-Juego Modular + Android TV & APK)

## 1. Arquitectura General
**Gordopoly Arcade** es una plataforma de juegos de mesa en 3D/2D con estética **Retro Arcade** para celular y **Android TV (16:9)**, separando la **APK base limpia** de los **Packs Comunitarios (`.gordopack.json` v1)**:
- **Juegos Base (100 % originales en la APK):**
  1. **Monopoly 3D:** *Gordopoly Clásico* y *Neón Arcade 80s* (`BASE_BOARDS` en `server/src/boards.ts`), Studio de tableros, Galería 1:1 y Modo TV (`?tv=1`).
  2. **Cartas (`client/src/games/cardsEngine.ts`, `CardsGame.tsx`):** *Póker Texas Hold'em* (evaluador exacto 7 cartas) y *Conquián Clásico Mexicano* (40 cartas, tercias/corridas `7-10-11`, ganar con 9) + Editor de Barajas + Modo TV.
  3. **Dominó (`client/src/games/dominoEngine.ts`, `DominoGame.tsx`):** *Doble-6 Clásico a 100 pts* y *Ronda Rápida* (2–4 jugadores, pozo, juego trancado) + Editor de Fichas + Modo TV.
- **Formato Comunitario Universal (`.gordopack.json` v1 — `client/src/packs.ts`, `PacksHub.tsx`):**
  - Un solo JSON puede incluir `monopolyBoards`, `cardSkins` y `dominoSkins`, instalable desde archivo local, URL o 1 clic.
  - **Pack Comunitario externo:** `community-packs/pokemon-universe.gordopack.json` (74 KB), generado por `scripts/generate-pokemon-pack.mjs`, con los 5 tableros Monopoly 3D, 2 barajas temáticas (Póker/Conquián) y fichas de Dominó Doble-6.
- **Modo Dual Offline / LAN (`client/src/space-runtime.tsx`):** corre 100 % offline dentro del APK Android (`localStorage`) o conectado en red local Wi-Fi (SSE + SQLite `node:sqlite`).

## 2. Verificación y Simulaciones
- `npx tsx scripts/simulate-games.mjs`: **220/220** partidas de Monopoly 3D aprobadas (0 errores).
- `npx tsx scripts/simulate-all-games.mjs`: **600 manos de Póker**, **100 partidas de Conquián** y **100 partidas (573 rondas) de Dominó** aprobadas con **0 errores**, además de validación del pack comunitario.
- Verificación visual en navegador (`http://localhost:3001`): Hub Retro Multi-Juego (0 menciones a Pokémon), instalación en 1 clic del pack comunitario, Póker + Modo TV, Conquián con Baraja Pokémon, y Dominó Pokémon Doble-6 — **0 errores de consola y 0 imágenes rotas**.

## 3. GitHub y APK en la Nube
- **Repositorio:** `https://github.com/chikitorangel-prog/gordopoly`
- **Workflow Cloud APK:** `.github/workflows/build-apk.yml` compila `Gordopoly-3D-Android.apk` con `VITE_CLEAN_APK=1` (eliminando `packs/` y `assets/pokemon/` de `client/dist` para mantener la APK base limpia y ligera) con Capacitor 6 + Java 21 + Android TV Leanback en GitHub Actions (**nunca instalar Android Studio/SDK en `C:`**).
