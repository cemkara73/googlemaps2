// Bundles server.ts (and the local lib/ and src/utils/ files it imports) into
// a plain-JS server.js that `npm start` can run with Node, no TypeScript
// loader needed. npm packages stay external and load from node_modules.
import { build } from 'esbuild';

await build({
  entryPoints: ['server.ts'],
  outfile: 'server.js',
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node20',
  packages: 'external',
  // The built server is the production server: serve dist/ instead of the
  // Vite dev middleware. An explicit NODE_ENV from the environment still wins.
  banner: { js: "process.env.NODE_ENV ??= 'production';" },
  logLevel: 'info',
});
