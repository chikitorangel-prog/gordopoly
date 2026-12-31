# 🎲 Gordopoly Arcade — Colección 3D Modular de 6 Juegos de Mesa

**Gordopoly Arcade** es una plataforma retro-moderna de **6 juegos de mesa en 3D** diseñada para jugar en **celular** y **Android TV (16:9)**, con editores visuales, **Academia interactiva de Tutoriales** y soporte universal de **Packs Comunitarios (`.gordopack.json`)**.

## 🎮 Los 6 Juegos Incluidos (Edición Base Limpia)
1. **🎲 Monopoly 3D (`Gordopoly`)**: Tableros base *Gordopoly Clásico* y *Neón Arcade 80s* en Three.js PBR, figuras 3D en *Plástico 3D* o *Metalizado*, reglas/metas/contrarreloj, **Gordopoly Studio** y **Visor Android TV (`?tv=1`)**.
2. **🃏 Cartas 3D (`GordoCards`)**: **♠️ Póker Texas Hold'em** (evaluador exacto 7 cartas, pilas de fichas 3D, cartas holográficas) y **🎴 Conquián Clásico Mexicano** (40 cartas `7→10→11`, tercias/corridas, ganar con 9) + Editor de Barajas + Modo TV.
3. **🁣 Dominó 3D (`GordoDominó`)**: **Doble-6 Clásico a 100 pts** y **Ronda Rápida** con fichas 3D extruidas con remache dorado, pozo, juego trancado, Editor de Fichas y Modo TV.
4. **🐍 Serpientes y Escaleras 3D (`GordoSnakes`)**: Tablero **Three.js 3D real** (49 Exprés y 100 Clásico) con escaleras de madera 3D esculpidas, serpientes 3D curvas con ojos y anillos, fichas 3D animadas, Editor 3D y Modo TV.
5. **🌈 Ocho Loco / GordoUno 3D (`GordoOcho`)**: Cartas 3D holográficas con `+2`, `+4`, Reversa, Salto y Comodines de color + Editor de Barajas y Modo TV.
6. **🎺 Lotería Mexicana 3D (`GordoLotería`)**: Cantor animado con voz opcional en español, frijolitos 3D, 4 patrones (*Línea*, *4 Esquinas*, *Centro*, *Tabla Llena*), Editor de Cartas y **Modo Cantor TV 16:9**.

## 📦 Packs Comunitarios (`.gordopack.json` v1)
La **APK base** incluye solo juegos y temas originales de Gordopoly. El contenido comunitario se instala aparte en 1 clic desde **📦 Packs Comunitarios**:
- Mega Pack externo de ejemplo para los 6 juegos: [`community-packs/pokemon-universe.gordopack.json`](community-packs/pokemon-universe.gordopack.json).

## 🤖 Compilación de APK Android en la Nube
[`.github/workflows/build-apk.yml`](.github/workflows/build-apk.yml) compila automáticamente **`Gordopoly-3D-Android.apk`** en GitHub Actions (Capacitor 6 + Java 21 + Gradle + Android TV `LEANBACK_LAUNCHER`).
