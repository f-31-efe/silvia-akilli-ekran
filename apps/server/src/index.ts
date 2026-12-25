import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import { Server } from 'socket.io';
import { JsonStore } from './store.js';
import { RealtimeHub } from './socket.js';
import { createApiRouter, getLanAddresses } from './routes.js';
import { startDiscoveryResponder } from './discovery.js';
import { SupabaseSyncService } from './supabaseSync.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT ?? 4180);
const HOST = process.env.HOST ?? '0.0.0.0';
const APP_ROOT = path.resolve(__dirname, '..');
const REPO_ROOT = path.resolve(APP_ROOT, '../..');
const DATA_DIR = process.env.SILVIA_DATA_DIR ?? path.join(APP_ROOT, 'data');
const UPLOADS_DIR = process.env.SILVIA_UPLOADS_DIR ?? path.join(APP_ROOT, 'uploads');

const app = express();

app.use(helmet({
  contentSecurityPolicy: false,
  crossOriginEmbedderPolicy: false,
  crossOriginResourcePolicy: { policy: 'cross-origin' },
}));
app.use('/api', rateLimit({
  windowMs: 60 * 1000,
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: '?ok fazla istek g?nderildi. L?tfen k?sa s?re sonra tekrar deneyin.' },
}));

const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
  },
  maxHttpBufferSize: 10 * 1024 * 1024,
});

app.use(cors({ origin: true }));
app.use(express.json({ limit: '15mb' }));

// Yüklenen medya dosyalarını servis et
fs.mkdirSync(UPLOADS_DIR, { recursive: true });
app.use('/uploads', express.static(UPLOADS_DIR));

const store = new JsonStore(DATA_DIR);
const hub = new RealtimeHub(io, store);
const supabaseSync = new SupabaseSyncService(DATA_DIR, store, hub);
void supabaseSync.start();
const startedAtMs = Date.now();
const stopDiscovery = startDiscoveryResponder(PORT);

app.use('/api', createApiRouter(store, hub, UPLOADS_DIR, PORT, startedAtMs, DATA_DIR, supabaseSync));

// Üretim derlemeleri mevcutsa tek sunucudan da servis edilebilir
const resolveUiDist = (name: 'admin' | 'display') => {
  const packaged = path.resolve(__dirname, '..', '..', name, 'dist');
  const workspace = path.join(REPO_ROOT, 'apps', name, 'dist');
  return fs.existsSync(path.join(packaged, 'index.html')) ? packaged : workspace;
};
const displayDist = resolveUiDist('display');
const adminDist = resolveUiDist('admin');

if (fs.existsSync(displayDist)) {
  app.use('/display', express.static(displayDist));
  app.get('/display/*', (_req, res) => {
    res.sendFile(path.join(displayDist, 'index.html'));
  });
}

if (fs.existsSync(adminDist)) {
  app.use('/admin', express.static(adminDist));
  app.get('/admin/*', (_req, res) => {
    res.sendFile(path.join(adminDist, 'index.html'));
  });
}

app.get('/', (_req, res) => {
  if (fs.existsSync(adminDist)) {
    res.redirect('/admin');
    return;
  }
  res.json({
    service: 'Sılvıa Ekran Yerel Sunucusu',
    school: 'Dörtyol Fen Lisesi',
    developer: 'Sılvıa Studıo',
    api: '/api/server-info',
  });
});

server.listen(PORT, HOST, () => {
  const ips = getLanAddresses();
  console.log('────────────────────────────────────────────────────────');
  console.log('  Sılvıa Ekran · Yerel Ağ Sunucusu (Sılvıa Studıo)');
  console.log('  Dörtyol Fen Lisesi');
  console.log('────────────────────────────────────────────────────────');
  console.log(`  Yerel:  http://localhost:${PORT}`);
  if (ips.length > 0) {
    for (const ip of ips) {
      console.log(`  LAN:    http://${ip}:${PORT}`);
    }
  } else {
    console.log('  LAN:    Aktif Wi-Fi/Ethernet IP adresi algılanamadı');
  }
  console.log(`  Veri:   ${DATA_DIR}`);
  console.log(`  Medya:  ${UPLOADS_DIR}`);
  console.log('────────────────────────────────────────────────────────');
});

async function shutdown(signal: string) {
  console.log(`\n[Server] ${signal} alındı, veriler kaydediliyor...`);
  stopDiscovery();
  await supabaseSync.stop();
  hub.dispose();
  await store.flush();
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 2000).unref();
}

process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));
