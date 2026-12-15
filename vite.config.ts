import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { readFileSync } from 'node:fs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const pkg = JSON.parse(readFileSync(resolve(__dirname, 'package.json'), 'utf8')) as { version: string };
const banner =
  `/*! drawio-md-popover v${pkg.version} | MIT License | ` +
  'bundles marked (MIT), DOMPurify (Apache-2.0 OR MPL-2.0), Floating UI (MIT) - see THIRD-PARTY-NOTICES.md */';

// 1つの設定で3つの用途を切り替えます
//   npm run dev         … demo/ を開発サーバーで表示（src/ の変更が即反映）
//   npm run build       … --mode lib : ライブラリを dist/ に出力（ESM + UMD + IIFE）
//   npm run build:demo  … --mode demo: デモを静的サイトとして dist-demo/ に出力
export default defineConfig(({ mode }) => {
  if (mode === 'lib') {
    return {
      build: {
        outDir: 'dist',
        emptyOutDir: true,
        lib: {
          entry: resolve(__dirname, 'src/index.ts'),
          name: 'DrawioMdPopover',
          // es: import 用 / umd: require 用 / iife: CDN から <script> で読み込む用
          formats: ['es', 'umd', 'iife'],
          fileName: (format) =>
            ({ es: 'drawio-md-popover.js', umd: 'drawio-md-popover.umd.cjs', iife: 'drawio-md-popover.iife.js' })[
              format as 'es' | 'umd' | 'iife'
            ],
        },
        rollupOptions: { output: { postBanner: banner } },
      },
    };
  }

  return {
    root: 'demo',
    base: './',
    publicDir: 'public',
    build: {
      outDir: resolve(__dirname, 'dist-demo'),
      emptyOutDir: true,
    },
    server: { open: true },
  };
});
