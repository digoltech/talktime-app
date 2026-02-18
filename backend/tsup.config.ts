import { builtinModules } from 'module';

import { defineConfig } from 'tsup';

import pkg from './package.json';

export default defineConfig({
  entry: ['src/index.ts'],
  outDir: 'dist',
  format: ['esm'],
  target: 'es2022',
  sourcemap: true,
  clean: true,
  dts: true,
  treeshake: true,
  platform: 'node',
  external: [...Object.keys(pkg.dependencies), ...builtinModules],
  onSuccess: 'copyfiles -u 3 "src/services/templates/**/*" dist/templates',
});
