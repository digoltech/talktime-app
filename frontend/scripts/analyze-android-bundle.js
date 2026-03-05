#!/usr/bin/env node
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const BUNDLE_ROOT = path.join(ROOT, 'dist-bundle', '_expo', 'static', 'js', 'android');
const RN_BUNDLE_DIR = path.join(ROOT, 'dist-bundle', 'rn-bundle');

function listFiles(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).map(name => path.join(dir, name));
}

function bytesToMb(bytes) {
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

const files = listFiles(BUNDLE_ROOT);
const jsFiles = files.filter(f => f.endsWith('.js') && !f.endsWith('.js.map'));
const mapFiles = new Set(files.filter(f => f.endsWith('.map')));

function ensureReadableJsBundle() {
  if (jsFiles.length) {
    return {
      jsFile: jsFiles.sort((a, b) => fs.statSync(b).size - fs.statSync(a).size)[0],
      mapFile: `${jsFiles.sort((a, b) => fs.statSync(b).size - fs.statSync(a).size)[0]}.map`,
    };
  }

  const hasHermesBytecode = files.some(f => f.endsWith('.hbc'));
  if (!hasHermesBytecode) {
    console.error(`No Android bundle files found at: ${BUNDLE_ROOT}`);
    process.exit(1);
  }

  console.log('Expo export produced Hermes bytecode (.hbc). Generating JS bundle for module analysis...');
  fs.mkdirSync(RN_BUNDLE_DIR, { recursive: true });
  const bundleOut = path.join(RN_BUNDLE_DIR, 'index.android.bundle');
  const mapOut = path.join(RN_BUNDLE_DIR, 'index.android.bundle.map');
  const assetsOut = path.join(RN_BUNDLE_DIR, 'assets');

  const rnCliPath = path.join(ROOT, 'node_modules', 'react-native', 'cli.js');
  const rnResult = spawnSync(
    process.execPath,
    [
      rnCliPath,
      'bundle',
      '--platform',
      'android',
      '--dev',
      'false',
      '--entry-file',
      'node_modules/expo-router/entry.js',
      '--bundle-output',
      bundleOut,
      '--sourcemap-output',
      mapOut,
      '--assets-dest',
      assetsOut,
      '--reset-cache',
    ],
    { cwd: ROOT, stdio: 'inherit' },
  );

  if (rnResult.status !== 0) {
    if (rnResult.error) {
      console.error(rnResult.error);
    }
    console.error('Failed to generate JS bundle for analysis.');
    process.exit(rnResult.status || 1);
  }

  return { jsFile: bundleOut, mapFile: mapOut };
}

const readableBundle = ensureReadableJsBundle();

const pairs = jsFiles
  .map(jsFile => {
    const mapFile = `${jsFile}.map`;
    const hasMap = mapFiles.has(mapFile);
    const size = fs.statSync(jsFile).size;
    return { jsFile, mapFile, hasMap, size };
  })
  .sort((a, b) => b.size - a.size);

console.log('Android bundle files (largest first):');
for (const p of pairs) {
  console.log(`- ${path.basename(p.jsFile)}: ${bytesToMb(p.size)}${p.hasMap ? '' : ' (no map)'}`);
}

const target = readableBundle.jsFile.startsWith(BUNDLE_ROOT)
  ? pairs.find(p => p.hasMap)
  : {
      jsFile: readableBundle.jsFile,
      mapFile: readableBundle.mapFile,
      hasMap: true,
      size: fs.statSync(readableBundle.jsFile).size,
    };

if (!target) {
  console.error('No JS bundle + source map pair found for source-map-explorer.');
  process.exit(1);
}

const reportJson = path.join(ROOT, 'dist-bundle', 'android-bundle-report.json');
const reportHtml = path.join(ROOT, 'dist-bundle', 'android-bundle-report.html');
const binName = process.platform === 'win32' ? 'source-map-explorer.cmd' : 'source-map-explorer';
const explorerBin = path.join(ROOT, 'node_modules', '.bin', binName);

if (!fs.existsSync(explorerBin)) {
  console.error(`source-map-explorer binary not found at ${explorerBin}`);
  process.exit(1);
}

console.log(`\nRunning source-map-explorer on ${path.basename(target.jsFile)} ...`);
const jsonResult = spawnSync(
  explorerBin,
  [target.jsFile, target.mapFile, '--json', reportJson, '--no-border-checks'],
  { stdio: 'inherit', shell: process.platform === 'win32' },
);

if (jsonResult.status !== 0) {
  process.exit(jsonResult.status || 1);
}

const htmlResult = spawnSync(
  explorerBin,
  [target.jsFile, target.mapFile, '--html', reportHtml, '--no-border-checks'],
  { stdio: 'inherit', shell: process.platform === 'win32' },
);

if (htmlResult.status !== 0) {
  process.exit(htmlResult.status || 1);
}

console.log('\nBundle analysis report generated:');
console.log(`- JSON: ${reportJson}`);
console.log(`- HTML: ${reportHtml}`);
