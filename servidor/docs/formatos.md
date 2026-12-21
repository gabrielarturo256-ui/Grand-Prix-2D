# Formatos de archivo

Para quien quiera hacer herramientas alrededor del juego: bots que publican replays, generadores de pistas, estadísticas.

## Pista (`.pista.json`)

Es un JSON:

```json
{
  "type": "gpperla-track",
  "v": 1,
  "n": "Prueba MX",
  "by": "gab",
  "theme": 2,
  "cp": [600, 1250, 1000, 1260, 1400, 1260, 1800, 1250, 2100, 1080, 2130, 760, 1950, 450, 1500, 340, 1000, 570, 500, 430, 290, 740, 330, 1080],
  "st": [1700, 1640]
}
```

| Campo | Qué es |
|---|---|
| `type`, `v` | Siempre `"gpperla-track"` y `1`. |
| `n` | Nombre (hasta 32 caracteres). |
| `by` | Autor (hasta 16 caracteres). |
| `theme` | Ambiente: `0` Pacífico, `1` Costa, `2` Desierto, `3` Nieve. |
| `cp` | Puntos de control en orden de marcha, como lista plana `x, y, x, y…`. De 4 a 120 puntos. El área es de 0 a 2400 en x y de 0 a 1584 en y. El juego une los puntos con una curva suave (Catmull-Rom) y la cierra. |
| `st` | Posición de la meta, en unidades del mundo (las de `cp` multiplicadas por 1,3; el mundo mide 3120 × 2060). Se usa el punto del trazado más cercano. La parrilla queda detrás. |

El juego rechaza una pista si es demasiado corta, tiene curvas muy cerradas, dos tramos demasiado juntos o cruzados, un tramo pegado al borde, o la meta y la parrilla fuera de una recta. La forma más fácil de hacer una pista válida es el editor del juego.

## Replay (`.gpr`)

Archivo binario, normalmente comprimido con gzip (si empieza por los bytes `1F 8B`, descomprímelo primero). Todos los números van en *little-endian*.

| Bytes | Contenido |
|---|---|
| 0-3 | `GPR1` en ASCII. |
| 4-7 | Largo de la cabecera en bytes (uint32). |
| 8… | Cabecera: JSON en UTF-8. |
| resto | Cuadros. |

Cabecera:

```json
{
  "type": "gpperla-replay", "v": 1, "id": 1797883390000, "date": 1797883390000, "hz": 20, "n": 449,
  "mode": "race", "laps": 1, "me": 3,
  "track": { "…": "la pista completa, en el formato de arriba" },
  "cars": [{ "code": "gab", "nick": "gab", "team": 0, "slot": 3, "fin": 19.412, "best": 19.412 }]
}
```

- `date`: fecha en milisegundos (Unix). `hz`: cuadros por segundo (20). `n`: número de cuadros.
- `mode`: `"race"` (carrera) o `"tt"` (contrarreloj). `me`: índice del coche de quien grabó (`-1` o cualquiera en un servidor).
- `cars[i].fin`: tiempo de llegada en segundos (0 si no terminó). `best`: mejor vuelta (0 si no hay). `team`: escudería de 0 a 7.

Cuadros: `n` cuadros seguidos; cada uno tiene, por cada coche en el orden de `cars`, 4 uint16:

| uint16 | Contenido |
|---|---|
| 0 | x × 10 (`65535` = el coche ya no está en la carrera) |
| 1 | y × 10 |
| 2 | rumbo: ángulo / 2π × 65536 |
| 3 | señales: 1 = DRS abierto, 2 = energía extra, 4 = frenando, 8 = fantasma (sin choque) |

## Ficha de resultados (`.json` junto al replay, solo servidores)

```json
{
  "sala": "Servidor de prueba",
  "pista": "Prueba MX",
  "vueltas": 1,
  "fecha": "2026-12-21T20:43:10.322Z",
  "motivo": "todos llegaron",
  "resultados": [
    { "pos": 1, "nombre": "ZEN", "bot": true, "equipo": "Azul Marea", "tiempo": 19.681, "mejorVuelta": 19.681 },
    { "pos": 2, "nombre": "gab", "bot": false, "equipo": "Vermilion", "tiempo": 19.718, "mejorVuelta": 19.718 }
  ]
}
```

`tiempo` es `null` si el piloto no terminó. Los tiempos incluyen las penalizaciones por límites de pista.
