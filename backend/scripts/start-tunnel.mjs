import { spawn } from 'child_process';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const backendDir = path.resolve(__dirname, '..');
const rootDir = path.resolve(backendDir, '..');

let cloudflaredBin = path.resolve(backendDir, 'cloudflared.exe');
if (!fs.existsSync(cloudflaredBin)) {
  cloudflaredBin = path.resolve(rootDir, 'cloudflared.exe');
}

if (!fs.existsSync(cloudflaredBin)) {
  console.error('[ERROR] cloudflared.exe no encontrado en la raíz ni en backend.');
  process.exit(1);
}

console.log('=====================================================');
console.log('Iniciando Túnel Global HTTPS (Cloudflare Tunnel)');
console.log('Mapeando puerto local 3000 -> Internet Global (HTTPS)');
console.log('=====================================================\n');

const tunnel = spawn(cloudflaredBin, ['tunnel', '--url', 'http://localhost:3000'], {
  stdio: ['ignore', 'pipe', 'pipe'],
});

const activeUrlFile = path.resolve(backendDir, 'public', 'updates', 'active-tunnel-url.txt');

tunnel.stderr.on('data', (data) => {
  const line = data.toString();
  process.stderr.write(line);

  // Detectar URL pública generada por Cloudflare (ej: https://xyz.trycloudflare.com)
  const match = line.match(/https:\/\/[a-zA-Z0-9-]+\.trycloudflare\.com/);
  if (match) {
    const publicUrl = match[0];
    console.log('\n=====================================================');
    console.log('¡TÚNEL GLOBAL HTTPS ACTIVO CON ÉXITO!');
    console.log(`URL Pública: ${publicUrl}`);
    console.log('=====================================================\n');
    try {
      fs.writeFileSync(activeUrlFile, publicUrl);
    } catch (_) {}
  }
});

tunnel.stdout.on('data', (data) => {
  process.stdout.write(data.toString());
});

tunnel.on('close', (code) => {
  console.log(`\nTúnel cerrado con código ${code}`);
});

process.on('SIGINT', () => {
  tunnel.kill();
  process.exit(0);
});

