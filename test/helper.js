'use strict';
const { spawn } = require('child_process');
const fs = require('fs'), os = require('os'), path = require('path');
exports.start = async (port) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'equalis-'));
  const p = spawn(process.execPath, ['server.js'], { cwd: path.join(__dirname, '..'), env: { ...process.env, DATA_DIR: dir, PORT: port, SEED: '0', ADMIN_LOGIN: 'boss', ADMIN_PASSWORD: 'test-admin-pass' }, stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise((ok, no) => { p.stdout.on('data', ok); p.on('exit', () => no(new Error('server'))); });
  const base = 'http://localhost:' + port;
  const client = () => {
    let cookie = '';
    const c = async (method, url, body, headers = {}) => {
      const raw = Buffer.isBuffer(body);
      const r = await fetch(base + url, { method, redirect: 'manual', headers: { cookie, ...(body ? { 'content-type': raw ? 'application/octet-stream' : 'application/json' } : {}), ...headers }, body: raw ? body : body && JSON.stringify(body) });
      const s = r.headers.get('set-cookie'); if (s) cookie = s.split(';')[0];
      const text = await r.text(); let data; try { data = JSON.parse(text); } catch (e) { data = text; }
      return { status: r.status, data, headers: r.headers };
    };
    c.reg = (name, role) => c('POST', '/api/auth/register', { name, email: name + '@test.uz', password: 'parol-123', role });
    c.upload = async (file, kind, chunk = 20000) => {
      const b = Buffer.isBuffer(file) ? file : fs.readFileSync(path.join(__dirname, 'fixtures', file));
      const { data } = await c('POST', '/api/uploads', { kind, name: Buffer.isBuffer(file) ? 'x.pdf' : file, size: b.length });
      for (let i = 0; i < b.length; i += chunk) await c('PUT', `/api/uploads/${data.id}?offset=${i}`, b.subarray(i, i + chunk));
      return data.id;
    };
    return c;
  };
  const admin = client(); await admin('POST', '/api/admin/login', { login: 'boss', password: 'test-admin-pass' });
  return { base, dir, client, admin, approveAll: async () => { for (const u of (await admin('GET', '/api/admin/users')).data) if (u.role === 'teacher') await admin('POST', `/api/admin/users/${u.id}/approve`, { approved: true }); }, stop: () => { p.kill(); fs.rmSync(dir, { recursive: true, force: true }); } };
};
