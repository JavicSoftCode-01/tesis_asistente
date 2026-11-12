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

const activeUrlFile = path.resolve(backendDir, 'public', 'updates', 'active-tunnel-url.txt');
let activeChild = null;
let shuttingDown = false;
let attempt = 0;
const MAX_RETRIES = 5;

function launchTunnel() {
  if (shuttingDown) return;
  attempt += 1;
  let tunnelRegistered = false;

  const tunnel = spawn(cloudflaredBin, ['tunnel', '--url', 'http://localhost:3000'], {
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  activeChild = tunnel;

  tunnel.stderr.on('data', (data) => {
    const line = data.toString();
    process.stderr.write(line);

    if (/failed to request|timeout|error/i.test(line)) return;

    // Detectar URL pública real generada por Cloudflare (excluir api.trycloudflare.com)
    const match = line.match(/https:\/\/[a-zA-Z0-9-]+\.trycloudflare\.com/);
    if (match && match[0] !== 'https://api.trycloudflare.com' && !tunnelRegistered) {
      tunnelRegistered = true;
      attempt = 0;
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
    if (shuttingDown) return;
    if (code !== 0 && attempt < MAX_RETRIES) {
      console.log(`\n[Reintento ${attempt}/${MAX_RETRIES}] Cloudflare demoró en responder. Reintentando en 3s...`);
      setTimeout(launchTunnel, 3000);
      return;
    }
    console.log(`\nTúnel cerrado con código ${code}`);
  });
}

launchTunnel();

process.on('SIGINT', () => {
  shuttingDown = true;
  if (activeChild) activeChild.kill();
  process.exit(0);
});

