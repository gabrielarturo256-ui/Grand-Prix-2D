/*
  Script de ejemplo para un servidor de Gran Premio Perla.
  Cópialo junto a servidor.json, ponlo en "script": "comunidad.js" y cámbialo a tu gusto.
  Todo lo que hay aquí (comandos, rangos, muteos, estadísticas) lo decide el dueño: el juego solo da las herramientas.
  La lista completa de eventos y métodos está en docs/scripts.md.
*/
module.exports = sala => {
  const ORO = 0xffc23d, ROJO = 0xff6b5e, GRIS = 0x98a2ae, VERDE = 0x1fd88f;
  const muteados = new Map();          // auth -> hora en que se acaba el muteo
  const stats = sala.storage('stats'); // se guarda en datos/stats.json y sobrevive a los reinicios

  const ficha = p => stats[p.auth] || (stats[p.auth] = { nombre: p.name, carreras: 0, victorias: 0, vueltas: 0, mejor: null });
  const nivel = f => 1 + Math.floor(Math.sqrt(f.vueltas / 2 + f.victorias * 5));
  const rango = f => f.victorias >= 20 ? ['ÉLITE', 0x3dd6ff] : f.victorias >= 5 ? ['PRO', 0xffc23d] : f.carreras >= 1 ? ['PILOTO', 0xeceff3] : ['NUEVO', GRIS];
  const tiempo = s => s == null ? '—' : Math.floor(s / 60) + ':' + (s % 60).toFixed(3).padStart(6, '0');

  /* ---------- eventos ---------- */
  sala.onPlayerJoin = p => {
    const f = ficha(p); f.nombre = p.name;
    sala.sendAnnouncement('Bienvenido, ' + p.name + '. Nivel ' + nivel(f) + '. Escribe !ayuda para ver los comandos.', p.id, VERDE, 'bold', 2);
  };

  sala.onPlayerChat = (p, mensaje) => {
    const fin = muteados.get(p.auth);
    if (fin && fin > Date.now()) {
      sala.sendAnnouncement('Estás muteado ' + Math.ceil((fin - Date.now()) / 60000) + ' min más.', p.id, ROJO, 'small');
      return false; // el mensaje no se publica
    }
    // el mensaje sale con rango y nivel, como en las salas de HaxBall
    const f = ficha(p), [r, color] = rango(f);
    sala.sendAnnouncement('[' + r + '] ' + p.name + ' 「Nv ' + nivel(f) + '」: ' + mensaje, null, p.admin ? ORO : color);
    return false; // ya lo publicamos nosotros con formato
  };

  sala.onPlayerLap = (p, vuelta, t, valida) => {
    const f = ficha(p); f.vueltas++;
    if (valida && (f.mejor == null || t < f.mejor)) { f.mejor = t; sala.sendAnnouncement(p.name + ' marcó su mejor vuelta: ' + tiempo(t), null, 0xb65cff, 'small'); }
  };

  sala.onRaceEnd = carrera => {
    for (const r of carrera.results) {
      if (!r.player) continue; // bots
      const f = ficha(r.player); f.carreras++;
      if (r.position === 1 && r.finished) f.victorias++;
    }
    const g = carrera.results[0];
    if (g && g.finished) sala.sendAnnouncement('🏁 Ganó ' + g.name + ' en ' + carrera.track + ' (' + tiempo(g.time) + ')', null, ORO, 'bold');
    stats.save();
  };

  /* ---------- comandos para todos ---------- */
  sala.command('ayuda', { help: 'Lista los comandos', aliases: ['help'] }, p => {
    const lista = sala.getCommands().filter(c => (!c.admin || p.admin) && (!c.owner || p.owner));
    sala.sendAnnouncement('Comandos: ' + lista.map(c => '!' + c.name).join('  '), p.id, GRIS, 'small');
  });

  sala.command('stats', { help: 'Tus estadísticas o las de otro: !stats [jugador]' }, (p, args) => {
    const q = args.length ? sala.findPlayer(args.join(' ')) : p;
    if (!q) return sala.sendAnnouncement('No encuentro a ese jugador.', p.id, ROJO, 'small');
    const f = ficha(q);
    sala.sendAnnouncement(q.name + ': nivel ' + nivel(f) + ' · ' + f.carreras + ' carreras · ' + f.victorias + ' victorias · mejor vuelta ' + tiempo(f.mejor), p.id, 0x3dd6ff);
  });

  /* ---------- comandos de admins ---------- */
  sala.command('mute', { admin: true, help: '!mute <jugador> [tiempo, ej. 10m]' }, (p, args) => {
    const dur = args.length > 1 ? sala.parseTime(args[args.length - 1]) : null;
    const nombre = dur ? args.slice(0, -1).join(' ') : args.join(' ');
    const q = sala.findPlayer(nombre);
    if (!q) return sala.sendAnnouncement('Uso: !mute <jugador o #id> [30s | 10m | 2h]', p.id, ROJO, 'small');
    const ms = dur || 5 * 60000;
    muteados.set(q.auth, Date.now() + ms);
    sala.sendAnnouncement(q.name + ' fue muteado ' + Math.round(ms / 60000) + ' min por ' + p.name, null, ROJO);
  });

  sala.command('unmute', { admin: true, help: '!unmute <jugador>' }, (p, args) => {
    const q = sala.findPlayer(args.join(' '));
    if (!q || !muteados.delete(q.auth)) return sala.sendAnnouncement('Ese jugador no está muteado.', p.id, ROJO, 'small');
    sala.sendAnnouncement(q.name + ' ya puede hablar.', null, VERDE);
  });

  sala.command('kick', { admin: true, help: '!kick <jugador> [motivo]' }, (p, args) => {
    const q = sala.findPlayer(args[0]);
    if (!q || q.owner) return sala.sendAnnouncement('No encuentro a ese jugador.', p.id, ROJO, 'small');
    sala.kickPlayer(q.id, args.slice(1).join(' ') || 'por ' + p.name, false);
  });

  sala.command('ban', { admin: true, help: '!ban <jugador> [motivo]' }, (p, args) => {
    const q = sala.findPlayer(args[0]);
    if (!q || q.owner) return sala.sendAnnouncement('No encuentro a ese jugador.', p.id, ROJO, 'small');
    sala.kickPlayer(q.id, args.slice(1).join(' ') || 'por ' + p.name, true);
  });

  sala.command('pista', { admin: true, help: '!pista <nombre o número>' }, async (p, args, texto) => {
    if (!texto) return sala.sendAnnouncement('Pistas: ' + (await sala.getTracks()).map((n, i) => (i + 1) + '. ' + n).join('  '), p.id, GRIS, 'small');
    const n = await sala.setTrack(/^\d+$/.test(texto) ? +texto : texto).catch(() => null);
    sala.sendAnnouncement(n ? 'Próxima pista: ' + n : 'No hay una pista así.', n ? null : p.id, n ? ORO : ROJO);
  });

  sala.command('vueltas', { admin: true, help: '!vueltas <1-50>' }, (p, args) => sala.setLaps(+args[0]).then(() => sala.sendAnnouncement('Vueltas: ' + args[0], null, ORO), () => {}));
  sala.command('empezar', { admin: true, help: 'Empieza la carrera ya' }, () => sala.startRace());
  sala.command('terminar', { admin: true, help: 'Termina la carrera actual' }, p => sala.stopRace('la terminó ' + p.name));

  /* ---------- comandos del dueño ---------- */
  sala.command('admin', { owner: true, help: '!admin <jugador> — da o quita admin' }, (p, args) => {
    const q = sala.findPlayer(args.join(' '));
    if (!q) return sala.sendAnnouncement('No encuentro a ese jugador.', p.id, ROJO, 'small');
    sala.setPlayerAdmin(q.id, !q.admin);
    sala.sendAnnouncement(q.name + (q.admin ? ' ya no es admin.' : ' ahora es admin.'), null, ORO);
  });

  sala.setInterval(() => sala.sendAnnouncement('¿Nuevo? Escribe !ayuda. Las carreras empiezan solas.', null, GRIS, 'small'), 10 * 60000);
};
