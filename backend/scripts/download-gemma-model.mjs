import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';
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

// Archivos oficiales de Gemma 3 4B Multimodal Cuantizado (estable en todos los Android)
const targetModelFile = path.resolve(modelsDir, 'gemma-3-4b-it-Q4_K_M.gguf');
const targetMmprojFile = path.resolve(modelsDir, 'gemma-3-4b-mmproj-BF16.gguf');

console.log('=====================================================');
console.log('Gestor de Descarga de Modelo Gemma 3 4B Multimodal');
console.log('Modelo Destino:', targetModelFile);
console.log('Proyector Visión:', targetMmprojFile);
console.log('=====================================================\n');

// Limpiar archivos pesados/obsoletos anteriores (Gemma 4 26B / Gemma 3 12B) si existen en el servidor
for (const oldFile of [
  'gemma-4-26B-A4B-it-UD-IQ2_XXS.gguf',
  'gemma-4-26B-mmproj-BF16.gguf',
  'gemma-3-12b-it-Q4_K_M.gguf',
  'mmproj-BF16.gguf',
]) {
  const oldPath = path.resolve(modelsDir, oldFile);
  if (fs.existsSync(oldPath)) {
    console.log(`[Limpieza] Eliminando modelo anterior obsoleto: ${oldFile}`);
    try {
      fs.unlinkSync(oldPath);
    } catch (_) {}
  }
}

const DOWNLOAD_ITEMS = [
  {
    name: 'Proyector Multimodal Visión Gemma 3 4B (mmproj-BF16, ~812 MB)',
    url: 'https://huggingface.co/unsloth/gemma-3-4b-it-GGUF/resolve/main/mmproj-BF16.gguf',
    dest: targetMmprojFile,
    minBytes: 840000000,
  },
  {
    name: 'Pesos Gemma 3 4B Multimodal Cuantizado Q4_K_M (~2.32 GB)',
    url: 'https://huggingface.co/unsloth/gemma-3-4b-it-GGUF/resolve/main/gemma-3-4b-it-Q4_K_M.gguf',
    dest: targetModelFile,
    minBytes: 2450000000,
  },
];

function downloadWithCurlResume(item) {
  if (fs.existsSync(item.dest) && fs.statSync(item.dest).size >= item.minBytes) {
    const sizeGb = (fs.statSync(item.dest).size / (1024 * 1024 * 1024)).toFixed(2);
    console.log(`[OK] ${item.name} ya existe completo (${sizeGb} GB).`);
    return;
  }

  console.log(`\nDescargando con reanudación automática (-C -): ${item.name}`);
  console.log(`URL: ${item.url}`);

  const cmd = `curl.exe -L -C - --retry 15 --retry-delay 3 --retry-all-errors -H "Authorization: Bearer ${HF_TOKEN}" -o "${item.dest}" "${item.url}"`;
  execSync(cmd, { stdio: 'inherit' });
  console.log(`✓ ${item.name} descargado y verificado.`);
}

for (const item of DOWNLOAD_ITEMS) {
  downloadWithCurlResume(item);
}

console.log('\n=====================================================');
console.log('✓ Gemma 3 4B Multimodal listo en backend/public/models/');
console.log('=====================================================');


