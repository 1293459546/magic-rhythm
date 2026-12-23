import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import esbuild from 'esbuild';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const outDir = path.join(rootDir, 'release-h5');
const docsDir = path.join(rootDir, 'docs');
const zipPath = path.join(rootDir, 'magic-rhythm-h5.zip');
const singleHtmlPath = path.join(rootDir, 'magic-rhythm-single.html');

// 1. 清理并重建 release-h5 输出目录
fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });

// 2. 同时更新开发版 dist/bundle.js 并构建生产压缩版 JS (ES2019 兼容广泛移动端 WebView)
await esbuild.build({
  entryPoints: [path.join(rootDir, 'src/main.ts')],
  bundle: true,
  format: 'iife',
  target: ['es2019'],
  outfile: path.join(rootDir, 'dist/bundle.js'),
});

const prodResult = await esbuild.build({
  entryPoints: [path.join(rootDir, 'src/main.ts')],
  bundle: true,
  minify: true,
  legalComments: 'none',
  format: 'iife',
  target: ['es2019'],
  write: false,
});

const minifiedJs = prodResult.outputFiles[0].text;
const hash = crypto.createHash('sha256').update(minifiedJs).digest('hex').slice(0, 8);
const jsFileName = `app.${hash}.js`;

fs.writeFileSync(path.join(outDir, jsFileName), minifiedJs, 'utf8');

// 3. 生成矢量网站图标 favicon.svg
const faviconSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <rect x="4" y="4" width="56" height="56" rx="16" fill="#FFBE0B" stroke="#1E1E2C" stroke-width="5"/>
  <text x="32" y="44" font-size="34" text-anchor="middle" font-family="sans-serif" font-weight="900" fill="#1E1E2C">♪</text>
</svg>`;
fs.writeFileSync(path.join(outDir, 'favicon.svg'), faviconSvg, 'utf8');
// GitHub Pages 专用：跳过 Jekyll 处理，加速静态站点直出
fs.writeFileSync(path.join(outDir, '.nojekyll'), '', 'utf8');

// 4. 生成生产级 H5 HTML 模板（支持任意子目录部署、微信/移动端动态视口 100dvh、横屏提醒、全屏按钮）
function createHtml(scriptTag, inlineFaviconDataUri = false) {
  const iconHref = inlineFaviconDataUri
    ? `data:image/svg+xml;utf8,${encodeURIComponent(faviconSvg)}`
    : './favicon.svg';

  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, minimum-scale=1.0, user-scalable=no, viewport-fit=cover" />
  <meta name="apple-mobile-web-app-capable" content="yes" />
  <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
  <meta name="mobile-web-app-capable" content="yes" />
  <meta name="format-detection" content="telephone=no, email=no" />
  <meta name="theme-color" content="#141522" />
  <meta name="description" content="魔性节奏大闯关 - 致敬《节奏天国》的10关踩点卡拍休闲H5小游戏，单指秒上手！" />
  <meta property="og:title" content="魔性节奏大闯关 - 你能闯过第6关夺命打卡钟吗？" />
  <meta property="og:description" content="10种魔性日常踩拍玩法，建议开启声音挑战神级S评！" />
  <meta property="og:type" content="website" />
  <link rel="icon" type="image/svg+xml" href="${iconHref}" />
  <title>魔性节奏大闯关</title>
  <style>
    * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
      user-select: none;
      -webkit-user-select: none;
      -webkit-touch-callout: none;
      -webkit-tap-highlight-color: transparent;
    }
    html, body {
      position: fixed;
      inset: 0;
      width: 100%;
      height: 100%;
      height: 100dvh;
      overflow: hidden;
      overscroll-behavior: none;
      touch-action: none;
      background: radial-gradient(circle at 50% 25%, #2b2d42 0%, #141522 100%);
      font-family: "PingFang SC", "Microsoft YaHei", "Hiragino Sans GB", system-ui, -apple-system, sans-serif;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    #stage-wrap {
      position: relative;
      width: min(100vw, calc(100dvh * 390 / 844));
      height: min(100dvh, calc(100vw * 844 / 390));
      max-width: 450px;
      max-height: 974px;
      border-radius: 26px;
      overflow: hidden;
      box-shadow:
        0 24px 70px rgba(0, 0, 0, 0.65),
        0 0 0 5px rgba(255, 255, 255, 0.08);
      background: #FFFBEB;
    }
    @media (max-width: 540px) {
      html, body {
        background: #FFFBEB;
      }
      #stage-wrap {
        width: min(100vw, calc(100dvh * 390 / 844));
        height: min(100dvh, calc(100vw * 844 / 390));
        max-width: none;
        max-height: none;
        border-radius: 0;
        box-shadow: none;
      }
    }
    canvas {
      display: block;
      width: 100%;
      height: 100%;
      cursor: pointer;
    }
    #fs-btn {
      position: absolute;
      top: 12px;
      right: 12px;
      height: 30px;
      padding: 0 11px;
      border-radius: 15px;
      background: rgba(30, 30, 44, 0.25);
      border: 1.5px solid rgba(255, 255, 255, 0.45);
      backdrop-filter: blur(6px);
      color: #fff;
      font-size: 12px;
      font-weight: 700;
      display: none;
      align-items: center;
      gap: 4px;
      cursor: pointer;
      z-index: 15;
    }
    #fs-btn:active {
      transform: scale(0.95);
    }
    .pc-tip {
      position: fixed;
      bottom: 14px;
      right: 16px;
      background: rgba(20, 21, 34, 0.84);
      border: 1px solid rgba(255, 255, 255, 0.16);
      backdrop-filter: blur(6px);
      padding: 6px 12px;
      border-radius: 12px;
      color: rgba(255, 255, 255, 0.85);
      font-size: 12px;
      line-height: 1.5;
      pointer-events: none;
      z-index: 20;
    }
    @media (max-width: 1180px) {
      .pc-tip { display: none; }
    }
    /* 仅在触屏手机横屏时提示竖屏游玩 */
    #rotate-mask {
      display: none;
      position: fixed;
      inset: 0;
      background: #141522;
      color: #FFD166;
      z-index: 999;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 12px;
      font-size: 16px;
      font-weight: 800;
      text-align: center;
      padding: 20px;
    }
    @media screen and (orientation: landscape) and (max-height: 480px) and (hover: none) and (pointer: coarse) {
      #rotate-mask { display: flex; }
    }
  </style>
</head>
<body>
  <div id="stage-wrap">
    <canvas id="game-canvas"></canvas>
    <button id="fs-btn" type="button" aria-label="切换全屏">⛶ 全屏</button>
  </div>
  <div class="pc-tip">
    💡 鼠标左键点击/长按 或 按键盘 <b>[空格键 Space]</b> 均可卡拍操作
  </div>
  <div id="rotate-mask">
    <div style="font-size:42px">📱</div>
    <div>请将手机竖屏握持，体验最佳节拍手感！</div>
  </div>
  <script>
    (function() {
      var btn = document.getElementById('fs-btn');
      var docEl = document.documentElement;
      var canFs = !!(docEl.requestFullscreen || docEl.webkitRequestFullscreen);
      if (btn && canFs) {
        btn.style.display = 'inline-flex';
        btn.addEventListener('click', function(e) {
          e.stopPropagation();
          var isFs = document.fullscreenElement || document.webkitFullscreenElement;
          if (!isFs) {
            var req = docEl.requestFullscreen || docEl.webkitRequestFullscreen;
            if (req) req.call(docEl).catch(function(){});
          } else {
            var exit = document.exitFullscreen || document.webkitExitFullscreen;
            if (exit) exit.call(document).catch(function(){});
          }
        });
        document.addEventListener('fullscreenchange', function() {
          btn.textContent = document.fullscreenElement ? '⛶ 退出' : '⛶ 全屏';
        });
      }
      // 阻止微信/iOS 双指缩放手势干扰单指连点
      document.addEventListener('gesturestart', function(e) { e.preventDefault(); });
      document.addEventListener('dblclick', function(e) { e.preventDefault(); }, { passive: false });
    })();
  </script>
  ${scriptTag}
</body>
</html>
`;
}

// 写入标准部署目录 release-h5/index.html 并同步一份到 docs/ (兼容 GitHub Pages /docs 分支直出模式)
const prodHtml = createHtml(`<script src="./${jsFileName}"></script>`, false);
fs.writeFileSync(path.join(outDir, 'index.html'), prodHtml, 'utf8');

fs.rmSync(docsDir, { recursive: true, force: true });
fs.mkdirSync(docsDir, { recursive: true });
for (const file of fs.readdirSync(outDir)) {
  fs.copyFileSync(path.join(outDir, file), path.join(docsDir, file));
}

// 写入便携单文件版 magic-rhythm-single.html（方便直接丢单文件或微信传文件试玩）
const safeInlineJs = minifiedJs.replace(/<\/script>/gi, '<\\/script>');
const singleHtml = createHtml(`<script>${safeInlineJs}</script>`, true);
fs.writeFileSync(singleHtmlPath, singleHtml, 'utf8');

// 5. 本地构建时生成可直接上传服务器解压的 ZIP 部署包 magic-rhythm-h5.zip (CI 环境跳过)
let zipSizeKb = 'skipped-in-ci';
if (!process.env.CI) {
  if (fs.existsSync(zipPath)) {
    fs.unlinkSync(zipPath);
  }
  const wildcardPath = path.join(outDir, '*');
  execFileSync(
    'pwsh',
    [
      '-NoProfile',
      '-Command',
      `Compress-Archive -Path "${wildcardPath}" -DestinationPath "${zipPath}" -Force`,
    ],
    { stdio: 'inherit' }
  );
  zipSizeKb = `${(fs.statSync(zipPath).size / 1024).toFixed(1)} KB`;
}

const jsSizeKb = (Buffer.byteLength(minifiedJs, 'utf8') / 1024).toFixed(1);
const singleSizeKb = (Buffer.byteLength(singleHtml, 'utf8') / 1024).toFixed(1);

console.log('====================================================');
console.log('H5 Production Build Complete!');
console.log(`1. Static Deploy Folder : ${outDir}`);
console.log(`   - index.html`);
console.log(`   - ${jsFileName} (${jsSizeKb} KB minified)`);
console.log(`   - favicon.svg`);
console.log(`2. Uploadable ZIP Pack  : ${zipPath} (${zipSizeKb})`);
console.log(`3. Single-File Edition  : ${singleHtmlPath} (${singleSizeKb} KB)`);
console.log('====================================================');
