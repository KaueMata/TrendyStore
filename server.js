const http = require('http');
const fs   = require('fs');
const path = require('path');
const url  = require('url');

const PORT      = 3000;
const DATA_DIR  = path.join(__dirname, 'data');
const PUBLIC_DIR = path.join(__dirname, 'public');

// ─── Helpers ──────────────────────────────────────────────────────────────────

function readJSON(filename) {
  const file = path.join(DATA_DIR, filename);
  return JSON.parse(fs.readFileSync(file, 'utf-8'));
}

function sendJSON(res, statusCode, data) {
  const body = JSON.stringify(data);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  });
  res.end(body);
}

function sendFile(res, filePath) {
  const extMap = {
    '.html': 'text/html',
    '.css':  'text/css',
    '.js':   'application/javascript',
    '.json': 'application/json',
    '.svg':  'image/svg+xml',
    '.png':  'image/png',
    '.ico':  'image/x-icon',
  };
  const ext         = path.extname(filePath).toLowerCase();
  const contentType = extMap[ext] || 'application/octet-stream';

  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      res.end('Not Found');
      return;
    }
    res.writeHead(200, { 'Content-Type': contentType });
    res.end(data);
  });
}

function parseBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', chunk => (body += chunk));
    req.on('end', () => {
      try { resolve(body ? JSON.parse(body) : {}); }
      catch (e) { reject(e); }
    });
    req.on('error', reject);
  });
}

// ─── Router ───────────────────────────────────────────────────────────────────

const server = http.createServer(async (req, res) => {
  const parsed   = url.parse(req.url, true);
  const pathname = parsed.pathname;
  const method   = req.method.toUpperCase();

  // CORS preflight
  if (method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin':  '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    });
    res.end();
    return;
  }

  // ── API: GET /api/products ─────────────────────────────
  if (method === 'GET' && pathname === '/api/products') {
    const products = readJSON('products.json');
    const category = parsed.query.category;
    const result   = category && category !== 'todos'
      ? products.filter(p => p.category === category)
      : products;
    sendJSON(res, 200, result);
    return;
  }

  // ── API: POST /api/coupon ──────────────────────────────
  if (method === 'POST' && pathname === '/api/coupon') {
    try {
      const body    = await parseBody(req);
      const code    = (body.code || '').trim().toUpperCase();
      const coupons = readJSON('coupons.json');
      const found   = coupons.find(c => c.code === code);
      if (found) {
        sendJSON(res, 200, { valid: true, discount: found.discount, description: found.description });
      } else {
        sendJSON(res, 200, { valid: false, message: 'Cupom inválido.' });
      }
    } catch {
      sendJSON(res, 400, { valid: false, message: 'Requisição inválida.' });
    }
    return;
  }

  // ── Static files ──────────────────────────────────────
  // Serve index.html for root
  if (pathname === '/') {
    sendFile(res, path.join(PUBLIC_DIR, 'index.html'));
    return;
  }

  // Serve anything under /public
  const safePath = path.normalize(pathname).replace(/^(\.\.[/\\])+/, '');
  const filePath = path.join(PUBLIC_DIR, safePath);

  // Security: must stay inside PUBLIC_DIR
  if (!filePath.startsWith(PUBLIC_DIR)) {
    res.writeHead(403); res.end('Forbidden');
    return;
  }

  sendFile(res, filePath);
});

server.listen(PORT, () => {
  console.log(`\n  🛍️  TrendyStore rodando em http://localhost:${PORT}\n`);
});