// Blockcity VI - kleiner Mehrspieler-Server (Scratch-Cloud-Protokoll)
const http = require('http');
const { WebSocketServer } = require('ws');

const PORT = process.env.PORT || 3000;
const projects = new Map(); // project_id -> { vars:{}, conns:Set }

const server = http.createServer((req, res) => {
  res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8', 'Access-Control-Allow-Origin': '*' });
  res.end('Blockcity VI Server laeuft. Spieler online: ' + [...projects.values()].reduce((n, p) => n + p.conns.size, 0));
});

const wss = new WebSocketServer({ server });

function send(ws, msgs) {
  if (!msgs.length) return;
  if (ws.readyState === 1) ws.send(msgs.map(m => JSON.stringify(m) + '\n').join(''));
}

wss.on('connection', ws => {
  let proj = null;
  ws.on('message', data => {
    let m;
    try { m = JSON.parse(data); } catch (e) { return; }
    if (!m || typeof m !== 'object') return;
    if (m.method === 'handshake') {
      if (proj) return;
      const id = String(m.project_id || 'x').replace(/\W/g, '').slice(0, 40) || 'x';
      if (!projects.has(id)) projects.set(id, { vars: {}, conns: new Set() });
      proj = projects.get(id);
      proj.conns.add(ws);
      send(ws, Object.entries(proj.vars).map(([name, value]) => ({ method: 'set', name, value })));
      return;
    }
    if (!proj) return;
    const name = String(m.name || '').slice(0, 200);
    if (m.method === 'set' || m.method === 'create') {
      const value = String(m.value == null ? '' : m.value).slice(0, 5000);
      proj.vars[name] = value;
      for (const c of proj.conns) if (c !== ws) send(c, [{ method: 'set', name, value }]);
    } else if (m.method === 'delete') {
      delete proj.vars[name];
    }
  });
  ws.on('error', () => {});
  ws.on('close', () => { if (proj) proj.conns.delete(ws); });
});

server.listen(PORT, '0.0.0.0', () => console.log('Server laeuft auf Port ' + PORT));
