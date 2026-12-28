// Compiles pusher/physics.c to pusher/js/physics.wasm. Needs clang and wasm-ld (LLVM). Run after changing physics.c.
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const at = p => fileURLToPath(new URL(`../pusher/${p}`, import.meta.url));
execFileSync('clang', ['--target=wasm32', '-O3', '-ffast-math', '-msimd128', '-mbulk-memory', '-nostdlib', '-ffreestanding', '-Wall',
  '-Wl,--no-entry', '-Wl,--strip-all', '-Wl,-z,stack-size=65536', '-o', process.argv[2] || at('js/physics.wasm'), ...process.argv.slice(3), at('physics.c')], { stdio: 'inherit' });
