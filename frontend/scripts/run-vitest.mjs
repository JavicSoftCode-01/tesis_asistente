/**
 * Lanza Vitest con la letra de unidad de Windows en MAYÚSCULA.
 *
 * Por qué: si la terminal abre la carpeta como "c:\..." (minúscula, típico de VS Code),
 * Node carga Vitest desde "file:///c:/..." pero Vite/Vitest normalizan las rutas a
 * "file:///C:/...". Node los trata como dos módulos distintos, se cargan DOS copias de
 * Vitest y todas las suites fallan con:
 *   TypeError: Cannot read properties of undefined (reading 'config')
 *
 * En macOS/Linux, o si la ruta ya está en mayúscula, no cambia nada.
 * Uso: node ./scripts/run-vitest.mjs [argumentos de vitest]
 */
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import path from 'node:path';

const cwd =
  process.platform === 'win32'
    ? process.cwd().replace(/^[a-z]:/, (drive) => drive.toUpperCase())
    : process.cwd();

// Resolver Vitest desde la ruta corregida para que Node lo cargue con "C:".
const require = createRequire(path.join(cwd, 'package.json'));
const vitestDir = path.dirname(require.resolve('vitest/package.json'));
const vitestBin = path.join(vitestDir, require('vitest/package.json').bin.vitest);

const child = spawn(process.execPath, [vitestBin, ...process.argv.slice(2)], {
  cwd,
  stdio: 'inherit',
});

child.on('exit', (code, signal) => {
  if (signal) process.kill(process.pid, signal);
  else process.exit(code ?? 1);
});
