import dgram from 'node:dgram';
import os from 'node:os';
import { getLanAddresses } from './routes.js';

export const DISCOVERY_PORT = 41819;
export const DISCOVERY_MAGIC = 'SILVIA_DISCOVER_V1';

export interface DiscoveryResponse {
  service: 'silvia-akilli-ekran';
  version: string;
  hostname: string;
  port: number;
  urls: string[];
  primaryUrl: string;
}

export function startDiscoveryResponder(httpPort: number): () => void {
  const socket = dgram.createSocket({ type: 'udp4', reuseAddr: true });

  socket.on('error', (err) => {
    console.warn('[Discovery] UDP dinleyici hatası (devam ediliyor):', err.message);
    try {
      socket.close();
    } catch {
      // ignore
    }
  });

  socket.on('message', (msg, rinfo) => {
    const text = msg.toString('utf-8').trim();
    if (text !== DISCOVERY_MAGIC) return;

    const ips = getLanAddresses();
    const urls = ips.map((ip) => `http://${ip}:${httpPort}`);
    const payload: DiscoveryResponse = {
      service: 'silvia-akilli-ekran',
      version: '1.0.0',
      hostname: os.hostname(),
      port: httpPort,
      urls,
      primaryUrl: urls[0] ?? `http://localhost:${httpPort}`,
    };

    const buf = Buffer.from(JSON.stringify(payload), 'utf-8');
    socket.send(buf, rinfo.port, rinfo.address, () => {});
  });

  socket.bind(DISCOVERY_PORT, '0.0.0.0', () => {
    try {
      socket.setBroadcast(true);
    } catch {
      // ignore
    }
    console.log(`  UDP Keşif: 0.0.0.0:${DISCOVERY_PORT} (otomatik sunucu bulma aktif)`);
  });

  return () => {
    try {
      socket.close();
    } catch {
      // ignore
    }
  };
}
