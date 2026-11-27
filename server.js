// Tiny web server for running SkillBridge on a VPS (no Vercel needed, no npm packages).
//  - serves index.html and admin.html
//  - hands every POST /api request to api/index.js (the same file Vercel uses)
// Run:  node --env-file=.env server.js      (Node 20.6 or newer)
const http = require('http');
const fs = require('fs');
const path = require('path');
const handler = require('./api/index.js');

const PORT = process.env.PORT || 3000;
const PAGES = { '/': 'index.html', '/index.html': 'index.html', '/admin.html': 'admin.html', '/admin': 'admin.html' };
const SECURITY = { 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'strict-origin-when-cross-origin', 'X-Frame-Options': 'SAMEORIGIN' };

http.createServer(async (req, res) => {
  for (const [k, v] of Object.entries(SECURITY)) res.setHeader(k, v);
  const url = new URL(req.url, 'http://localhost');

  if (url.pathname === '/health') { res.writeHead(200, { 'Content-Type': 'text/plain' }); return res.end('ok'); }

  if (url.pathname === '/api') {
    // Make the request/response look like they do on Vercel (req.body, req.query, res.status().json()).
    const chunks = []; let size = 0;
    for await (const c of req) {
      size += c.length;
      if (size > 5e6) { res.writeHead(413, { 'Content-Type': 'application/json' }); return res.end('{"error":"Request too large"}'); }
      chunks.push(c);
    }
    const raw = Buffer.concat(chunks).toString();
    try { req.body = raw ? JSON.parse(raw) : {}; } catch { req.body = {}; }
    req.query = Object.fromEntries(url.searchParams);
    res.status = (code) => { res.statusCode = code; return res; };
    res.json = (obj) => { res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(obj)); };
    try { return await handler(req, res); }
    catch (e) { console.error(e); if (!res.headersSent) { res.statusCode = 500; res.setHeader('Content-Type', 'application/json'); } return res.end('{"error":"Server error"}'); }
  }

  // Only the two pages are served, so api/index.js and .env can never be downloaded.
  const file = PAGES[url.pathname];
  if (!file) { res.writeHead(404, { 'Content-Type': 'text/plain' }); return res.end('Not found'); }
  fs.readFile(path.join(__dirname, file), (err, data) => {
    if (err) { res.writeHead(500, { 'Content-Type': 'text/plain' }); return res.end('Server error'); }
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache' });
    res.end(data);
  });
}).listen(PORT, '127.0.0.1', () => console.log(`SkillBridge running on http://127.0.0.1:${PORT}`));
