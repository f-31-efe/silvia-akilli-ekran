import {build} from 'esbuild';
import {rename} from 'node:fs/promises';
await build({entryPoints:['apps/server/dist/index.js'],outfile:'apps/server/dist/index.bundle.js',
  bundle:true,platform:'node',format:'esm',packages:'bundle',
  external:['bufferutil','utf-8-validate'],
  banner:{js:"import {createRequire as __createRequire} from 'node:module'; const require = __createRequire(import.meta.url);"}});
await rename('apps/server/dist/index.bundle.js','apps/server/dist/index.js');
