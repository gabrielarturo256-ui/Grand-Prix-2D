# Instrucciones para agentes de IA

- **Instalar un servidor dedicado en un VPS:** sigue [`servidor/AGENTS.md`](servidor/AGENTS.md) paso a paso.
- **Escribir comandos o reglas para una sala dedicada** (`!mute`, rangos, estadísticas): la API está en [`servidor/docs/scripts.md`](servidor/docs/scripts.md) y hay un ejemplo en [`servidor/ejemplos/comunidad.js`](servidor/ejemplos/comunidad.js).
- **Hacer herramientas que lean pistas o replays** (por ejemplo, un bot de Discord que publique las carreras): los formatos están en [`servidor/docs/formatos.md`](servidor/docs/formatos.md).
- **El juego** es `index.html`, un solo archivo sin dependencias de compilación. Lo publica Vercel desde la rama `main`. Si cambias cómo se comunican el anfitrión y los jugadores, sube `NETV` en el bloque de red, al final del archivo, para que las versiones distintas no se mezclen, y anota el cambio en la tabla «Versiones nuevas» del [README](README.md#versiones-nuevas).
- **Lo que falta probar** está en el [README](README.md#pendiente-de-probar). Si pruebas algo de esa lista, actualízala.
