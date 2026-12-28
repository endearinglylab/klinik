import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import esbuild from 'esbuild';
import { build as viteBuild } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');
const outHtmlPath = path.join(rootDir, 'public', 'griya-medistra-offline.html');
const loginBgSrc = path.join(rootDir, 'public', 'assets', 'aistudio', 'image_d66019dc.png');

function buildLoginBgDataUrl() {
  if (!fs.existsSync(loginBgSrc)) {
    return '';
  }
  const tmpJpg = path.join(os.tmpdir(), `griya_bg_${Date.now()}.jpg`);
  try {
    execFileSync('convert', [loginBgSrc, '-resize', '1280x>', '-quality', '76', '-strip', tmpJpg], {
      stdio: 'ignore',
    });
    const buf = fs.readFileSync(tmpJpg);
    return `data:image/jpeg;base64,${buf.toString('base64')}`;
  } catch {
    const buf = fs.readFileSync(loginBgSrc);
    return `data:image/png;base64,${buf.toString('base64')}`;
  } finally {
    if (fs.existsSync(tmpJpg)) {
      fs.unlinkSync(tmpJpg);
    }
  }
}

async function main() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'griya-offline-'));
  try {
    // 1. Kompilasi CSS Tailwind v4 via Vite agar tampilan identik dengan versi web
    await viteBuild({
      root: rootDir,
      base: './',
      logLevel: 'silent',
      build: {
        outDir: tmpDir,
        emptyOutDir: true,
        copyPublicDir: false,
      },
    });

    const assetsDir = path.join(tmpDir, 'assets');
    const cssFiles = fs.readdirSync(assetsDir).filter((f) => f.endsWith('.css'));
    if (cssFiles.length === 0) {
      throw new Error('Tidak ditemukan file CSS hasil build Vite.');
    }
    const css = cssFiles
      .map((f) => fs.readFileSync(path.join(assetsDir, f), 'utf8'))
      .join('\n')
      .replace(/<\/style/gi, '<\\/style');

    // 2. Bundle aplikasi React sebagai IIFE classic script agar berjalan langsung di file:// tanpa CORS module error
    const result = await esbuild.build({
      entryPoints: [path.join(rootDir, 'src', 'main.tsx')],
      bundle: true,
      write: false,
      minify: true,
      format: 'iife',
      platform: 'browser',
      target: ['es2020'],
      jsx: 'automatic',
      define: {
        'process.env.NODE_ENV': '"production"',
        'import.meta.env.BASE_URL': '"./"',
        'import.meta.env.MODE': '"production"',
        'import.meta.env.PROD': 'true',
        'import.meta.env.DEV': 'false',
      },
      plugins: [
        {
          name: 'ignore-css',
          setup(build) {
            build.onLoad({ filter: /\.css$/ }, () => ({
              contents: '',
              loader: 'js',
            }));
          },
        },
      ],
    });

    const jsRaw = result.outputFiles[0].text;
    if (/\bimport\.meta\b/.test(jsRaw)) {
      throw new Error('Ditemukan sisa import.meta di bundle IIFE.');
    }
    // Validasi sintaks JS classic script
    new Function(jsRaw);

    const js = jsRaw.replace(/<\/script/gi, '<\\/script');
    const loginBgDataUrl = buildLoginBgDataUrl();

    const html = `<!doctype html>
<html lang="id">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Griya Medistra - Sistem Informasi Manajemen Klinik (Offline)</title>
    <meta name="description" content="Versi single-file offline Sistem Informasi Manajemen Klinik Griya Medistra dengan penyimpanan lokal browser (localStorage)." />
    <style>${css}</style>
  </head>
  <body>
    <div id="root"></div>
    <script>
      window.__GRIYA_OFFLINE__ = true;
      window.__GRIYA_OFFLINE_LOGIN_BG__ = ${JSON.stringify(loginBgDataUrl)};
    </script>
    <script>${js}</script>
  </body>
</html>
`;

    fs.mkdirSync(path.dirname(outHtmlPath), { recursive: true });
    fs.writeFileSync(outHtmlPath, html, 'utf8');

    const sizeKB = (Buffer.byteLength(html, 'utf8') / 1024).toFixed(1);
    console.log(`Offline single HTML berhasil dibuat: ${outHtmlPath} (${sizeKB} KB)`);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
