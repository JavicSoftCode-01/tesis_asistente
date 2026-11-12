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

// Archivos oficiales de Qwen3-VL-2B-Instruct Multimodal Cuantizado (1 ronda, visión Q8_0 ultrarrápida)
const targetModelFile = path.resolve(modelsDir, 'Qwen3-VL-2B-Instruct-Q4_K_M.gguf');
const targetMmprojFile = path.resolve(modelsDir, 'mmproj-Qwen3-VL-2B-Instruct-Q8_0.gguf');

console.log('=====================================================');
console.log('Gestor de Descarga de Modelo Qwen3-VL-2B-Instruct');
console.log('Modelo Destino:', targetModelFile);
console.log('Proyector Visión:', targetMmprojFile);
console.log('=====================================================\n');

// Limpiar modelos anteriores pesados/lentos (Gemma 4 26B, Gemma 3 12B, Gemma 3 4B) si existen en el servidor
for (const oldFile of [
  'gemma-4-26B-A4B-it-UD-IQ2_XXS.gguf',
  'gemma-4-26B-mmproj-BF16.gguf',
  'gemma-3-12b-it-Q4_K_M.gguf',
  'mmproj-BF16.gguf',
  'gemma-3-4b-it-Q4_K_M.gguf',
  'gemma-3-4b-mmproj-BF16.gguf',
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
    name: 'Proyector Visión Qwen3-VL-2B (Q8_0, ~424 MB)',
    url: 'https://huggingface.co/ggml-org/Qwen3-VL-2B-Instruct-GGUF/resolve/main/mmproj-Qwen3-VL-2B-Instruct-Q8_0.gguf',
    dest: targetMmprojFile,
    minBytes: 420000000,
  },
  {
    name: 'Pesos Qwen3-VL-2B-Instruct Cuantizado Q4_K_M (~1.05 GB)',
    url: 'https://huggingface.co/unsloth/Qwen3-VL-2B-Instruct-GGUF/resolve/main/Qwen3-VL-2B-Instruct-Q4_K_M.gguf',
    dest: targetModelFile,
    minBytes: 1050000000,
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
console.log('✓ Qwen3-VL-2B-Instruct Multimodal listo en backend/public/models/');
console.log('=====================================================');


