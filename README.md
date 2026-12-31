# 🎲 Gordopoly Arcade — Plataforma Modular de Juegos de Mesa 3D

**Gordopoly Arcade** es una colección retro-moderna de juegos de mesa diseñada para jugar desde tu **celular** y proyectar la mesa en **Android TV (16:9)**, con un motor abierto de **Packs Comunitarios (`.gordopack.json`)**.

## 🎮 Juegos Incluidos (Edición Base Limpia)
1. **Monopoly 3D (`Gordopoly`)**: Tableros originales (*Gordopoly Clásico* y *Neón Arcade 80s*), fichas 3D en acabado *Plástico 3D* o *Metalizado*, reglas y metas configurables (dinero, propiedades, grupos o contrarreloj), **Gordopoly Studio** y **Visor Android TV (`?tv=1`)**.
2. **Cartas (`GordoCards`)**:
   - **♠️ Póker Texas Hold'em**: ciegas, Flop/Turn/River/Showdown, evaluador exacto de 7 cartas, bots y Modo TV (oculta cartas privadas en pantalla).
   - **🎴 Conquián Clásico Mexicano (40 cartas)**: tercias, corridas (`7-10-11-12`), pegar cartas, robar descarte y victoria con 9 cartas bajadas.
   - **🎨 Editor de Barajas** integrado con exportación a `.gordopack.json`.
3. **Dominó (`GordoDominó`)**:
   - **🏆 Clásico a 100 puntos** y **⚡ Ronda Rápida** (Doble-6, 2–4 jugadores con pozo y detección de juego trancado).
   - **🎨 Editor de Fichas** integrado (puntos clásicos o emblemas/imágenes por número 0–6) y Modo TV.

## 📦 Packs Comunitarios (`.gordopack.json` v1)
La **APK base** contiene únicamente los juegos y estilos originales de Gordopoly. Cualquier temática comunitaria se instala aparte en 1 clic desde **📦 Packs Comunitarios** (archivo local o URL):
- Ejemplo incluido en este repositorio como contenido externo: [`community-packs/pokemon-universe.gordopack.json`](community-packs/pokemon-universe.gordopack.json) (5 tableros 3D, 2 barajas de Póker/Conquián y fichas de Dominó Doble-6).

## 🤖 Compilación de APK Android en la Nube
El workflow [`.github/workflows/build-apk.yml`](.github/workflows/build-apk.yml) compila automáticamente **`Gordopoly-3D-Android.apk`** en Ubuntu mediante **Capacitor 6 + Gradle**, con soporte para red local Wi-Fi (`usesCleartextTraffic`) y **Android TV (`LEANBACK_LAUNCHER`)**, descargable desde la pestaña **Actions**.

## 🚀 Ejecutar localmente (Node.js 22+)
```bash
npm install
npm run build
npm start
# Abre http://localhost:3001 (o http://localhost:3001/?tv=1 para Modo Android TV)
```
