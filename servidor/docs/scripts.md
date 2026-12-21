# Scripts de sala: dueños, admins y comandos

Cada servidor puede tener su propio **script**: un archivo JavaScript que decide cómo funciona la sala. Con él, el dueño crea sus comandos (`!mute`, `!kick`, `!stats`…), da admin a quien quiera, pone rangos y niveles en el chat, guarda estadísticas o conecta la sala con un bot de Discord.

El juego no trae comandos de chat: **los hace cada dueño**. El juego solo da las herramientas, que se describen aquí. Funciona como la API de salas de HaxBall (`haxball.js`): si ya hiciste un script de HaxBall, lo vas a reconocer.

- [Roles](#roles)
- [Primer script](#primer-script)
- [Eventos](#eventos)
- [Métodos](#métodos)
- [Comandos](#comandos)
- [Jugadores](#jugadores)
- [Datos que se guardan](#datos-que-se-guardan)
- [Colores y estilos del chat](#colores-y-estilos-del-chat)
- [Recargar sin reiniciar](#recargar-sin-reiniciar)
- [Consejos](#consejos)

## Roles

| Rol | Quién es | Qué puede hacer |
|---|---|---|
| **Dueño** | Quien monta el servidor. Su ID va en `duenos` de `servidor.json`. | Todo lo de un admin. Además, los comandos marcados `owner: true`. Un admin no lo puede expulsar. |
| **Admin** | Quien el dueño elija: en `admins` de `servidor.json`, con la orden `admin <nombre>` en la consola o desde el script (`sala.setPlayerAdmin`). | Lo mismo que el anfitrión de una sala normal: en la sala ve las opciones (circuito, vueltas, bots), los botones **Expulsar** y **Banear**, la lista de baneados y **Iniciar carrera**. Además, los comandos marcados `admin: true`. |
| **Jugador** | Todos los demás. | Correr y chatear, y los comandos que el dueño deje abiertos. |

Cada jugador tiene un **ID** fijo (en el código se llama `auth`). Lo ve en **Multijugador**, abajo: «Tu ID de jugador», con un botón para copiarlo. Para hacer a alguien dueño o admin para siempre, pídele su ID y ponlo en `servidor.json`:

```json
"duenos": ["kQ3v9xT2mWb8YpL4"],
"admins": ["Zr7NcE1uHs0aPq6D", "b2Wm4KjT9xLcV5Rn"],
"script": "mi-sala.js"
```

El ID está guardado en el navegador del jugador. Si borra los datos del navegador o entra desde otro, tendrá un ID nuevo.

La orden `jugadores` de la consola muestra el ID de cada uno que esté en la sala.

## Primer script

1. Crea `mi-sala.js` junto a `servidor.json`.
2. Pon `"script": "mi-sala.js"` en `servidor.json`.
3. Reinicia el servidor. En el registro aparece `Script cargado: mi-sala.js (1 comando(s))`.

```js
module.exports = sala => {
  sala.onPlayerJoin = jugador => {
    sala.sendAnnouncement('Bienvenido, ' + jugador.name, jugador.id, 0x1fd88f, 'bold');
  };

  sala.command('kick', { admin: true, help: '!kick <jugador> [motivo]' }, (admin, args) => {
    const objetivo = sala.findPlayer(args[0]);
    if (!objetivo) return sala.sendAnnouncement('No encuentro a ese jugador.', admin.id, 0xff6b5e);
    sala.kickPlayer(objetivo.id, args.slice(1).join(' ') || 'por ' + admin.name, false);
  });
};
```

El script es un módulo de Node.js: puede usar `require` (por ejemplo, `fs` o una biblioteca de Discord instalada con `npm install` en la carpeta `servidor`).

Hay un ejemplo completo en [`ejemplos/comunidad.js`](../ejemplos/comunidad.js): rangos y niveles en el chat, `!mute` con tiempo, `!kick`, `!ban`, `!pista`, `!stats`, `!admin` y estadísticas que se guardan.

## Eventos

Se asignan como funciones en el objeto `sala`. Todos son opcionales. Pueden ser `async`.

| Evento | Cuándo | Recibe |
|---|---|---|
| `onRoomReady()` | Al cargar el script. | — |
| `onPlayerJoin(jugador)` | Entra un jugador. | [jugador](#jugadores) |
| `onPlayerLeave(jugador)` | Sale un jugador (también si lo expulsan). | jugador |
| `onPlayerChat(jugador, mensaje)` | Un jugador escribe en el chat. **Si devuelve `false`, el mensaje no se publica.** Los [comandos](#comandos) llegan antes y no pasan por aquí. | jugador, texto (hasta 140 caracteres) |
| `onPlayerKicked(jugador, motivo, baneado, porQuien)` | Alguien fue expulsado o baneado. `porQuien` es el admin que pulsó el botón, o `null` si fue el script o la consola. | jugador, texto, `true`/`false`, jugador o `null` |
| `onPlayerAdminChange(jugador, porQuien)` | Alguien recibió o perdió el admin (`jugador.admin` dice cómo quedó). | jugador, jugador o `null` |
| `onRaceStart(carrera)` | Empieza una carrera. | `{ track, laps, bots, players: [jugador] }` |
| `onPlayerLap(jugador, vuelta, tiempo, valida)` | Un jugador completa una vuelta. `tiempo` en segundos. `valida` es `false` si se salió de pista. | jugador, número, número, `true`/`false` |
| `onPlayerFinish(jugador, posicion, tiempo, mejorVuelta)` | Un jugador cruza la meta en la última vuelta. | jugador, número, segundos, segundos o `null` |
| `onRaceEnd(carrera)` | Termina la carrera (llegaron todos, se acabó el tiempo, la terminó un admin…). | ver abajo |
| `onUnload()` | Antes de recargar el script o de apagar el servidor. | — |

`onRaceEnd` recibe:

```js
{
  reason: 'todos llegaron',          // por qué terminó
  track: 'Pacífico', laps: 5, time: 312.4,
  results: [                          // en orden de llegada
    { position: 1, player: { id, name, auth, … }, name: 'Ana', bot: false, finished: true, time: 301.25, bestLap: 58.9 },
    { position: 2, player: null, name: 'VER', bot: true, finished: true, time: 305.1, bestLap: 59.4 }
  ]
}
```

En los bots, `player` es `null`.

## Métodos

Los que cambian algo devuelven una promesa: puedes usar `await` si necesitas saber el resultado, o ignorarla. Si algo falla (por ejemplo, un id que ya no está), el error queda en el registro del servidor y la promesa se rechaza.

### Jugadores

| Método | Qué hace |
|---|---|
| `getPlayerList()` | Lista de [jugadores](#jugadores) en la sala, al momento. |
| `getPlayer(id)` | Un jugador por su id, o `null`. |
| `findPlayer(texto)` | Busca por `#id`, por nombre exacto o por el comienzo del nombre (si solo hay uno que coincide). Acepta `@nombre`. Devuelve el jugador o `null`. |
| `kickPlayer(id, motivo, banear)` | Expulsa (`banear = false`) o banea (`true`). El jugador ve el motivo. |
| `setPlayerAdmin(id, admin)` | Da (`true`) o quita (`false`) el admin. |
| `getBans()` | Promesa con la lista de baneados: `[{ auth, name }]`. |
| `clearBan(auth)` | Quita el baneo de ese ID. |
| `clearBans()` | Quita todos los baneos. |

Los baneos duran mientras el servidor esté encendido. Para baneos permanentes, guárdalos con [`storage`](#datos-que-se-guardan) y expulsa en `onPlayerJoin`.

### Chat

| Método | Qué hace |
|---|---|
| `sendAnnouncement(texto, id, color, estilo, sonido)` | Aviso en el chat. `id`: a quién (`null` = a todos). `color`: `0xRRGGBB` o `'#rrggbb'`. `estilo`: `'normal'`, `'bold'`, `'italic'`, `'small'`, `'small-bold'`, `'small-italic'`. `sonido`: `0` ninguno, `1` normal, `2` notificación. Hasta 300 caracteres. |
| `sendChat(texto)` | Mensaje normal en el chat, con el nombre del servidor. |
| `command(nombre, opciones, funcion)` | Crea un comando. Ver [Comandos](#comandos). |
| `getCommands()` | Lista de comandos: `[{ name, admin, owner, help }]`. Útil para un `!ayuda`. |

### Carrera y sala

| Método | Qué hace |
|---|---|
| `startRace()` | Empieza la carrera ya (si hay pilotos y no hay otra en curso). |
| `stopRace(motivo)` | Termina la carrera actual y guarda el replay. |
| `getRace()` | Promesa con el estado: `{ status: 'lobby' o 'racing', track, laps, bots, nextStart }` y, en carrera, `time` y `cars: [{ position, player, name, bot, lap, finished, time, bestLap }]`. |
| `getTracks()` | Promesa con los nombres de las pistas cargadas, en orden. |
| `setTrack(nombreONumero)` | Pista de la próxima carrera: número de la lista (desde 1) o nombre. Promesa con el nombre elegido. |
| `setLaps(n)` | Vueltas (1 a 50), desde la próxima carrera. |
| `setBots(n)` | Bots (0 a 7), desde la próxima carrera. |
| `setMinPlayers(n)` | Pilotos necesarios para que empiece la cuenta atrás (1 a 8). |
| `setPassword(clave)` | Pone contraseña. `setPassword(null)` la quita. |
| `setName(nombre)` | Cambia el nombre de la sala (hasta 24 caracteres). |

### Otros

| Método o dato | Qué hace |
|---|---|
| `config` | Lo que hay en `servidor.json` (sin la contraseña ni `turn`). |
| `log(...)` | Escribe en el registro del servidor. |
| `parseTime(texto)` | Convierte `'30s'`, `'10m'`, `'2h'`, `'1d'` o un número de segundos en milisegundos. Devuelve `null` si no entiende. |
| `storage(nombre)` | Datos que se guardan en disco. Ver [Datos que se guardan](#datos-que-se-guardan). |
| `setTimeout`, `setInterval`, `clearTimeout`, `clearInterval` | Como los de JavaScript, pero se cancelan solos al [recargar](#recargar-sin-reiniciar). Úsalos en lugar de los normales. |

## Comandos

```js
sala.command(nombre, opciones, funcion)
```

- `nombre`: la palabra después del `!`, sin mayúsculas. `'mute'` responde a `!mute` y a `!MUTE`.
- `opciones` (se puede omitir):
  - `admin: true`: solo admins y dueños.
  - `owner: true`: solo dueños.
  - `help: '...'`: descripción, para tu `!ayuda`.
  - `aliases: ['m']`: otros nombres.
  - `show: true`: el mensaje del comando también se publica en el chat. Por defecto no se publica.
- `funcion(jugador, args, texto)`: `args` son las palabras después del comando y `texto` es todo junto. Con `!mute Ana 10m`, `args` es `['Ana', '10m']` y `texto` es `'Ana 10m'`.

Si alguien sin permiso usa un comando de admin, recibe «No tienes permiso para usar !mute.» y no pasa nada más. Un mensaje que empieza con `!` pero no es un comando tuyo llega a `onPlayerChat` como cualquier otro.

Ejemplo de muteo con tiempo:

```js
const muteados = new Map(); // auth -> cuándo se acaba

sala.command('mute', { admin: true, help: '!mute <jugador> [tiempo]' }, (admin, args) => {
  const ms = sala.parseTime(args[1]) || 5 * 60000;
  const q = sala.findPlayer(args[0]);
  if (!q) return sala.sendAnnouncement('Uso: !mute <jugador o #id> [30s | 10m | 2h]', admin.id, 0xff6b5e);
  muteados.set(q.auth, Date.now() + ms);
  sala.sendAnnouncement(q.name + ' fue muteado por ' + admin.name, null, 0xff6b5e);
});

sala.onPlayerChat = (jugador, mensaje) => {
  if ((muteados.get(jugador.auth) || 0) > Date.now()) {
    sala.sendAnnouncement('Estás muteado.', jugador.id, 0xff6b5e, 'small');
    return false;
  }
};
```

## Jugadores

Cada jugador es un objeto así:

```js
{
  id: 3,              // número en esta sesión del servidor; se mantiene si se reconecta
  name: 'Ana',
  auth: 'Zr7NcE1u…',  // su ID de jugador: el mismo cada vez que entra desde ese navegador
  admin: true,        // los dueños también son admin
  owner: false,
  team: 2,            // escudería (0 a 7)
  racing: false       // está corriendo ahora
}
```

Usa `id` para los métodos (`kickPlayer`, `sendAnnouncement`…) y `auth` para recordar a alguien entre visitas (estadísticas, baneos, muteos, rangos).

Es una copia: cambiarla no cambia nada en la sala.

## Datos que se guardan

```js
const stats = sala.storage('stats');   // se lee de datos/stats.json (junto a servidor.json)
stats[jugador.auth] = { victorias: 3 };
stats.save();                          // lo escribe en disco
```

`storage` devuelve un objeto normal. Se guarda al llamar `save()`, cada 30 segundos si cambió, al recargar y al apagar el servidor. Puedes tener varios (`sala.storage('baneos')`, `sala.storage('rangos')`…).

Para algo más grande (una base de datos, la cuenta de Discord vinculada…), usa cualquier biblioteca de Node.js.

## Colores y estilos del chat

```js
sala.sendAnnouncement('Hosting by mi-vps', null, 0xffc23d, 'bold');      // a todos, dorado y en negrita
sala.sendAnnouncement('Te quedan 2 avisos', jugador.id, '#ff6b5e', 'small', 2); // solo a uno, con sonido
```

Para poner rangos o niveles en los mensajes, publica tú el mensaje con formato y devuelve `false` para que no salga el original:

```js
sala.onPlayerChat = (jugador, mensaje) => {
  const rango = jugador.admin ? '[ADMIN]' : '[PILOTO]';
  sala.sendAnnouncement(rango + ' ' + jugador.name + ': ' + mensaje, null, jugador.admin ? 0xffc23d : 0xeceff3);
  return false;
};
```

## Recargar sin reiniciar

Cambia el script y escribe `recargar` en la consola (o en `ordenes.txt`). El servidor llama a `onUnload`, cancela los temporizadores del script, olvida los comandos y vuelve a cargar el archivo. La sala sigue abierta y nadie sale.

Lo que guardes en variables del script se pierde al recargar. Lo de `storage` se mantiene.

Si el script tiene un error, sale en el registro con la línea, y la sala sigue funcionando sin script hasta que lo corrijas y recargues.

## Consejos

- Un error dentro de un evento o comando no tumba el servidor: queda en el registro como `[script] error en onPlayerChat: …`.
- `onPlayerChat` debe responder rápido. Si tarda más de 1,5 segundos, el mensaje se publica igual.
- Los mensajes de chat de los jugadores tienen como máximo 140 caracteres; los avisos, 300.
- Los jugadores no pueden hacerse pasar por otro: el ID lo comprueba Firebase al conectarse.
- El script corre en tu servidor con los permisos de tu usuario. No copies scripts de desconocidos sin leerlos.
