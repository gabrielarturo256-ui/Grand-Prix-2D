'use strict';
/*
  El objeto "sala" que recibe el script del dueño del servidor.
  Funciona como la API de salas de HaxBall: eventos (sala.onPlayerChat = …) y métodos (sala.kickPlayer(…)).
  La documentación completa está en docs/scripts.md.
*/
const fs = require('fs');
const path = require('path');

module.exports = function crearSala({ page, log, file, dir, config }) {
  let players = new Map();   // id -> jugador, al día con la sala
  let room = null;           // el objeto del script cargado
  const timers = new Set(), commands = new Map(), stores = new Map();
  const say = m => log('[script] ' + m);
  const copy = p => p ? Object.assign({}, p) : null;

  // pedido al juego; si falla, la promesa se rechaza y el error queda en el registro
  function call(method, ...args) {
    const p = page.evaluate((m, a) => window.GPSRV.api(m, a), method, args).then(r => { if (!r || !r.ok) throw new Error(r ? r.e : 'sin respuesta'); return r.v; });
    p.catch(e => say(method + ': ' + e.message));
    return p;
  }
  // ejecuta un evento del script sin que un error tumbe el servidor
  function run(name, ...args) {
    const f = room && room[name];
    if (typeof f !== 'function') return undefined;
    try {
      const r = f.apply(room, args);
      if (r && typeof r.then === 'function') return r.catch(e => { say('error en ' + name + ': ' + (e && e.stack || e)); });
      return r;
    } catch (e) { say('error en ' + name + ': ' + (e && e.stack || e)); return undefined; }
  }
  const idOf = p => typeof p === 'object' && p ? p.id : p;

  function parseTime(t) { // "30s", "10m", "2h", "1d" o un número de segundos -> milisegundos
    const m = /^(\d+(?:[.,]\d+)?)\s*(s|seg|m|min|h|d)?$/i.exec(String(t == null ? '' : t).trim());
    if (!m) return null;
    const n = parseFloat(m[1].replace(',', '.')), u = (m[2] || 's').toLowerCase()[0];
    return Math.round(n * { s: 1e3, m: 6e4, h: 36e5, d: 864e5 }[u]);
  }

  function storage(name) {
    name = String(name || 'datos').replace(/[^\w-]/g, '_').slice(0, 60) || 'datos';
    if (stores.has(name)) return stores.get(name).data;
    const f = path.join(dir, 'datos', name + '.json');
    let data = {};
    try { if (fs.existsSync(f)) data = JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { say('no se pudo leer ' + f + ': ' + e.message); }
    if (!data || typeof data !== 'object') data = {};
    const st = { f, data, last: JSON.stringify(data) };
    Object.defineProperty(data, 'save', { enumerable: false, value: () => saveStore(st) });
    stores.set(name, st);
    return data;
  }
  function saveStore(st) {
    const j = JSON.stringify(st.data, null, 1); if (j === st.last) return;
    try { fs.mkdirSync(path.dirname(st.f), { recursive: true }); fs.writeFileSync(st.f + '.tmp', j); fs.renameSync(st.f + '.tmp', st.f); st.last = j; }
    catch (e) { say('no se pudo guardar ' + st.f + ': ' + e.message); }
  }
  setInterval(() => stores.forEach(saveStore), 30000).unref();

  function makeRoom() {
    const cfg = Object.assign({}, config); delete cfg.contrasena; delete cfg.turn;
    return {
      config: cfg,
      log: (...a) => say(a.map(x => typeof x === 'string' ? x : JSON.stringify(x)).join(' ')),
      parseTime,
      storage,

      // jugadores
      getPlayerList: () => [...players.values()].map(copy),
      getPlayer: id => copy(players.get(idOf(id))),
      findPlayer(text) {
        const q = String(text == null ? '' : text).trim().replace(/^@/, '').toLowerCase(); if (!q) return null;
        if (/^#\d+$/.test(q)) return copy(players.get(+q.slice(1)));
        const all = [...players.values()], exact = all.find(p => p.name.toLowerCase() === q);
        if (exact) return copy(exact);
        const pre = all.filter(p => p.name.toLowerCase().startsWith(q));
        return pre.length === 1 ? copy(pre[0]) : null;
      },
      kickPlayer: (id, reason, ban) => call('kick', idOf(id), reason || '', !!ban),
      setPlayerAdmin: (id, admin) => call('admin', idOf(id), !!admin),
      getBans: () => call('bans'),
      clearBan: auth => call('unban', String(auth)),
      clearBans: () => call('unbanAll'),

      // chat
      sendAnnouncement: (msg, targetId, color, style, sound) => call('announce', String(msg), targetId == null ? null : idOf(targetId), { color: color == null ? null : color, style: style || 'normal', sound: sound | 0 }),
      sendChat: msg => call('chat', String(msg)),
      command(name, opts, fn) {
        if (typeof opts === 'function') { fn = opts; opts = {}; }
        if (typeof fn !== 'function') throw new Error('command("' + name + '") necesita una función');
        const o = Object.assign({ admin: false, owner: false, show: false, help: '', aliases: [] }, opts);
        const c = { name: String(name).toLowerCase().replace(/^!/, ''), admin: !!o.admin, owner: !!o.owner, show: !!o.show, help: String(o.help || ''), fn };
        for (const n of [c.name].concat(o.aliases || []).map(x => String(x).toLowerCase().replace(/^!/, ''))) commands.set(n, c);
      },
      getCommands: () => [...new Set(commands.values())].map(c => ({ name: c.name, admin: c.admin, owner: c.owner, help: c.help })),

      // carrera y sala
      startRace: () => call('start'),
      stopRace: reason => call('stop', reason || ''),
      getRace: () => call('race'),
      setTrack: t => call('track', t),
      getTracks: () => call('tracks'),
      setLaps: n => call('laps', n),
      setBots: n => call('bots', n),
      setMinPlayers: n => call('minPlayers', n),
      setPassword: p => call('password', p || ''),
      setName: n => call('name', String(n)),

      // temporizadores que se limpian solos al recargar el script
      setTimeout(f, ms, ...a) { const t = setTimeout(() => { timers.delete(t); try { f(...a); } catch (e) { say('error en setTimeout: ' + (e.stack || e)); } }, ms); timers.add(t); return t; },
      setInterval(f, ms, ...a) { const t = setInterval(() => { try { f(...a); } catch (e) { say('error en setInterval: ' + (e.stack || e)); } }, ms); timers.add(t); return t; },
      clearTimeout(t) { clearTimeout(t); timers.delete(t); },
      clearInterval(t) { clearInterval(t); timers.delete(t); }
    };
  }

  async function onChat(p, msg) {
    if (!room) return true;
    if (msg[0] === '!' && msg.length > 1) {
      const raw = msg.slice(1), sp = raw.search(/\s/), word = (sp < 0 ? raw : raw.slice(0, sp)).toLowerCase(), rest = sp < 0 ? '' : raw.slice(sp + 1).trim();
      const c = commands.get(word);
      if (c) {
        if ((c.owner && !p.owner) || (c.admin && !p.admin && !p.owner)) {
          room.sendAnnouncement('No tienes permiso para usar !' + c.name + '.', p.id, 0xff6b5e, 'small');
          return false;
        }
        try { const r = c.fn.call(room, copy(p), rest ? rest.split(/\s+/) : [], rest); if (r && typeof r.then === 'function') r.catch(e => say('error en !' + c.name + ': ' + (e && e.stack || e))); }
        catch (e) { say('error en !' + c.name + ': ' + (e && e.stack || e)); }
        return c.show; // el mensaje del comando no se publica, salvo con { show: true }
      }
    }
    return (await run('onPlayerChat', copy(p), msg)) !== false;
  }

  return {
    // eventos que manda el juego
    async event(name, json) {
      let d; try { d = JSON.parse(json); } catch (e) { return undefined; }
      switch (name) {
        case 'players': players = new Map(d.map(p => [p.id, p])); return undefined;
        case 'playerJoin': if (d) { players.set(d.id, d); return run('onPlayerJoin', copy(d)); } return undefined;
        case 'playerLeave': if (d) { players.delete(d.id); return run('onPlayerLeave', copy(d)); } return undefined;
        case 'chat': return d.player ? onChat(d.player, String(d.message)) : true;
        case 'playerKicked': return run('onPlayerKicked', d.player, d.reason, d.ban, d.by);
        case 'playerAdminChange': if (d.player) players.set(d.player.id, d.player); return run('onPlayerAdminChange', d.player, d.by);
        case 'raceStart': return run('onRaceStart', d);
        case 'raceEnd': return run('onRaceEnd', d);
        case 'playerLap': return run('onPlayerLap', d.player, d.lap, d.time, d.valid);
        case 'playerFinish': return run('onPlayerFinish', d.player, d.position, d.time, d.bestLap);
      }
      return undefined;
    },
    load() {
      this.unload();
      try {
        // olvida las versiones anteriores del script y de los archivos que use de su carpeta
        const sdir = path.dirname(file) + path.sep;
        for (const k of Object.keys(require.cache)) if (k.startsWith(sdir) && !k.includes(path.sep + 'node_modules' + path.sep) && k !== __filename && k !== require.resolve('./servidor.js')) delete require.cache[k];
        const mod = require(file), fn = typeof mod === 'function' ? mod : mod && typeof mod.default === 'function' ? mod.default : null;
        if (!fn) throw new Error('el script debe exportar una función: module.exports = sala => { … }');
        room = makeRoom();
        const r = fn(room);
        if (r && typeof r.then === 'function') r.catch(e => say('error al iniciar: ' + (e && e.stack || e)));
        log('Script cargado: ' + path.basename(file) + ' (' + new Set(commands.values()).size + ' comando(s))');
        run('onRoomReady');
      } catch (e) { room = null; commands.clear(); say('no se pudo cargar ' + file + ': ' + (e && e.stack || e)); }
    },
    unload() {
      if (room) run('onUnload');
      for (const t of timers) { clearTimeout(t); clearInterval(t); }
      timers.clear(); commands.clear(); stores.forEach(saveStore); room = null;
    }
  };
};
