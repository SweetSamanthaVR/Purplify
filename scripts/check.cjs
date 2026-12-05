'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
// Resolve paths from the script so validation does not depend on the caller's directory.
const root = path.resolve(__dirname, '..');
const extension = path.join(root, 'extension');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');
const readExtension = (file) => fs.readFileSync(path.join(extension, file), 'utf8');
const manifest = JSON.parse(readExtension('manifest.json'));
const pkg = JSON.parse(read('package.json'));
const lock = JSON.parse(read('package-lock.json'));

assert.equal(manifest.manifest_version, 3);
assert.equal(pkg.version, manifest.version, 'Package and extension versions must match');
assert.equal(lock.version, pkg.version, 'Lockfile version must match');
assert.deepEqual(lock.packages[''].devDependencies, pkg.devDependencies, 'Lockfile dependencies must match');
assert.deepEqual(manifest.permissions, ['storage'], 'Review and document any new permissions');
assert.deepEqual(manifest.content_scripts.flatMap((entry) => entry.matches), ['https://www.twitch.tv/*']);

// Asset references in the manifest and popup are relative to extension/.
const assets = new Set([
  manifest.action.default_popup,
  ...Object.values(manifest.icons),
  ...Object.values(manifest.action.default_icon),
  ...manifest.content_scripts.flatMap((entry) => [...entry.js, ...entry.css]),
  ...manifest.web_accessible_resources.flatMap((entry) => entry.resources)
]);
assert.ok(!fs.existsSync(path.join(root, 'manifest.json')), 'Runtime files belong in extension/');
const html = readExtension(manifest.action.default_popup);
for (const match of html.matchAll(/(?:src|href)="([^"]+)"/g)) assets.add(match[1]);
for (const file of assets) {
  assert.ok(!file.includes('..') && !path.isAbsolute(file), `Unexpected asset path: ${file}`);
  assert.ok(fs.statSync(path.join(extension, file)).isFile(), `Missing extension asset: ${file}`);
}
for (const file of ['content.js', 'popup.js', 'page-navigation.js']) {
  const result = spawnSync(process.execPath, ['--check', path.join(extension, file)], { encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr || `Syntax check failed: ${file}`);
}
const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map((match) => match[1]);
assert.equal(ids.length, new Set(ids).size, 'Popup IDs must be unique');
for (const [, id] of readExtension('popup.js').matchAll(/document\.getElementById\('([^']+)'\)/g)) {
  assert.ok(ids.includes(id), `Popup script references missing #${id}`);
}
for (const [size, file] of Object.entries(manifest.icons)) {
  const data = fs.readFileSync(path.join(extension, file));
  assert.equal(data.subarray(0, 8).toString('hex'), '89504e470d0a1a0a', `Invalid PNG: ${file}`);
  assert.equal(data.readUInt32BE(16), Number(size), `Incorrect icon width: ${file}`);
  assert.equal(data.readUInt32BE(20), Number(size), `Incorrect icon height: ${file}`);
}
const docs = ['README.md', 'CHANGELOG.md', 'CONTRIBUTING.md', 'PRIVACY.md', 'SECURITY.md',
  ...fs.readdirSync(path.join(root, 'docs')).filter((name) => name.endsWith('.md')).map((name) => `docs/${name}`)];
for (const file of docs) {
  for (const [, target] of read(file).matchAll(/\[[^\]]*\]\(([^)]+)\)/g)) {
    if (/^[a-z]+:|^#/i.test(target)) continue;
    const resolved = path.resolve(root, path.dirname(file), target.split('#')[0]);
    assert.ok(fs.existsSync(resolved), `Broken documentation link in ${file}: ${target}`);
  }
}
console.log(`Checked manifest, versions, ${assets.size} assets, popup references, icons, documentation links and JavaScript syntax.`);
