# Servidor dedicado de Gran Premio Perla

Monta una sala de [Gran Premio Perla](https://grand-prix2d.vercel.app/) que está **siempre abierta**, en un VPS o en cualquier PC con Linux, Windows o macOS.

- La sala aparece en la lista de salas del juego, con la etiqueta «servidor».
- La carrera **empieza sola** cuando hay suficientes pilotos, y al terminar vuelve a empezar con la siguiente pista.
- Ningún jugador es anfitrión: nadie tiene ventaja de ping y la sala no se cierra cuando alguien se va.
- **Guarda cada carrera** como replay (`.gpr`) junto a una ficha con los resultados (`.json`), lista para que un bot de Discord u otra herramienta la publique.
- Acepta **pistas propias** (archivos `.pista.json` hechos con el editor del juego).
- Tiene **dueños y admins**, y un **script** propio donde el dueño crea sus comandos de chat (`!mute 10m`, `!kick`, `!stats`…), rangos y estadísticas, como en HaxBall. Ver [docs/scripts.md](docs/scripts.md).

> ¿Vas a pedirle a una IA que lo instale por SSH? Pásale el enlace de este repositorio: las instrucciones para ella están en [AGENTS.md](AGENTS.md).

## Cómo funciona

`servidor.js` abre el juego en un Chrome sin pantalla (con [Puppeteer](https://pptr.dev/)). Esa página hace de anfitrión: simula la carrera y los jugadores se conectan directamente a ella por WebRTC. Firebase solo sirve para listar la sala y presentar a los jugadores. El servidor usa la versión del juego publicada en la web, así que siempre coincide con la de los jugadores. Cuando se publica una versión nueva, se reinicia solo entre carreras.

## Requisitos

- Node.js 18 o más nuevo.
- 1 GB de RAM como mínimo (Chrome usa unos 300-500 MB). 1 núcleo de CPU basta para una sala de 8.
- Conexión con salida a internet. **No hace falta abrir puertos** en la mayoría de los casos (ver [Problemas de conexión](#problemas-de-conexión)).

## Puesta en marcha rápida

```bash
git clone https://github.com/gabrielarturo256-ui/Grand-Prix-2D
cd Grand-Prix-2D/servidor
npm install                      # descarga Puppeteer y su Chrome
cp servidor.ejemplo.json servidor.json
nano servidor.json               # nombre, contraseña, pistas…
npm start
```

Verás algo así:

```
2026-12-21 20:42:54 Sala abierta: "Servidor de la comunidad" · código QPTNE · 4 pista(s)
```

En un VPS con Debian o Ubuntu, Chrome necesita algunas bibliotecas del sistema. Si al arrancar dice que faltan, instálalas con:

```bash
sudo npx puppeteer browsers install chrome --install-deps
```

Para dejarlo funcionando siempre (y que vuelva solo si se cae o se reinicia el VPS), usa el servicio de `deploy/gran-premio-perla.service`. Los pasos están en [AGENTS.md](AGENTS.md#5-dejarlo-como-servicio).

## Configuración (`servidor.json`)

| Clave | Por defecto | Qué hace |
|---|---|---|
| `juego` | `https://grand-prix2d.vercel.app/` | Dirección del juego. Debe ser la misma que usan los jugadores. |
| `nombre` | `Servidor Gran Premio Perla` | Nombre de la sala (hasta 24 caracteres). |
| `codigo` | al azar | Código fijo de 5 caracteres para que no cambie al reiniciar. Letras y números, sin `0`, `1`, `i`, `l` ni `o`. Ejemplo: `gp2mx`. |
| `contrasena` | sin contraseña | Si la pones, el juego la pide al entrar. No se publica: solo la conoce el servidor. |
| `maxJugadores` | `8` | De 2 a 8. |
| `minJugadores` | `2` | Pilotos necesarios para que empiece la cuenta atrás. |
| `vueltas` | `5` | De 1 a 50. |
| `bots` | `0` | Bots que se suman a cada carrera, de 0 a 7 (sin pasar de 8 coches). |
| `pistas` | las cuatro del juego | Lista con nombres de pistas del juego (`"Pacífico"`, `"Costa"`, `"Desierto"`, `"Nieve"`), archivos `.json` o carpetas con archivos `.json`. |
| `orden` | `"orden"` | `"orden"` recorre las pistas en orden; `"azar"` elige al azar. |
| `esperaLobby` | `20` | Segundos de cuenta atrás antes de cada carrera. |
| `esperaFinal` | `60` | Segundos que tienen los demás para terminar después de que llega el primero. |
| `duracionMaxima` | `30` | Minutos máximos de una carrera. |
| `carpetaReplays` | `replays` | Dónde se guardan los replays. |
| `maxReplays` | `500` | Cuántos replays guardar como máximo (se borran los más viejos). `0` = sin límite. |
| `turn` | ninguno | Servidores TURN para jugadores cuya red bloquea la conexión directa (ver abajo). |
| `chrome` | el de Puppeteer | Ruta a otro Chrome, si no quieres usar el que descarga Puppeteer. |
| `perfil` | `perfil` | Carpeta donde Chrome guarda su sesión (identidad del servidor en Firebase). |
| `duenos` | ninguno | IDs de jugador de los dueños (ver [docs/scripts.md](docs/scripts.md#roles)). Cada jugador ve su ID en **Multijugador**. |
| `admins` | ninguno | IDs de jugador que son admin siempre. |
| `script` | ninguno | Archivo `.js` con los comandos y reglas de la sala. Ver [docs/scripts.md](docs/scripts.md). |

Las rutas relativas se cuentan desde la carpeta de `servidor.json`.

## Órdenes

Con el servidor en marcha en una terminal, escribe una orden y pulsa Enter. Si corre como servicio, escríbela en el archivo `ordenes.txt` (junto a `servidor.json`): se ejecuta en unos segundos y el resultado sale en el registro.

```bash
echo "estado" >> ordenes.txt && sleep 3 && journalctl -u gran-premio-perla -n 5 --no-pager
```

| Orden | Qué hace |
|---|---|
| `ayuda` | Lista las órdenes. |
| `estado` | Sala, código, carrera en curso, pilotos. |
| `jugadores` | Quién está en la sala, con su número (`#3`) y su ID de jugador. |
| `empezar` | Empieza ya, sin esperar la cuenta atrás. |
| `terminar` | Termina la carrera actual (y guarda el replay). |
| `pistas` | Lista las pistas cargadas. |
| `pista <nombre o número>` | Elige la pista de la próxima carrera. |
| `vueltas <n>` / `bots <n>` | Cambia vueltas o bots desde la próxima carrera. |
| `expulsar <nombre>` / `banear <nombre>` | Saca a un jugador (banear impide que vuelva mientras el servidor siga encendido). |
| `baneados` / `desbanear <nombre>` | Ver y quitar baneos. |
| `decir <texto>` | Escribe en el chat de la sala, con el nombre del servidor. |
| `admin <nombre>` / `quitaradmin <nombre>` | Da o quita el admin mientras el servidor siga encendido. |
| `recargar` | Vuelve a cargar el script sin cerrar la sala. |
| `salir` | Cierra la sala y apaga el servidor. |

El chat de la sala también aparece en el registro (líneas que empiezan con `[chat]`).

## Replays

Cada carrera deja dos archivos en `replays/`:

- `2026-12-21-20-43-10_Prueba_MX.gpr`: el replay. Se abre en el juego con **Replays → Cargar archivo**.
- `2026-12-21-20-43-10_Prueba_MX.json`: la ficha con sala, pista, vueltas, fecha y resultados.

Publicarlos en Discord u otro sitio le toca a cada comunidad: basta un programa que vigile esa carpeta y envíe los archivos nuevos. El formato de ambos está en [docs/formatos.md](docs/formatos.md).

## Pistas propias

Crea la pista en el juego (**Pistas → Crear pista**), pulsa **Exportar** y copia el `.pista.json` a la carpeta `pistas/` del servidor. Al reiniciar el servidor, entra en la rotación. El formato está en [docs/formatos.md](docs/formatos.md).

## Problemas de conexión

- **Los jugadores no pueden entrar («No se pudo conectar con el PC del anfitrión»).** Lo normal es que funcione sin abrir puertos: la conexión WebRTC sale desde el servidor y el firewall deja pasar las respuestas. Si tu proveedor bloquea UDP entrante, permite UDP (por ejemplo `sudo ufw allow 1024:65535/udp`) o revisa el firewall del panel del proveedor.
- **A algunos jugadores no les conecta y a otros sí.** Su red (datos móviles, algunas empresas) bloquea la conexión directa. Monta un servidor TURN (por ejemplo [coturn](https://github.com/coturn/coturn)) y ponlo en `turn`:
  ```json
  "turn": [{ "urls": "turn:mi-vps.com:3478", "username": "perla", "credential": "una-clave-larga" }]
  ```
  Las credenciales viajan con los datos de la sala, así que cualquiera que entre puede verlas. Úsalas solo para este TURN.
- **«Tu versión del juego no es la misma que la del anfitrión».** Se publicó una versión nueva del juego. El servidor se reinicia solo entre carreras; si tienes prisa, reinícialo (`sudo systemctl restart gran-premio-perla`).
- **«Esa página no tiene modo servidor».** `juego` apunta a una versión del juego sin servidor dedicado, o a otra página.

## Actualizar

```bash
cd Grand-Prix-2D/servidor && git pull && npm install && sudo systemctl restart gran-premio-perla
```

El juego que usa el servidor se actualiza solo: cuando se publica una versión nueva, el servidor se reinicia entre carreras. `git pull` hace falta para lo que corre en tu VPS (`servidor.js`, `sala.js`, los ejemplos y la documentación).

### Si vienes de una versión sin dueños ni scripts

1. Actualiza con el comando de arriba.
2. Entra al juego, ve a **Multijugador** y copia tu ID de jugador (abajo, «Tu ID de jugador»).
3. En `servidor.json`, agrega tu ID como dueño y, si quieres comandos, un script. Para empezar puedes copiar el ejemplo: `cp ejemplos/comunidad.js mi-sala.js`.
   ```json
   "duenos": ["tu-ID"],
   "admins": [],
   "script": "mi-sala.js"
   ```
4. Reinicia el servidor. En el registro debe salir `Script cargado: mi-sala.js`.
5. Desde ahí, cada vez que cambies el script, escribe `recargar` en la consola o en `ordenes.txt`: no hace falta reiniciar.

Los jugadores que tengan abierta la página desde antes de la actualización deben recargarla para poder entrar.
