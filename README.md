# Grand Prix 2D · Gran Premio Perla

Juego de carreras de Fórmula 1 en vista cenital, para jugar en el navegador: **https://grand-prix2d.vercel.app/**

- Un jugador contra 7 rivales con IA, o contrarreloj.
- Multijugador en línea: cualquiera crea una sala desde su PC, o se monta una sala siempre abierta en un VPS.
- Editor de pistas: crea, exporta y comparte tus circuitos (`.pista.json`).
- Replays: graba tus carreras, míralas desde cualquier piloto y expórtalas (`.gpr`).

## Contenido

| Ruta | Qué es |
|---|---|
| `index.html` | El juego completo, en un solo archivo. Es lo que publica Vercel. |
| [`servidor/`](servidor/README.md) | Servidor dedicado para tener una sala siempre abierta en un VPS. |
| [`firebase/`](firebase/) | Reglas de seguridad de Firebase. Cómo ponerlas: [SEGURIDAD.md](SEGURIDAD.md). |
| [`servidor/docs/formatos.md`](servidor/docs/formatos.md) | Formato de pistas, replays y fichas de resultados, para quien haga herramientas o bots. |

¿Quieres que una IA monte un servidor en tu VPS por SSH? Pásale el enlace de este repositorio y dile que siga [`AGENTS.md`](AGENTS.md).

Seguridad y privacidad: [SEGURIDAD.md](SEGURIDAD.md).
