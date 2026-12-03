import { defineConfig } from 'tsdown';

export default defineConfig({
  entry: 'src/index.ts',
  format: ['esm', 'cjs'],
  platform: 'neutral',
  tsconfig: 'tsconfig.build.json',
  // index.mjs and index.cjs, each with its own declarations: index.d.mts and index.d.cts.
  fixedExtension: true,
  dts: true,
  sourcemap: true,
});
