import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const distDir = path.join(root, 'dist');
const assetsDir = path.join(distDir, 'assets');
const outFile = path.join(root, 'Kinetix-Standalone.html');

const indexHtml = fs.readFileSync(path.join(distDir, 'index.html'), 'utf8');
const assetFiles = fs.readdirSync(assetsDir);

const cssFile = assetFiles.find((f) => f.endsWith('.css'));
const jsFile = assetFiles.find((f) => f.endsWith('.js'));

if (!cssFile || !jsFile) {
  throw new Error('Missing built CSS or JS bundle in dist/assets. Run "npm run build" first.');
}

const cssContent = fs.readFileSync(path.join(assetsDir, cssFile), 'utf8');
const jsContent = fs.readFileSync(path.join(assetsDir, jsFile), 'utf8');

// Escape closing script tags inside bundled JS just in case
const safeJs = jsContent.replace(/<\/script>/gi, '<\\/script>');

let standalone = indexHtml
  .replace(/<link[^>]+rel="stylesheet"[^>]*>/i, `<style>\n${cssContent}\n</style>`)
  .replace(
    /<script[^>]+type="module"[^>]*><\/script>/i,
    `<script type="module">\n${safeJs}\n</script>`
  );

if (!standalone.includes(cssContent.slice(0, 32))) {
  standalone = standalone.replace('</head>', `<style>\n${cssContent}\n</style>\n</head>`);
}

fs.writeFileSync(outFile, standalone, 'utf8');
const sizeKb = (fs.statSync(outFile).size / 1024).toFixed(1);
console.log(`Generated standalone build: ${outFile} (${sizeKb} KB)`);
