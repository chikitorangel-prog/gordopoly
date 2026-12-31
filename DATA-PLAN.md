# Data Plan

## Context provenance
- `Quiero un estilo monopoly multijugador, con los tableros reales que existen en físico` (verbatim request; define alcance: multijugador compartido + tableros físicos reales, no uno inventado)
- Mario se comunica en español es-419 (memoria); toda la UI en español, nombres de Pokémon sin traducir, líderes de gimnasio con su nombre en español.

## Tested sources
### Bulbapedia — las 5 ediciones físicas de Monopoly Pokémon
**Used by**: datos estáticos del juego (tableros, propiedades, fichas, reglas especiales) compilados en el código compartido cliente/servidor; no se consulta en runtime.
**Test command**: `browser.open` sobre las páginas de Bulbapedia enlazadas desde resultados de búsqueda.
**Sample output**:
- 1999 Collector's (Kanto): https://bulbapedia.bulbagarden.net/wiki/Pokemon_Monopoly_1999 — propiedades por gimnasio (Brock: Geodude/Onix; Misty: Staryu/Starmie/Horsea; Lt. Surge: Voltorb/Electabuzz/Raichu; Erika: Victreebel/Tangela/Vileplume; Sabrina: Kadabra/Mr. Mime/Venomoth; Koga: Koffing/Muk/Weezing; Blaine: Growlithe/Ponyta/Rapidash; Giovanni: Nidoqueen/Nidoking), Poké Balls como ferrocarriles, Zapdos/Articuno servicios, Gary/Team Rocket impuestos, Professor Oak=Chance, Trainer Battle=Community Chest, fichas Bulbasaur/Charmander/Blastoise/Pikachu/Clefairy/Mewtwo (+edición pewter), regla opcional Pokémon Power Doubles (dobles 1-6 con efectos listados).
- 2001 Gold & Silver (Johto): https://bulbapedia.bulbagarden.net/wiki/Monopoly:_Pok%C3%A9mon_Edition_(2001) — Pikachu/Hoothoot; Bellossom/Spinarak/Snubbull; Stantler/Quagsire/Blissey; Sentret/Sunflora/Hoppip; Gligar/Mareep/Scizor; Pineco/Wobbuffet/Wooper; Houndour/Skarmory/Azumarill; Pichu/Entei; ferrocarriles = iniciales Johto + Heracross; servicios = Zephyr/Hive Badge; Professor Elm=Chance, Ash=Community Chest; fichas Pikachu/Chikorita/Cyndaquil/Totodile/Bellossom/Marill; Power Doubles propios.
- 2014 Kanto Edition: https://bulbapedia.bulbagarden.net/wiki/Monopoly:_Pok%C3%A9mon_Kanto_Edition — mismas propiedades que 1999, Blue Attacks en vez de Gary, fichas Bulbasaur/Charmander/Squirtle/Pikachu/Jigglypuff/Eevee (+Meowth/Psyduck/Cubone/Magikarp en la exclusiva GameStop 2015, cuyas Power Cards se documentan pero quedan fuera del alcance jugable inicial).
- 2016 Johto Edition: https://bulbapedia.bulbagarden.net/wiki/Monopoly:_Pok%C3%A9mon_Johto_Edition — Falkner: Noctowl/Pidgeotto; Bugsy: Pinsir/Heracross/Scizor; Whitney: Clefable/Girafarig/Miltank; Morty: Gastly/Haunter/Gengar; Chuck: Hitmonchan/Hitmonlee/Primeape; Jasmine: Magnemite/Skarmory/Steelix; Pryce: Seel/Dewgong/Piloswine; Clair: Kingdra/Dragonite; Raikou/Suicune servicios; Rival/Team Rocket impuestos; Professor Elm/Trainer Battle; fichas Pikachu/Chikorita/Cyndaquil/Totodile/Pichu/Togepi.
- 2024 Pokémon Edition: https://bulbapedia.bulbagarden.net/wiki/Monopoly:_Pok%C3%A9mon_Edition_(2024) — juego distinto: 16 ubicaciones por tipo (Rocky Path/Cliffside, Snowy Mountain/Glacier, Cave/Forest, Gym/Stadium, Plateau/Desert, Town/City, Field/Countryside, River/Beach) con costo de exploración 1-5 Poké Balls, Lapras en vez de ferrocarriles, Adventure/Challenge, dado de captura, batalla por ubicación, ganar completando los 8 tipos o siendo el último con Poké Balls; fichas Pikachu/Sprigatito/Fuecoco/Quaxly; 2-4 jugadores.
**Processing**: precios/rentas clásicos estándar de Monopoly (el reglamento Kanto confirma: 'All property values are the same as in the original game', vía https://www.rulespal.com/monopoly-pokemon-kanto-edition/rulebook). Orden de casillas = layout clásico de 40; para 2024, layout de 32 derivado del clásico (2 ubicaciones por color, sin impuestos/servicios) con las ubicaciones y costos documentados. Textos exactos de cartas Chance/Community de cada edición no están publicados en las fuentes; se usan efectos estándar de Monopoly con ambientación de cada mazo (Professor Oak/Elm, Trainer Battle, Ash, Adventure/Challenge), sin afirmar que son los textos impresos.

### RulesPal — reglamento 2024 y fichas de Pokémon salvajes
**Used by**: motor 2024 (explorar/capturar/batallar/Lapras/cárcel) y lista de 48 Pokémon capturables por tipo.
**Test command**: `browser.open` https://www.rulespal.com/monopoly-pokemon-edition/rulebook
**Sample output**: Rock: Geodude, Graveler, Onix, Rhydon, Tyranitar, Rockruff; Ice: Spheal, Abomasnow, Mamoswine, Froslass, Cubchoo, Eiscue; Psychic: Alakazam, Slowpoke, Espeon, Wobbuffet, Gardevoir, Gothorita; Fighting: Mankey, Machamp, Hitmonlee, Lucario, Hawlucha, Bewear; Fire: Charmander, Vulpix, Arcanine, Rapidash, Magmar, Torkoal; Electric: Voltorb, Jolteon, Ampharos, Elekid, Zebstrika, Yamper; Grass: Bulbasaur, Exeggutor, Sceptile, Pansage, Rowlet, Smoliv; Water: Squirtle, Magikarp, Marill, Mudkip, Mantyke, Greninja. Inicio con 20 Poké Balls, GO da 2, salir de la cárcel cuesta 1 o sacar 6.

### Arte oficial de Pokémon (PokeAPI sprites repo)
**Used by**: imagen de cada casilla-propiedad, ficha de jugador y Pokémon capturable; se descargan en build-time, se redimensionan y se importan como assets propios (nunca hotlink en runtime).
**Test command**: `curl -sI https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/25.png` → 200 image/png; lote de ids (1,25,94,149,248,906,909,912,131) → 200, 90-200KB c/u; id 658 dio 503 transitorio (reintentar; fallback al sprite `sprites/pokemon/658.png`).
**Processing**: descargar official-artwork por id de Pokédex, reducir a ~320px webp con GraphicsMagick, guardar en `client/src/assets/pokemon/<id>.webp`, importar con glob. ~110 Pokémon únicos entre los 5 tableros.

## Long-term data behavior
- **Refresh policy**: sin datos externos en runtime; el estado de partida vive en la DB del Space y se sincroniza entre jugadores con `ctx.invalidateQueries()` tras cada acción + `useSpaceViewer()` para presencia.
- **Growth**: una partida activa por Space (lobby → en curso → terminada); registro de eventos acotado a las últimas ~80 entradas dentro del estado.
- **Ordering**: orden de turnos = orden de asientos al iniciar; registro cronológico.
- **Time semantics**: sin fechas de juego; solo timestamps de creación/actualización para mostrar antigüedad de la partida.

## Rejected approaches
- **Tried**: descargar la imagen del tablero 2024 de Bulbapedia para confirmar posiciones de cartas.
  **Why rejected**: el host devolvió HTML de bloqueo; se usa el layout clásico derivado y las ubicaciones/costos documentados.
- **Tried**: un solo tablero Kanto.
  **Why rejected**: el usuario pidió 'los tableros reales' en plural; el motor clásico genérico permite los 4 tableros clásicos (1999/2001/2014/2016) cambiando datos, y el 2024 con su motor de captura.

## Actualización 2026-12-29 (3D / Full HD)
- Arte oficial re-descargado del mismo repo de PokeAPI (official-artwork) y convertido a webp 448×448 q88 (125 imágenes, ~3.0 MB) para texturas nítidas en Full HD.
- Tablero 3D con three.js (npm `three` + `@types/three` 0.180.0, importado en cliente; sin CDN): casillas elevadas con texturas canvas 384px, fichas sprite, dados 3D, edificios; render a devicePixelRatio máx. 2 con antialias y sombras 2048.

## Actualización 2026-12-29 (tableros y fichas originales)
- Mario pidió usar los mapas/fichas originales y ser lo más detallado/preciso posible, adaptando desde PDFs.
- Fuentes consultadas: PDF oficial de reglas Kanto 2014 (USAopoly, spencers.scene7.com/is/content/Spencers/productInfoDownloads/07284052.pdf), PDF Johto 2016 (manuals.plus), Bulbapedia 1999/2001 (dos sets de fichas 1999: pintadas Bulbasaur/Charmander/Blastoise/Pikachu/Clefairy/Mewtwo y pewter Charmander/Pikachu/Meowth/Psyduck/Poliwhirl/Snorlax; Centros azules/Marts rojos invertidos; dados rojo+blanco), fotos cenitales de los tableros 1999 y Kanto 2014 (image-search: eBay/tikicdn) para el diseño impreso: centro con mapa de la región + banner MONOPOLY diagonal + logo Pokémon + "Gotta catch 'em all!", casillas verde menta con banda exterior y "#74 Geodude" (1999/2001) vs crema con banda interior y arte en óvalo (2014/2016), esquinas clásicas, mazos Profesor Oak/Batalla de Entrenador.
- Implementación: recreación fiel por edición (tema en Board3D: mapa procedural de Kanto/Johto, texturas de casilla como las impresas, fichas-figura con material original —metal plateado 2014/2016, pintadas 1999/2001, plástico 2024—, edificios con colores originales, dados con colores originales, dado de captura 2024). No se copia el escaneo del tablero; se recrea el diseño con el arte oficial de cada Pokémon.

## Actualización 2026-12-29 (menú de réplica)
- Mario pidió menú para ver fichas, tablero y tarjetas por separado, réplica 1:1.
- Verificado en internet: contenido de caja Kanto 2014 (28 títulos, 16+16 cartas, 32 Marts, 12 Centros, 6 fichas metal) y 1999 (Bulbapedia: 6 fichas pintadas/pewter, 32 Centros azules translúcidos, 12 Marts rojos, 28 títulos, 16+16, 7 denominaciones, charolas; dados rojo+blanco), reparto inicial ₽1500 (2×500/100/50, 6×20, 5×10/5/1).
- Galería con pestañas Tablero/Fichas/Tarjetas/Billetes y piezas por edición.

## Actualización 2026-12-29 (haz todo: vista limpia, fichas, tarjetas/billetes)
- Mario aceptó las tres opciones de la auditoría. Vista física limpia: tablero impreso cenital con casillas rectangulares, texto orientado por lado, mazos en el centro y zoom (botones/pellizco/arrastre/lados); el 3D pierde pasto, árboles, nubes y la Poké Ball flotante (mesa neutra).
- Fichas detalladas por variante/acabado real (metal plateado 2014/2016, pewter gris mate vs pintada 1999, pintadas 2001, plástico 2024) con grosor de pieza fundida, base con aro y placa, y giro en la vista grande; en el 3D las fichas ganan capas de grosor y acabado por material.
- Tarjetas y billetes como impresos: papel con grano, letra chica y copyright en títulos, reverso hipotecario volteable, reversos de mazo con canto de pila y arte, billetes con guilloché, denominaciones en esquinas, óvalo central con Pikachu y reverso volteable. Sin fuentes nuevas: mismos datos verificados de Bulbapedia/reglamentos ya registrados arriba.
