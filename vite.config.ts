import tailwindcss from '@tailwindcss/vite';
import solid from '@solidjs/vite-plugin';
import fs from 'fs';
import path from 'path';
import {fileURLToPath} from 'node:url';
import {defineConfig, minify} from 'vite';

export const ALIASES = {
  '@/lib': fileURLToPath(new URL('./src/lib', import.meta.url)),
  '@/components': fileURLToPath(new URL('./src/custom/components', import.meta.url)),
  '@/widgets': fileURLToPath(new URL('./src/custom/components/widgets', import.meta.url)),
  '@/pages': fileURLToPath(new URL('./src/custom/pages', import.meta.url)),
  '@/app': fileURLToPath(new URL('./src/custom/app', import.meta.url)),
  '@': fileURLToPath(new URL('./src', import.meta.url)),
} as const;

export default defineConfig(() => {
  return {
    base: !process.env.VERCEL && process.env.GITHUB_ACTIONS ? '/Hui-hui/' : '/',
    plugins: [
      solid(),
      tailwindcss(),
      // Bundles sql.js's sql-wasm.wasm as a lazy base64 JS chunk so browser-local
      // SQLite never relies on an HTTP /sql-wasm.wasm request (avoids proxy/subpath
      // 4xx failures and "wasm streaming compile failed" errors).
      {
        name: 'sql-wasm-base64',
        resolveId(id: string) {
          if (id === 'virtual:sql-wasm-base64') return '\0virtual:sql-wasm-base64'
          return null
        },
        load(id: string) {
          if (id !== '\0virtual:sql-wasm-base64') return null
          const wasmPath = fileURLToPath(
            new URL('./node_modules/sql.js/dist/sql-wasm.wasm', import.meta.url),
          )
          const b64 = fs.readFileSync(wasmPath).toString('base64')
          return `export default ${JSON.stringify(b64)};`
        },
      },
      // Keep the app shell, Solid core and vendor runtime minified while the
      // emitted custom/modules stay plain, readable and editable after build.
      {
        name: 'minify-core-chunks',
        apply: 'build',
        enforce: 'post',
        async renderChunk(code: string, chunk: any) {
          if (!chunk.fileName.endsWith('.js') || chunk.fileName.startsWith('custom/')) {
            return null;
          }
          const result = await minify(chunk.fileName, code, {
            module: true,
            compress: true,
            mangle: true,
            sourcemap: true,
          });
          if (result.errors?.length) {
            this.error(result.errors.map((e: any) => e.message ?? String(e)).join('\n'));
          }
          return {code: result.code, map: result.map ?? null};
        },
      },
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(import.meta.dirname, 'dist');
          const srcAssets = path.resolve(import.meta.dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
      // Serves src/custom at /custom in dev and copies it into dist/custom on
      // build, so community files (manifest, pages, components, styles) stay
      // external and 100% editable after the app is built.
      {
        name: 'delta-custom-runtime',
        configureServer(server) {
          const customRoot = path.resolve(import.meta.dirname, 'src/custom');
          const mimeTypes: Record<string, string> = {
            '.json': 'application/json; charset=utf-8',
            '.js': 'text/javascript; charset=utf-8',
            '.mjs': 'text/javascript; charset=utf-8',
            '.css': 'text/css; charset=utf-8',
            '.html': 'text/html; charset=utf-8',
            '.svg': 'image/svg+xml',
            '.png': 'image/png',
            '.jpg': 'image/jpeg',
            '.jpeg': 'image/jpeg',
            '.webp': 'image/webp',
            '.mp4': 'video/mp4',
          };
          server.middlewares.use((req, res, next) => {
            const urlPath = req.url?.split('?')[0] ?? '';
            if (!urlPath.startsWith('/custom/')) {
              next();
              return;
            }
            const relative = decodeURIComponent(urlPath.slice('/custom/'.length));
            const filePath = path.resolve(customRoot, relative);
            if (!filePath.startsWith(customRoot + path.sep) || !fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
              next();
              return;
            }
            const contentType = mimeTypes[path.extname(filePath).toLowerCase()] ?? 'application/octet-stream';
            res.statusCode = 200;
            res.setHeader('Content-Type', contentType);
            res.setHeader('Cache-Control', 'no-cache');
            fs.createReadStream(filePath).pipe(res);
          });
        },
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(import.meta.dirname, 'dist');
          const customDir = path.resolve(import.meta.dirname, 'src/custom');
          if (fs.existsSync(distDir) && fs.existsSync(customDir)) {
            // Only copy the runtime custom layer. The real UI source (.ts/.tsx)
            // is emitted as editable JS modules under dist/custom/modules by
            // the build, so editing those JS files takes effect live.
            fs.cpSync(customDir, path.resolve(distDir, 'custom'), {
              recursive: true,
              force: true,
              filter: (source) => !/\.(tsx?|mts|cts)$/.test(source),
            });
          }
        },
      },
    ],
    resolve: {
      alias: Object.entries(ALIASES).map(([find, replacement]) => ({
        find,
        replacement,
      })),
    },
    server: {
      host: '0.0.0.0',
      port: 3000,
      allowedHosts: true as const,
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
    build: {
      target: 'es2023',
      sourcemap: 'hidden',
      outDir: 'dist',
      // Keep the community-facing UI readable. Every page, feature and
      // component is emitted as its own ES module under dist/custom/modules so
      // it can be edited directly after build without rebuilding.
      minify: false,
      rollupOptions: {
        output: {
          strictExecutionOrder: true,
          codeSplitting: {
            groups: [
              {
                name: 'vendor',
                test: /node_modules[\\/]/,
                includeDependenciesRecursively: false,
              },
              {
                debugName: 'custom-modules',
                name(moduleId: string) {
                  const clean = moduleId.split('?')[0];
                  const srcRoot = path.resolve(import.meta.dirname, 'src');
                  if (
                    clean.startsWith(srcRoot + '/') &&
                    !clean.startsWith(srcRoot + '/core/') &&
                    !clean.startsWith(srcRoot + '/styles/') &&
                    clean !== srcRoot + '/main.tsx' &&
                    clean !== srcRoot + '/App.tsx'
                  ) {
                    let rel = path.relative(srcRoot, clean);
                    if (rel.startsWith('custom/')) rel = rel.slice('custom/'.length);
                    return 'm:' + rel;
                  }
                  return null;
                },
                includeDependenciesRecursively: false,
              },
            ],
          },
          chunkFileNames(chunkInfo: any) {
            const name = chunkInfo.name || '';
            if (name.startsWith('m:')) {
              return 'custom/modules/' + name.slice(2).replace(/\.(tsx?|jsx?|m?js)$/, '') + '.js';
            }
            return 'assets/[name]-[hash].js';
          },
          assetFileNames(assetInfo: any) {
            const names: string[] = assetInfo.names || (assetInfo.name ? [assetInfo.name] : []);
            if (names.some((name) => name.endsWith('.css'))) return 'custom/app.css';
            return 'assets/[name]-[hash][extname]';
          },
        },
      },
    },
  };
});
