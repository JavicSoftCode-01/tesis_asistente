import fs from 'fs';
import path from 'path';
import os from 'os';
import { execSync } from 'child_process';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..', '..');
const frontendDir = path.resolve(__dirname, '..');
const androidDir = path.resolve(frontendDir, 'android');
const pkgPath = path.resolve(frontendDir, 'package.json');
const backendUpdatesDir = path.resolve(rootDir, 'backend', 'public', 'updates');

// 0. Detectar IP LAN local y URL activa del túnel ANTES de compilar Vite
function detectLanIp() {
  const nets = os.networkInterfaces();
  for (const name of Object.keys(nets)) {
    for (const net of nets[name] || []) {
      if (net.family === 'IPv4' && !net.internal && !net.address.startsWith('172.')) {
        return net.address;
      }
    }
  }
  return '192.168.1.5';
}

const lanIp = detectLanIp();
const lanUrl = `http://${lanIp}:3000`;
let activeBaseUrl = lanUrl;

const activeTunnelFile = path.resolve(backendUpdatesDir, 'active-tunnel-url.txt');
if (fs.existsSync(activeTunnelFile)) {
  try {
    const tunnelUrl = fs.readFileSync(activeTunnelFile, 'utf8').trim();
    if (tunnelUrl.startsWith('https://')) {
      activeBaseUrl = tunnelUrl;
    }
  } catch (_) {}
}

// Actualizar src/config/api.ts antes de npm run build para que el bundle lleve las URLs reales
const apiTsPath = path.resolve(frontendDir, 'src', 'config', 'api.ts');
if (fs.existsSync(apiTsPath)) {
  let apiTs = fs.readFileSync(apiTsPath, 'utf8');
  apiTs = apiTs.replace(
    /const FALLBACK_GLOBAL_URL = '[^']*';/,
    `const FALLBACK_GLOBAL_URL = '${activeBaseUrl}';`
  );
  apiTs = apiTs.replace(
    /export const FALLBACK_LAN_URL = '[^']*';/,
    `export const FALLBACK_LAN_URL = '${lanUrl}';`
  );
  fs.writeFileSync(apiTsPath, apiTs);
  console.log(`[Config] API_BASE_URL inyectada en bundle: ${activeBaseUrl} (Respaldo LAN: ${lanUrl})`);
}

// 1. Leer version actual de package.json
const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
let version = pkg.version || '1.0.0';

// Si es 0.0.0, arrancar en 1.0.0
if (version === '0.0.0') {
  version = '1.0.0';
} else {
  // Incrementar parche semántico: 1.0.0 -> 1.0.1
  const parts = version.split('.').map(Number);
  parts[2] = (parts[2] || 0) + 1;
  version = parts.join('.');
}

// Guardar versión incrementada en package.json y src/version.ts
pkg.version = version;
fs.writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + '\n');

const versionTsPath = path.resolve(frontendDir, 'src', 'version.ts');
fs.writeFileSync(versionTsPath, `export const APP_VERSION = '${version}';\n`);

// Sincronizar versionCode y versionName nativos en Android build.gradle
const buildGradlePath = path.resolve(androidDir, 'app', 'build.gradle');
if (fs.existsSync(buildGradlePath)) {
  const [maj = 1, min = 0, pat = 0] = version.split('.').map(Number);
  const numericVersionCode = maj * 10000 + min * 100 + pat;
  let gradleContent = fs.readFileSync(buildGradlePath, 'utf8');
  gradleContent = gradleContent.replace(/versionCode\s+\d+/, `versionCode ${numericVersionCode}`);
  gradleContent = gradleContent.replace(/versionName\s+"[^"]*"/, `versionName "${version}"`);
  fs.writeFileSync(buildGradlePath, gradleContent);
}

console.log(`\n========================================`);
console.log(`Compilando APK Versionada: v${version}`);
console.log(`========================================\n`);

// Compilar frontend con Vite y sincronizar Capacitor antes de Gradle
console.log('[1/3] Compilando frontend web (Vite) y sincronizando Capacitor...');
execSync('npm run build', { cwd: frontendDir, stdio: 'inherit' });
execSync('npx cap sync android', { cwd: frontendDir, stdio: 'inherit' });

// 2. Configurar variables de entorno con JDK 21 portable
const javaHome = path.resolve(rootDir, 'android-tools', 'jdk-21.0.6+7');
const androidHome = path.resolve(rootDir, 'android-tools');
const env = {
  ...process.env,
  JAVA_HOME: javaHome,
  ANDROID_HOME: androidHome,
  PATH: `${path.resolve(javaHome, 'bin')};${process.env.PATH}`,
};

// 3. Ejecutar gradle assembleDebug
console.log('\n[2/3] Ejecutando Gradle assembleDebug...');
const gradlewCmd = process.platform === 'win32' ? '.\\gradlew.bat' : './gradlew';
execSync(`${gradlewCmd} assembleDebug --no-daemon`, {
  cwd: androidDir,
  env,
  stdio: 'inherit',
});

// 4. Copiar APK con nombre versionado exacto
const sourceApk = path.resolve(
  androidDir,
  'app',
  'build',
  'outputs',
  'apk',
  'debug',
  'app-debug.apk'
);

const destApkName = `AsistenteVisual_v${version}.apk`;
const destApkPath = path.resolve(rootDir, destApkName);
const latestApkPath = path.resolve(rootDir, 'AsistenteVisual.apk');

if (fs.existsSync(sourceApk)) {
  fs.copyFileSync(sourceApk, destApkPath);
  fs.copyFileSync(sourceApk, latestApkPath);
  
  const stats = fs.statSync(destApkPath);
  const sizeMb = (stats.size / (1024 * 1024)).toFixed(2);
  
  console.log(`\n========================================`);
  console.log(`✓ APK Generada con éxito:`);
  console.log(`  -> ${destApkName} (${sizeMb} MB)`);
  console.log(`  -> AsistenteVisual.apk (acceso rápido)`);
  console.log(`Ubicación: ${destApkPath}`);
  console.log(`========================================\n`);

  // Copiar también a la carpeta pública del backend para auto-actualización
  if (fs.existsSync(backendUpdatesDir)) {
    const backendApkPath = path.resolve(backendUpdatesDir, 'AsistenteVisual.apk');
    const versionJsonPath = path.resolve(backendUpdatesDir, 'version.json');
    fs.copyFileSync(sourceApk, backendApkPath);

    const versionPayload = {
      version,
      apkUrl: `${activeBaseUrl}/public/updates/AsistenteVisual.apk`,
      changelog: `Actualización requerida v${version}`,
      updatedAt: new Date().toISOString(),
      mandatory: true,
      localModel: {
        modelId: 'smolvlm2-500m-q8',
        version: '6.0.0',
        fileName: 'SmolVLM2-500M-Video-Instruct-Q8_0.gguf',
        mmprojFileName: 'mmproj-SmolVLM2-500M-Video-Instruct-Q8_0.gguf',
        downloadUrl: `${activeBaseUrl}/public/models/SmolVLM2-500M-Video-Instruct-Q8_0.gguf`,
        mmprojUrl: `${activeBaseUrl}/public/models/mmproj-SmolVLM2-500M-Video-Instruct-Q8_0.gguf`,
        directDownloadUrl:
          'https://huggingface.co/ggml-org/SmolVLM2-500M-Video-Instruct-GGUF/resolve/main/SmolVLM2-500M-Video-Instruct-Q8_0.gguf',
        directMmprojUrl:
          'https://huggingface.co/ggml-org/SmolVLM2-500M-Video-Instruct-GGUF/resolve/main/mmproj-SmolVLM2-500M-Video-Instruct-Q8_0.gguf',
        sizeBytes: 436808704,
      },
    };
    fs.writeFileSync(versionJsonPath, JSON.stringify(versionPayload, null, 2));
    console.log(`[Auto-Update] Publicado en backend/public/updates/version.json (v${version})`);
  }
} else {
  console.error('Error: No se encontró el APK generado en ' + sourceApk);
  process.exit(1);
}

