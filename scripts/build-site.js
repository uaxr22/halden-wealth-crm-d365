// Builds the GitHub Pages bundle into dist/: the app plus a version stamp.
const fs = require('fs'), path = require('path');
const root = path.resolve(__dirname, '..'), out = path.join(root, 'dist');
fs.rmSync(out, { recursive: true, force: true });
fs.cpSync(path.join(root, 'app'), out, { recursive: true });
const sha = (process.env.GITHUB_SHA || 'local').slice(0, 7);
const stamp = { version: require('../package.json').version, commit: sha, builtAt: new Date().toISOString(), run: process.env.GITHUB_RUN_NUMBER || null };
fs.writeFileSync(path.join(out, 'version.json'), JSON.stringify(stamp, null, 2));
const idx = path.join(out, 'index.html');
fs.writeFileSync(idx, fs.readFileSync(idx, 'utf8').replace('title="Power Platform environment">SIT', 'title="Build ' + stamp.version + ' · ' + sha + '">v' + stamp.version));
fs.writeFileSync(path.join(out, '.nojekyll'), '');
console.log('Built dist/ ', stamp);
