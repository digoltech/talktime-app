#!/usr/bin/env node
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const OUTPUTS_DIR = path.join(ROOT, 'android', 'app', 'build', 'outputs');
const MAX_MB = Number(process.env.MAX_ANDROID_ARTIFACT_MB || '120');

function walk(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(full, out);
      continue;
    }
    if (entry.name.endsWith('.apk') || entry.name.endsWith('.aab')) {
      out.push(full);
    }
  }
  return out;
}

function mb(bytes) {
  return bytes / (1024 * 1024);
}

const artifacts = walk(OUTPUTS_DIR)
  .map(file => {
    const stats = fs.statSync(file);
    return {
      file,
      bytes: stats.size,
      mtimeMs: stats.mtimeMs,
      sizeMb: mb(stats.size),
    };
  })
  .sort((a, b) => b.mtimeMs - a.mtimeMs);

if (!artifacts.length) {
  console.error(`No APK/AAB artifacts found under ${OUTPUTS_DIR}`);
  process.exit(1);
}

console.log('Android artifacts (latest first):');
for (const a of artifacts.slice(0, 8)) {
  console.log(`- ${path.relative(ROOT, a.file)} :: ${a.sizeMb.toFixed(2)} MB`);
}

const latest = artifacts[0];
if (latest.sizeMb > MAX_MB) {
  console.error(
    `\nFAIL: ${path.relative(ROOT, latest.file)} is ${latest.sizeMb.toFixed(2)} MB (> ${MAX_MB} MB limit).`,
  );
  process.exit(1);
}

console.log(
  `\nPASS: ${path.relative(ROOT, latest.file)} is ${latest.sizeMb.toFixed(2)} MB (limit ${MAX_MB} MB).`,
);
