#!/usr/bin/env node
/*
  Servidor dedicado de Gran Premio Perla.
  Abre el juego en un Chrome sin pantalla, que hace de anfitrión de una sala siempre abierta.
  Uso:  node servidor.js [archivo de configuración]      (por defecto: servidor.json)
  Mientras corre, escribe "ayuda" para ver las órdenes.
  El dueño puede cargar su propio script (comandos, admins, rangos…): ver docs/scripts.md
*/
'use strict';
const fs = require('fs');
const path = require('path');
const readline = require('readline');

const DIR = __dirname;
const cfgFile = path.resolve(process.argv[2] || path.join(DIR, 'servidor.json'));
// sin caracteres de control: los nombres de los jugadores no pueden alterar la terminal ni el registro
const clean = v => String(v).replace(/[\u0000-\u0008\u000b-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g, '');
const log = (...a) => console.log(new Date().toISOString().replace('T', ' ').slice(0, 19), ...a.map(clean));
const fail = m => { console.error('ERROR: ' + m); process.exit(2); };

/* ---------- configuración ---------- */
if (!fs.existsSync(cfgFile)) fail('No existe ' + cfgFile + '. Copia servidor.ejemplo.json como servidor.json y edítalo.');
let C;
try { C = JSON.parse(fs.readFileSync(cfgFile, 'utf8')); } catch (e) { fail('servidor.json no es JSON válido: ' + e.message); }
const base = path.dirname(cfgFile);
const num = (k, def, lo, hi) => {
  const v = C[k] === undefined ? def : C[k];
  if (!Number.isInteger(v) || v < lo || v > hi) fail('"' + k + '" debe ser un número entero de ' + lo + ' a ' + hi + '.');
  return v;
};
const str = (k, def, max) => {
  const v = C[k] === undefined ? def : C[k];
  if (typeof v !== 'string' || v.length > max) fail('"' + k + '" debe ser texto de hasta ' + max + ' caracteres.');
  return v;
};
const conf = {
  url: str('juego', 'https://grand-prix2d.vercel.app/', 300),
  name: str('nombre', 'Servidor Gran Premio Perla', 24).trim() || 'Servidor',
  code: str('codigo', '', 5),
  password: str('contrasena', '', 64),
  max: num('maxJugadores', 8, 2, 8),
  minPlayers: num('minJugadores', 2, 1, 8),
  laps: num('vueltas', 5, 1, 50),
  bots: num('bots', 0, 0, 7),
  lobbySeconds: num('esperaLobby', 20, 3, 600),
  finishSeconds: num('esperaFinal', 60, 5, 600),
  maxMinutes: num('duracionMaxima', 30, 2, 180),
  rotation: str('orden', 'orden', 10) === 'azar' ? 'azar' : 'orden',
  ice: C.turn || null,
  owners: [],
  admins: [],
  tracks: []
};
// dueños y admins fijos: su ID de jugador (lo ven en Multijugador → «Tu ID»)
for (const k of ['duenos', 'admins']) {
  const v = C[k] === undefined ? [] : C[k];
  if (!Array.isArray(v) || v.some(x => typeof x !== 'string' || !/^[A-Za-z0-9_-]{6,64}$/.test(x))) fail('"' + k + '" debe ser una lista de IDs de jugador, como ["aB3dE..."].');
  conf[k === 'duenos' ? 'owners' : 'admins'] = v;
}
const scriptFile = C.script === undefined || C.script === '' ? '' : path.resolve(path.dirname(cfgFile), str('script', '', 300));
if (scriptFile && !fs.existsSync(scriptFile)) fail('No existe el script ' + scriptFile + ' (clave "script").');
const replayDir = path.resolve(base, str('carpetaReplays', 'replays', 300));
const maxReplays = num('maxReplays', 500, 0, 100000);
const profile = path.resolve(base, str('perfil', 'perfil', 300));
const chromePath = str('chrome', '', 300) || process.env.CHROME_PATH || '';
if (!/^https?:\/\//.test(conf.url)) fail('"juego" debe ser la dirección web del juego (https://...).');
if (conf.ice !== null && (!Array.isArray(conf.ice) || conf.ice.some(x => !x || !x.urls))) fail('"turn" debe ser una lista como [{ "urls": "turn:mi-vps.com:3478", "username": "...", "credential": "..." }].');

// pistas: nombres de las del juego ("Pacífico", "Costa", "Desierto", "Nieve"), archivos .json o carpetas con archivos .json
for (const t of Array.isArray(C.pistas) && C.pistas.length ? C.pistas : ['Pacífico', 'Costa', 'Desierto', 'Nieve']) {
  if (typeof t === 'number') { conf.tracks.push(t); continue; }
  if (typeof t !== 'string') fail('Cada elemento de "pistas" debe ser texto.');
  const p = path.resolve(base, t);
  const load = f => { try { conf.tracks.push(JSON.parse(fs.readFileSync(f, 'utf8'))); } catch (e) { log('Pista ignorada (' + f + '): ' + e.message); } };
  if (fs.existsSync(p) && fs.statSync(p).isDirectory()) fs.readdirSync(p).filter(f => f.endsWith('.json')).sort().forEach(f => load(path.join(p, f)));
  else if (/\.json$/i.test(t)) { if (fs.existsSync(p)) load(p); else log('Pista ignorada: no existe ' + p); }
  else conf.tracks.push(t);
}
if (!conf.tracks.length) fail('No quedó ninguna pista válida en "pistas".');

/* ---------- replays ---------- */
fs.mkdirSync(replayDir, { recursive: true });
function saveReplay(b64, metaJson) {
  if (typeof b64 !== 'string' || b64.length > 40e6 || !/^[A-Za-z0-9+/=]*$/.test(b64)) throw new Error('replay con datos no válidos');
  if (typeof metaJson !== 'string' || metaJson.length > 1e6) throw new Error('ficha con datos no válidos');
  const meta = JSON.parse(metaJson);
  if (!meta || typeof meta.fecha !== 'string' || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d/.test(meta.fecha) || typeof meta.pista !== 'string') throw new Error('ficha con datos no válidos');
  meta.pista = meta.pista.slice(0, 32);
  const stamp = meta.fecha.replace(/[:T]/g, '-').slice(0, 19), name = (stamp + '_' + meta.pista).replace(/[^\w\-áéíóúñÁÉÍÓÚÑ]+/g, '_');
  fs.writeFileSync(path.join(replayDir, name + '.gpr'), Buffer.from(b64, 'base64'));
  fs.writeFileSync(path.join(replayDir, name + '.json'), JSON.stringify(meta, null, 2));
  log('Replay guardado: ' + path.join(replayDir, name + '.gpr'));
  if (maxReplays) { // borra los más viejos
    const all = fs.readdirSync(replayDir).filter(f => f.endsWith('.gpr')).sort();
    for (const f of all.slice(0, Math.max(0, all.length - maxReplays))) { fs.rmSync(path.join(replayDir, f), { force: true }); fs.rmSync(path.join(replayDir, f.replace(/\.gpr$/, '.json')), { force: true }); }
  }
}

/* ---------- navegador ---------- */
(async () => {
  let puppeteer;
  try { puppeteer = require(chromePath ? 'puppeteer-core' : 'puppeteer'); }
  catch (e) { try { puppeteer = require('puppeteer'); } catch (e2) { fail('Falta instalar las dependencias: ejecuta "npm install" en ' + DIR); } }
  const args = ['--autoplay-policy=no-user-gesture-required', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--mute-audio'];
  if (process.getuid && process.getuid() === 0) args.push('--no-sandbox'); // Chrome no arranca como root sin esto
  const browser = await puppeteer.launch({ headless: true, userDataDir: profile, args, executablePath: chromePath || undefined });
  const page = await browser.newPage();
  const sala = require('./sala')({ page, log, file: scriptFile, dir: base, config: C });
  let closing = false;
  const quit = async code => {
    if (closing) return; closing = true;
    log('Cerrando la sala…');
    sala.unload();
    try { await Promise.race([page.evaluate(() => window.GPSRV && window.GPSRV.close()), new Promise(r => setTimeout(r, 2000))]); await new Promise(r => setTimeout(r, 1500)); } catch (e) { }
    await browser.close().catch(() => { }); process.exit(code);
  };
  // el Chrome del servidor solo abre el juego: cualquier otra página se bloquea
  const origin = new URL(conf.url).origin;
  page.on('framenavigated', f => { if (f === page.mainFrame() && !f.url().startsWith(origin) && f.url() !== 'about:blank') { log('El juego intentó ir a otra página (' + f.url() + '); se cierra.'); quit(1); } });
  page.on('console', m => { const t = m.text(); if (t.startsWith('[servidor]')) log(t.slice(11)); else if (m.type() === 'error' && !/AudioContext|favicon/.test(t)) log('(juego) ' + t); });
  page.on('pageerror', e => log('(juego) error: ' + e.message));
  page.on('close', () => { if (!closing) { log('La página del juego se cerró.'); process.exit(1); } });
  browser.on('disconnected', () => { if (!closing) { log('Chrome se cerró.'); process.exit(1); } });
  await page.exposeFunction('gpEvent', (name, json) => sala.event(name, json));
  await page.exposeFunction('gpSaveReplay', (b64, meta) => { try { saveReplay(b64, meta); } catch (e) { log('No se pudo guardar el replay: ' + e.message); } });
  await page.evaluateOnNewDocument(c => { window.GP_SERVER = c; }, conf);
  log('Abriendo ' + conf.url);
  await page.goto(conf.url, { waitUntil: 'load', timeout: 60000 });

  // espera a que la sala esté abierta
  for (let i = 0; ; i++) {
    const st = await page.evaluate(() => window.GPSRV ? { ready: window.GPSRV.ready, error: window.GPSRV.error || '' } : null).catch(() => null);
    if (st && st.ready) break;
    if (st && st.error) { log('No se pudo abrir la sala: ' + st.error); return quit(1); }
    if (i > 60) { log(st ? 'La sala tarda demasiado en abrir.' : 'Esa página no tiene modo servidor. ¿Es la versión correcta del juego?'); return quit(1); }
    await new Promise(r => setTimeout(r, 1000));
  }
  if (scriptFile && !(await page.evaluate(() => !!(window.GPSRV && window.GPSRV.api)))) { log('Esta versión del juego no acepta scripts; se ignora ' + scriptFile); }
  else if (scriptFile) sala.load();

  // vigilancia: si el juego deja de responder, se sale con error para que systemd lo reinicie
  let misses = 0;
  setInterval(async () => {
    const ok = await Promise.race([page.evaluate(() => !!(window.GPSRV && window.GPSRV.ready)), new Promise(r => setTimeout(() => r(false), 10000))]).catch(() => false);
    misses = ok ? 0 : misses + 1; if (misses >= 3) { log('El juego no responde.'); quit(1); }
  }, 30000);

  // si se publica una versión nueva del juego, reinicia entre carreras (systemd lo vuelve a abrir)
  const digest = async () => { try { const r = await fetch(conf.url, { cache: 'no-store' }); return r.ok ? require('crypto').createHash('sha1').update(await r.text()).digest('hex') : null; } catch (e) { return null; } };
  const v0 = await digest(); let newer = false;
  setInterval(async () => {
    if (!newer) { const v = await digest(); if (v && v0 && v !== v0) { newer = true; log('Hay una versión nueva del juego; se reiniciará al terminar la carrera actual.'); } }
    if (newer && !(await page.evaluate(() => window.GPSRV.busy()).catch(() => true))) { log('Reiniciando con la versión nueva.'); quit(3); }
  }, 5 * 60 * 1000);

  const run = async line => {
    const l = line.trim(); if (!l) return;
    if (l === 'salir') return quit(0);
    if (l === 'recargar') { if (!scriptFile) return log('No hay script (clave "script" en servidor.json).'); return sala.load(); }
    const out = await page.evaluate(x => window.GPSRV.cmd(x), l).catch(e => 'Error: ' + e.message);
    if (out) log(out);
  };
  if (process.stdin.isTTY || process.env.GP_CONSOLA) readline.createInterface({ input: process.stdin }).on('line', run);
  // órdenes también por archivo: escribe una línea en ordenes.txt y se ejecuta (útil con systemd)
  const cmdFile = path.join(base, 'ordenes.txt');
  setInterval(async () => {
    if (!fs.existsSync(cmdFile)) return;
    const lines = fs.readFileSync(cmdFile, 'utf8').split(/\r?\n/); fs.rmSync(cmdFile, { force: true });
    for (const l of lines) await run(l);
  }, 2000);
  process.on('SIGINT', () => quit(0)); process.on('SIGTERM', () => quit(0));
})().catch(e => { console.error('ERROR: ' + e.message); process.exit(1); });
