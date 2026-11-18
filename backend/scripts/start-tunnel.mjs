import { spawn } from 'child_process';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const backendDir = path.resolve(__dirname, '..');
const rootDir = path.resolve(backendDir, '..');
const activeUrlFile = path.resolve(backendDir, 'public', 'updates', 'active-tunnel-url.txt');

let cloudflaredBin = path.resolve(backendDir, 'cloudflared.exe');
if (!fs.existsSync(cloudflaredBin)) {
  cloudflaredBin = path.resolve(rootDir, 'cloudflared.exe');
}

console.log('=====================================================');
console.log('Iniciando Túnel Global HTTPS (Cloudflare / Fallback)');
console.log('Mapeando puerto local 3000 -> Internet Global (HTTPS)');
console.log('=====================================================\n');

let activeChild = null;
let shuttingDown = false;
let cfAttempt = 0;
const MAX_CF_RETRIES = 2;

function saveActiveUrl(publicUrl, providerLabel) {
  console.log('\n=====================================================');
  console.log(`¡TÚNEL GLOBAL HTTPS ACTIVO CON ÉXITO! (${providerLabel})`);
  console.log(`URL Pública: ${publicUrl}`);
  console.log('=====================================================\n');
  try {
    fs.writeFileSync(activeUrlFile, publicUrl);
  } catch (_) {}
}

function launchLocalhostRunTunnel() {
  if (shuttingDown) return;
  console.log('\n[Fallback Global HTTPS] Iniciando túnel SSH TLS vía localhost.run...');

  let registered = false;
  const ssh = spawn(
    'ssh',
    [
      '-o',
      'StrictHostKeyChecking=no',
      '-o',
      'ServerAliveInterval=30',
      '-o',
      'ExitOnForwardFailure=yes',
      '-R',
      '80:localhost:3000',
      'nokey@localhost.run',
    ],
    { stdio: ['ignore', 'pipe', 'pipe'] }
  );
  activeChild = ssh;

  const handleChunk = (chunk) => {
    const text = chunk.toString();
    const match = text.match(/https:\/\/[a-zA-Z0-9-]+\.lhr\.life/);
    if (match && !registered) {
      registered = true;
      saveActiveUrl(match[0], 'localhost.run HTTPS Global');
    }
  };

  ssh.stdout.on('data', (data) => {
    handleChunk(data);
  });

  ssh.stderr.on('data', (data) => {
    const msg = data.toString();
    handleChunk(data);
    if (/error|refused|denied|closed/i.test(msg)) {
      process.stderr.write(msg);
    }
  });

  ssh.on('close', (code) => {
    if (shuttingDown) return;
    console.log(`\nTúnel localhost.run cerrado (código ${code}). Reintentando en 3s...`);
    setTimeout(launchLocalhostRunTunnel, 3000);
  });
}

function launchCloudflareTunnel() {
  if (shuttingDown) return;
  if (!fs.existsSync(cloudflaredBin)) {
    console.log('[Aviso] cloudflared.exe no encontrado. Usando localhost.run directamente.');
    launchLocalhostRunTunnel();
    return;
  }

  cfAttempt += 1;
  let tunnelRegistered = false;

  const tunnel = spawn(
    cloudflaredBin,
    ['tunnel', '--protocol', 'http2', '--edge-ip-version', '4', '--url', 'http://localhost:3000'],
    {
      stdio: ['ignore', 'pipe', 'pipe'],
    }
  );
  activeChild = tunnel;

  tunnel.stderr.on('data', (data) => {
    const line = data.toString();
    process.stderr.write(line);

    if (/failed to request|timeout|error|429/i.test(line)) return;

    const match = line.match(/https:\/\/[a-zA-Z0-9-]+\.trycloudflare\.com/);
    if (match && match[0] !== 'https://api.trycloudflare.com' && !tunnelRegistered) {
      tunnelRegistered = true;
      cfAttempt = 0;
      saveActiveUrl(match[0], 'Cloudflare HTTPS Global');
    }
  });

  tunnel.stdout.on('data', (data) => {
    process.stdout.write(data.toString());
  });

  tunnel.on('close', (code) => {
    if (shuttingDown) return;
    if (!tunnelRegistered && cfAttempt < MAX_CF_RETRIES) {
      console.log(`\n[Reintento ${cfAttempt}/${MAX_CF_RETRIES}] Cloudflare no respondió. Reintentando en 2s...`);
      setTimeout(launchCloudflareTunnel, 2000);
      return;
    }
    if (!tunnelRegistered) {
      console.log('\n[Cambio Automático] Cloudflare saturado/bloqueado (429/timeout). Activando respaldo HTTPS global...');
      launchLocalhostRunTunnel();
      return;
    }
    console.log(`\nTúnel Cloudflare cerrado con código ${code}. Reintentando en 3s...`);
    setTimeout(launchCloudflareTunnel, 3000);
  });
}

launchCloudflareTunnel();

process.on('SIGINT', () => {
  shuttingDown = true;
  if (activeChild) activeChild.kill();
  process.exit(0);
});
