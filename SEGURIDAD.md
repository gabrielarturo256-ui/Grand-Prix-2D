# Seguridad y privacidad

## 1. Reglas de Firebase (obligatorio)

Sin estas reglas, cualquiera puede leer, cambiar o borrar todos los datos del proyecto, y el «modo de prueba» de Firebase deja de funcionar al caducar. Hay que ponerlas en la consola de Firebase, en el proyecto `grand-prix2d`:

1. **Firestore Database → Reglas**: borra lo que haya, pega el contenido de [`firebase/firestore.rules`](firebase/firestore.rules) y pulsa **Publicar**.
2. **Realtime Database → Reglas**: borra lo que haya, pega el contenido de [`firebase/database.rules.json`](firebase/database.rules.json) y pulsa **Publicar**.
3. **Authentication → Método de acceso**: deja activado solo **Anónimo**.
4. Opcional: en **Realtime Database → Datos**, borra el nodo `_ping` (lo usaba una versión vieja del juego).

Con Firebase CLI también vale: `firebase deploy --only firestore:rules,database`.

### Qué protegen

| Dato | Quién puede leer | Quién puede escribir |
|---|---|---|
| Lista de salas (`rooms`) | Jugadores con sesión | Solo el anfitrión de cada sala. Cualquiera puede borrar una sala que lleve más de 2 minutos sin señal. |
| Solicitud para entrar a una sala (`rt/<sala>/<anfitrión>/in/<jugador>`) | Solo el anfitrión | Solo ese jugador |
| Respuesta del anfitrión (`rt/<sala>/<anfitrión>/out/<jugador>`) | Solo ese jugador | Solo el anfitrión |
| Todo lo demás | Nadie | Nadie |

Las solicitudes llevan datos de conexión (incluida la IP pública), así que nadie ajeno a la sala puede verlas. Las reglas también limitan tamaños y formatos.

## 2. Qué hace el juego

- **El anfitrión decide la carrera.** Los jugadores solo envían sus controles, numerados paso a paso. El anfitrión no deja que nadie vaya más rápido que el reloj, y los tiempos los mide él. Así no se puede trucar la velocidad, la posición ni la llegada.
- **El anfitrión filtra lo que dicen los jugadores** antes de reenviarlo: el nombre (máximo 16 caracteres, sin caracteres de control ni de dirección de texto), la escudería y el estado. Nadie puede hacerse pasar por servidor ni por otro jugador.
- **Límites de mensajes:** un jugador puede enviar unos 120 mensajes por segundo y como máximo 64 KB por mensaje; lo demás se descarta.
- **Contraseñas de sala:** no se guardan en Firebase, porque solo las conoce el servidor dedicado. Al entrar se envía un resumen (SHA-256), que solo lee el anfitrión. Tras 5 intentos fallidos, ese jugador queda ignorado.
- **Datos que llegan del anfitrión:** se ignoran los estados de carrera con números inválidos, y las pistas se validan antes de usarlas (tamaño, forma y longitud máxima).
- **Textos en pantalla:** los nombres de jugadores, salas y pistas se muestran como texto, nunca como HTML.

## 3. Lo que no se puede evitar (y conviene saber)

- **El anfitrión ve la IP de los jugadores**, porque la conexión es directa (igual que en HaxBall). El juego lo avisa en la pantalla de multijugador. En las salas de servidor dedicado, solo la ve el servidor. Si alguien quiere ocultarla del todo, el servidor puede usar un TURN (ver `servidor/README.md`).
- **Quien crea una sala desde su PC tiene el control de esa carrera** y podría hacer trampa en ella. Para torneos, usen un servidor dedicado.
- **Los baneos son por sesión anónima.** Quien borre los datos del navegador vuelve a entrar como alguien nuevo.
- **Las credenciales TURN** de un servidor dedicado viajan con los datos de la sala. Úsalas solo para ese TURN.
- **La clave de API de Firebase** que aparece en `index.html` es pública por diseño: lo que protege los datos son las reglas. Para frenar a quien use esa clave desde scripts, se puede activar [App Check](https://firebase.google.com/docs/app-check) más adelante.

## 4. Estadísticas de visitas

El juego usa [Vercel Web Analytics](https://vercel.com/docs/analytics/privacy-policy) para contar visitas. No usa cookies ni guarda la IP ni datos personales: solo cuenta páginas vistas, país, navegador, dispositivo y el sitio desde el que llegó cada visita. No se carga en el servidor dedicado.

## 5. Servidor dedicado

- No lo ejecutes como `root`: con `root`, Chrome tiene que funcionar sin su aislamiento (*sandbox*).
- El Chrome del servidor solo puede abrir el juego. Si la página intenta ir a otro sitio, el servidor se cierra.
- Los replays recibidos del juego se revisan (tamaño, formato y nombre de archivo) antes de guardarlos.
- El registro elimina los caracteres de control, para que los nombres de los jugadores no puedan alterar la terminal.
