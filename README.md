# Grand Prix 2D · Gran Premio Perla

Juego de carreras de Fórmula 1 en vista cenital, para jugar en el navegador: **https://grand-prix2d.vercel.app/**

- Un jugador contra 7 rivales con IA, o contrarreloj.
- Multijugador en línea: cualquiera crea una sala desde su PC, o se monta una sala siempre abierta en un VPS.
- Servidores con dueños, admins y comandos de chat propios (`!mute 10m`, `!kick`, rangos, estadísticas), como en HaxBall. Ver [`servidor/docs/scripts.md`](servidor/docs/scripts.md).
- Editor de pistas: crea, exporta y comparte tus circuitos (`.pista.json`).
- Replays: graba tus carreras, míralas desde cualquier piloto y expórtalas (`.gpr`).

## Contenido

| Ruta | Qué es |
|---|---|
| `index.html` | El juego completo, en un solo archivo. Es lo que publica Vercel. |
| [`servidor/`](servidor/README.md) | Servidor dedicado para tener una sala siempre abierta en un VPS. |
| [`firebase/`](firebase/) | Reglas de seguridad de Firebase. Cómo ponerlas: [SEGURIDAD.md](SEGURIDAD.md). |
| [`servidor/docs/formatos.md`](servidor/docs/formatos.md) | Formato de pistas, replays y fichas de resultados, para quien haga herramientas o bots. |

## Controles

- **Teclado:** flechas o WASD para manejar. Las teclas se cambian en **Ajustes → Configurar teclas** (hasta 3 por acción).
- **Mando:** palanca izquierda o cruceta para girar, gatillo derecho para acelerar, gatillo izquierdo para frenar, A para el DRS, B para la energía extra, Y para volver a pista y Start para pausar. En los menús: cruceta o palanca para moverse, A para elegir y B para volver. Sirve para jugar en consolas sin teclado.
- **Pantalla táctil:** los botones salen solo en carrera y solo si juegas tocando la pantalla (celular o tableta). En una PC con pantalla táctil aparecen al tocarla y se esconden al usar el teclado. En **Ajustes → Botones táctiles** se pueden poner en Automático, Siempre o Nunca. En una sala hay un botón para abrir el chat.

## Versiones nuevas

Cuando cambia cómo se comunican el anfitrión y los jugadores, sube el número de versión de red (`NETV` en `index.html`). Desde ese momento, quien tenga abierta la versión anterior no puede entrar a las salas nuevas («Tu versión del juego no es la misma que la del anfitrión») hasta que recargue la página. Los servidores dedicados se reinician solos entre carreras para usar la versión nueva.

| Versión de red | Qué cambió |
|---|---|
| 7 | Dueños, admins y scripts en los servidores; avisos de sala con color y estilo. |
| 6 | Anfitrión autoritativo, pistas propias en línea, replays y servidor dedicado. |

## Pendiente de probar

- **Celular y consola reales:** los botones táctiles y el mando en los menús solo se probaron en un celular y un mando simulados.
- **Eventos de vuelta y llegada de los scripts** (`onPlayerLap`, `onPlayerFinish`): el código está, pero no se probaron con una carrera manejada de verdad.
- **Servidor dedicado en un VPS con Linux:** solo se probó en Windows.
- **Multijugador entre casas distintas** con ping alto y con redes que bloquean la conexión directa (para esas hace falta un servidor TURN).

¿Quieres que una IA monte un servidor en tu VPS por SSH? Pásale el enlace de este repositorio y dile que siga [`AGENTS.md`](AGENTS.md).

Seguridad y privacidad: [SEGURIDAD.md](SEGURIDAD.md).
