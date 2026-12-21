# Instrucciones para agentes de IA: instalar un servidor de Gran Premio Perla en un VPS

Estas instrucciones son para un asistente de IA que tiene acceso por SSH a un VPS de la persona y debe dejar funcionando una sala dedicada de Gran Premio Perla. Para el contexto general, lee [README.md](README.md).

## Reglas

- Trabaja solo en el VPS que la persona indicó. No cambies la configuración de SSH, los usuarios existentes ni otros servicios.
- No abras puertos en el firewall salvo que el paso 6 lo pida y la persona esté de acuerdo.
- No ejecutes el servidor como `root`. Crea el usuario `perla` (paso 2).
- No pongas la contraseña de la sala ni credenciales en el historial de comandos si puedes evitarlo: escríbelas en `servidor.json` con un editor o con un archivo temporal que borres.
- Después de cada paso, haz la comprobación indicada. Si falla, detente, muestra el error a la persona y no sigas adivinando.

## 0. Pregunta antes de empezar

Pide a la persona estos datos (usa los valores por defecto si no le importan):

1. Nombre de la sala (hasta 24 caracteres).
2. Código fijo de 5 caracteres (letras y números, sin `0`, `1`, `i`, `l`, `o`), o «al azar».
3. Contraseña, o ninguna.
4. Vueltas (por defecto 5), bots (por defecto 0) y mínimo de pilotos para empezar (por defecto 2).
5. Pistas: cuáles de las del juego (`Pacífico`, `Costa`, `Desierto`, `Nieve`) y si tiene archivos `.pista.json` propios para subir.
6. Su ID de jugador (lo ve en el juego, en **Multijugador**, abajo) para ponerlo en `duenos`, y los IDs de sus admins, si ya los tiene.
7. Si quiere comandos de chat (`!mute`, `!kick`…): si trae su propio script, súbelo; si no, ofrece copiar `ejemplos/comunidad.js` como punto de partida. Para escribir o cambiar comandos, lee [docs/scripts.md](docs/scripts.md).

## 1. Revisar el VPS

```bash
uname -a; cat /etc/os-release | head -3; free -m; df -h / | tail -1; node -v 2>/dev/null || echo "sin node"
```

**Comprueba:** Linux (estas instrucciones son para Debian o Ubuntu), al menos 1 GB de RAM (`free -m`, columna total) y 2 GB libres en disco. Si es otra distribución, adapta los comandos de paquetes y avisa a la persona.

## 2. Instalar Node.js y crear el usuario

Si `node -v` no existe o es menor que 18:

```bash
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt-get install -y nodejs git
```

Crea un usuario sin privilegios para el servidor:

```bash
sudo useradd --system --create-home --home-dir /opt/perla --shell /usr/sbin/nologin perla
```

**Comprueba:** `node -v` muestra v18 o más, y `id perla` existe.

## 3. Descargar el servidor e instalar Chrome

```bash
sudo -u perla -H git clone https://github.com/gabrielarturo256-ui/Grand-Prix-2D /opt/perla/juego
cd /opt/perla/juego/servidor
sudo -u perla -H npm install --omit=dev
sudo npx --yes puppeteer browsers install chrome --install-deps
```

El último comando instala las bibliotecas del sistema que necesita Chrome (necesita `sudo`). `npm install` ya descargó Chrome en `/opt/perla/.cache/puppeteer`.

**Comprueba:** `ls /opt/perla/.cache/puppeteer` muestra una carpeta `chrome` (o `chrome-headless-shell`).

## 4. Configurar

```bash
cd /opt/perla/juego/servidor
sudo -u perla cp servidor.ejemplo.json servidor.json
sudo -u perla nano servidor.json
```

Rellena `nombre`, `codigo`, `contrasena`, `vueltas`, `bots`, `minJugadores`, `pistas`, `duenos` y `admins` con lo que dijo la persona. Si quiere comandos de chat, pon su script en `script` (o copia `ejemplos/comunidad.js` como `mi-sala.js` y pon `"script": "mi-sala.js"`). Todas las claves están explicadas en el [README](README.md#configuración-servidorjson). Si hay pistas propias, cópialas a `/opt/perla/juego/servidor/pistas/` (deja `"pistas/"` en la lista) y luego `sudo chown -R perla:perla /opt/perla/juego/servidor/pistas`.

Prueba a mano durante un minuto:

```bash
cd /opt/perla/juego/servidor && sudo -u perla timeout 60 node servidor.js
```

**Comprueba:** aparece la línea `Sala abierta: "<nombre>" · código XXXXX` y, si hay script, `Script cargado: <archivo>`. Si sale `[script] no se pudo cargar`, muestra el error a la persona. Si aparece `Pista ignorada`, esa pista tiene un problema: díselo a la persona. Si Chrome no arranca, vuelve a ejecutar el último comando del paso 3 y revisa el mensaje de error.

## 5. Dejarlo como servicio

```bash
sudo cp /opt/perla/juego/servidor/deploy/gran-premio-perla.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now gran-premio-perla
sleep 15; journalctl -u gran-premio-perla -n 20 --no-pager
```

**Comprueba:** `systemctl is-active gran-premio-perla` dice `active` y el registro muestra `Sala abierta`. Dile a la persona el código de la sala y que la busque en el juego, en **Multijugador** (aparece con la etiqueta «servidor»).

## 6. Si nadie puede entrar

Pide a la persona que intente entrar desde el juego. Si sale «No se pudo conectar con el PC del anfitrión»:

1. Revisa si hay firewall: `sudo ufw status` (o el firewall del panel del proveedor).
2. Si bloquea UDP entrante, **pide permiso** y ábrelo: `sudo ufw allow 1024:65535/udp`.
3. Si solo falla para algunas personas (por ejemplo, con datos móviles), hace falta un servidor TURN. Ofrece instalar coturn y configurarlo en `turn` (ver README), pero no lo hagas sin permiso: abre los puertos 3478 TCP/UDP y un rango UDP.

## 7. Uso diario

- Ver el registro: `journalctl -u gran-premio-perla -f`
- Enviar una orden: `echo "estado" | sudo -u perla tee -a /opt/perla/juego/servidor/ordenes.txt >/dev/null; sleep 3; journalctl -u gran-premio-perla -n 3 --no-pager`
- Reiniciar: `sudo systemctl restart gran-premio-perla`
- Replays: en `/opt/perla/juego/servidor/replays/` (un `.gpr` y un `.json` por carrera). Su formato está en [docs/formatos.md](docs/formatos.md) por si la persona quiere un bot que los publique.
- Actualizar: `cd /opt/perla/juego/servidor && sudo -u perla -H git -C /opt/perla/juego pull && sudo -u perla -H npm install --omit=dev && sudo systemctl restart gran-premio-perla`. Si el `servidor.json` de la persona no tiene `duenos` ni `script`, pregúntale si quiere agregarlos (ver «Si vienes de una versión sin dueños ni scripts» en el [README](README.md#actualizar)).
- Cambiar los comandos: edita el script de la persona y envía la orden `recargar`. Revisa el registro: un error sale como `[script] …` con la línea. La API está en [docs/scripts.md](docs/scripts.md).
- Dar admin a alguien mientras el servidor esté encendido: orden `admin <nombre>`. Para que sea siempre, agrega su ID en `admins` y reinicia.

Cuando se publica una versión nueva del juego, el servidor se reinicia solo entre carreras (systemd lo vuelve a abrir). No hace falta hacer nada.
