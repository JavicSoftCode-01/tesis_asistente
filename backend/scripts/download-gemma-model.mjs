import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const backendDir = path.resolve(__dirname, '..');
const modelsDir = path.resolve(backendDir, 'public', 'models');

if (!fs.existsSync(modelsDir)) {
  fs.mkdirSync(modelsDir, { recursive: true });
}

// Token de autenticación de Hugging Face
const HF_TOKEN = process.env.HF_TOKEN || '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';

const targetModelFile = path.resolve(modelsDir, 'gemma-3-12b-it-Q4_K_M.gguf');
const targetMmprojFile = path.resolve(modelsDir, 'mmproj-BF16.gguf');

console.log('=====================================================');
console.log('Gestor de Descarga de Modelo Gemma 3 12B Multimodal');
console.log('Modelo Destino:', targetModelFile);
console.log('Proyector Visión:', targetMmprojFile);
console.log('=====================================================\n');

if (fs.existsSync(targetModelFile) && fs.statSync(targetModelFile).size > 1024 * 1024 * 1024) {
  const sizeGb = (fs.statSync(targetModelFile).size / (1024 * 1024 * 1024)).toFixed(2);
  console.log(`[OK] El modelo ya se encuentra en disco (${sizeGb} GB). Listo para servir.`);
  process.exit(0);
}

const DOWNLOAD_ITEMS = [
  {
    name: 'Proyector Multimodal Visión (mmproj-BF16)',
    url: 'https://huggingface.co/unsloth/gemma-3-12b-it-GGUF/resolve/main/mmproj-BF16.gguf',
    dest: targetMmprojFile,
  },
  {
    name: 'Pesos Gemma 3 12B Multimodal Cuantizado Q4_K_M (~6.8 GB)',
    url: 'https://huggingface.co/unsloth/gemma-3-12b-it-GGUF/resolve/main/gemma-3-12b-it-Q4_K_M.gguf',
    dest: targetModelFile,
  },
];

async function downloadFile(item) {
  if (fs.existsSync(item.dest) && fs.statSync(item.dest).size > 1024 * 1024 * 100) {
    console.log(`[OK] ${item.name} ya existe en disco. Omitiendo.`);
    return;
  }

  console.log(`\nIniciando descarga de: ${item.name}`);
  console.log(`URL: ${item.url}`);

  const headers = HF_TOKEN ? { Authorization: `Bearer ${HF_TOKEN}` } : {};
  const response = await fetch(item.url, { headers });

  if (!response.ok) {
    throw new Error(`HTTP ${response.status} en ${item.url}`);
  }

  const totalBytes = Number(response.headers.get('content-length') || 0);
  const totalMb = (totalBytes / (1024 * 1024)).toFixed(1);
  console.log(`Tamaño total: ${totalMb} MB`);

  const fileStream = fs.createWriteStream(item.dest);
  const reader = response.body.getReader();

  let receivedBytes = 0;
  let lastLoggedMb = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    fileStream.write(Buffer.from(value));
    receivedBytes += value.length;

    const currentMb = Math.floor(receivedBytes / (1024 * 1024));
    if (currentMb - lastLoggedMb >= 100) {
      lastLoggedMb = currentMb;
      const pct = totalBytes > 0 ? ((receivedBytes / totalBytes) * 100).toFixed(1) : '?';
      console.log(`Descargando ${item.name}: ${currentMb} MB / ${totalMb} MB (${pct}%)...`);
    }
  }

  fileStream.end();
  console.log(`✓ ${item.name} guardado exitosamente.`);
}

async function run() {
  for (const item of DOWNLOAD_ITEMS) {
    await downloadFile(item);
  }
  console.log('\n=====================================================');
  console.log('✓ Todos los archivos de Gemma 3 12B están listos en backend/public/models/');
  console.log('=====================================================');
}

run().catch((err) => {
  console.error('\n[ERROR] Falló la descarga:', err.message);
});

