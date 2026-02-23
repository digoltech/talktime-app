#!/usr/bin/env node
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const TARGETS = ['app', 'components', 'context'].map(p => path.join(ROOT, p));
const EXT_RE = /\.(ts|tsx)$/;
const BAD_IMPORT_RE = /from\s+['"](?:@\/api\/api|(?:\.\.\/|\.\/)+api\/api)['"]/;

const offenders = [];

function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === 'node_modules' || entry.name === '.expo' || entry.name === 'android') continue;
      walk(full);
      continue;
    }
    if (!EXT_RE.test(entry.name)) continue;
    const content = fs.readFileSync(full, 'utf8');
    if (BAD_IMPORT_RE.test(content)) {
      offenders.push(path.relative(ROOT, full));
    }
  }
}

for (const target of TARGETS) {
  if (fs.existsSync(target)) walk(target);
}

if (offenders.length) {
  console.error('Direct api transport imports are not allowed in app/components/context files:');
  for (const file of offenders) {
    console.error(` - ${file}`);
  }
  process.exit(1);
}

console.log('No direct api transport imports found in app/components/context.');
