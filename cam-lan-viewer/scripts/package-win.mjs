import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const outDir = path.join(root, 'release');
const stamp = new Date().toISOString().replace(/[.:]/g, '-');
const targetDir = path.join(outDir, `cam-lan-viewer-win-${stamp}`);

fs.rmSync(targetDir, { recursive: true, force: true });
fs.mkdirSync(targetDir, { recursive: true });

for (const dir of ['dist', 'backend/data', 'backend/runtime']) {
  const src = path.join(root, dir);
  const dst = path.join(targetDir, dir);
  fs.cpSync(src, dst, { recursive: true });
}

for (const file of ['package.json']) {
  fs.copyFileSync(path.join(root, file), path.join(targetDir, file));
}

const runBat = `@echo off\nset HOST=127.0.0.1\nset PORT=43120\nnode dist\\backend\\src\\index.js\n`;
fs.writeFileSync(path.join(targetDir, 'run.bat'), runBat, 'utf8');

const readme = `Cam LAN Viewer\n\n1) Install Node.js 20+\n2) Open terminal in this folder\n3) Run: npm install --omit=dev\n4) Run: run.bat\n\nApp URL: http://127.0.0.1:43120\n`;
fs.writeFileSync(path.join(targetDir, 'README.txt'), readme, 'utf8');

console.log(`Windows package folder created: ${targetDir}`);
