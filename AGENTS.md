# Instrucciones para agentes de IA

- **Instalar un servidor dedicado en un VPS:** sigue [`servidor/AGENTS.md`](servidor/AGENTS.md) paso a paso.
- **Hacer herramientas que lean pistas o replays** (por ejemplo, un bot de Discord que publique las carreras): los formatos están en [`servidor/docs/formatos.md`](servidor/docs/formatos.md).
- **El juego** es `index.html`, un solo archivo sin dependencias de compilación. Lo publica Vercel desde la rama `main`. Si cambias cómo se comunican el anfitrión y los jugadores, sube `NETV` en el bloque de red, al final del archivo, para que las versiones distintas no se mezclen.
