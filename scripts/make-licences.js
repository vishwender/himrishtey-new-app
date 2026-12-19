#!/usr/bin/env node
// Writes src/screens/account/licences.json: the open-source packages and
// fonts the app ships, with each one's licence text, shown on the Licences
// screen (Settings → About → Open source licences).
//
// The JavaScript packages are the ones Metro puts in the release bundle (read
// from its sourcemap), so build tools that never reach the phone are left
// out; the app's direct dependencies are added too, as they also ship native
// code. Run it after adding, removing or updating a dependency or a font:
//
//   node scripts/make-licences.js
//
// Native Android libraries pulled in by Gradle (AndroidX, Firebase, …) are
// not covered.
const { execFileSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const OUTPUT = path.join(ROOT, 'src/screens/account/licences.json');
const FONTS_DIR = path.join(ROOT, 'android/app/src/main/assets/fonts');
const FONTS = [
  { name: 'Inter', file: 'Inter-OFL.txt' },
  { name: 'Playfair Display', file: 'PlayfairDisplay-OFL.txt' },
];
const LICENCE_FILE = /^(licen[cs]e|copying)(\..*)?$/i;
// Packages published from Meta's React Native repository ship no licence
// file of their own: they are under react-native's MIT licence.
const SHARES_LICENCE_OF = name =>
  name.startsWith('@react-native/') || name.startsWith('metro')
    ? 'react-native'
    : null;

// The package directory and name for a path inside node_modules.
function packageOf(source) {
  const marker = 'node_modules/';
  const at = source.lastIndexOf(marker);
  if (at === -1) {
    return null;
  }
  const parts = source.slice(at + marker.length).split('/');
  const name = parts[0].startsWith('@') ? `${parts[0]}/${parts[1]}` : parts[0];
  return { name, dir: source.slice(0, at + marker.length) + name };
}

function bundledPackages() {
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'licences-'));
  const map = path.join(work, 'index.map');
  try {
    execFileSync(
      'npx',
      [
        'react-native',
        'bundle',
        '--platform',
        'android',
        '--dev',
        'false',
        '--entry-file',
        'index.js',
        '--bundle-output',
        path.join(work, 'index.bundle'),
        '--sourcemap-output',
        map,
      ],
      { cwd: ROOT, stdio: 'inherit' },
    );
    // A plain sourcemap, or an indexed one with a map per section.
    const parsed = JSON.parse(fs.readFileSync(map, 'utf8'));
    const sources = parsed.sources
      ? parsed.sources
      : (parsed.sections || []).flatMap(section => section.map?.sources || []);
    const found = new Map();
    for (const source of sources) {
      const pkg = packageOf(path.resolve(ROOT, source));
      if (pkg) {
        found.set(pkg.dir, pkg);
      }
    }
    return [...found.values()];
  } finally {
    fs.rmSync(work, { recursive: true, force: true });
  }
}

function licenceName(manifest) {
  const { license, licenses } = manifest;
  if (typeof license === 'string') {
    return license;
  }
  if (license?.type) {
    return license.type;
  }
  if (Array.isArray(licenses)) {
    return licenses.map(item => item.type || item).join(' OR ');
  }
  return 'Unknown';
}

function licenceText(dir) {
  const file = fs
    .readdirSync(dir)
    .filter(name => LICENCE_FILE.test(name))
    .sort((a, b) => a.length - b.length)[0];
  return file ? fs.readFileSync(path.join(dir, file), 'utf8').trim() : null;
}

function main() {
  const { dependencies } = require(path.join(ROOT, 'package.json'));
  const packages = bundledPackages();
  for (const name of Object.keys(dependencies)) {
    packages.push({ name, dir: path.join(ROOT, 'node_modules', name) });
  }

  // Licence texts are kept once each and referred to by index, as most
  // packages share the same few.
  const texts = [];
  const textIndex = new Map();
  const textId = text => {
    if (!text) {
      return null;
    }
    if (!textIndex.has(text)) {
      textIndex.set(text, texts.length);
      texts.push(text);
    }
    return textIndex.get(text);
  };

  const items = new Map();
  for (const { name, dir } of packages) {
    const manifestFile = path.join(dir, 'package.json');
    if (!fs.existsSync(manifestFile)) {
      continue;
    }
    const manifest = JSON.parse(fs.readFileSync(manifestFile, 'utf8'));
    if (manifest.private && !manifest.license) {
      continue;
    }
    const key = `${name}@${manifest.version}`;
    if (!items.has(key)) {
      items.set(key, {
        name,
        version: manifest.version,
        licence: licenceName(manifest),
        text: textId(
          licenceText(dir) ||
            (SHARES_LICENCE_OF(name) &&
              licenceText(
                path.join(ROOT, 'node_modules', SHARES_LICENCE_OF(name)),
              )),
        ),
      });
    }
  }
  for (const font of FONTS) {
    const text = fs.readFileSync(path.join(FONTS_DIR, font.file), 'utf8');
    items.set(font.name, {
      name: `${font.name} (font)`,
      version: '',
      licence: 'OFL-1.1',
      text: textId(text.trim()),
    });
  }

  const list = [...items.values()].sort((a, b) =>
    a.name.localeCompare(b.name, 'en', { sensitivity: 'base' }),
  );
  fs.writeFileSync(
    OUTPUT,
    `${JSON.stringify({ packages: list, texts }, null, 1)}\n`,
  );
  const missing = list.filter(item => item.text === null).length;
  console.log(
    `Wrote ${list.length} entries (${texts.length} licence texts, ${missing} without one) to ${path.relative(ROOT, OUTPUT)}.`,
  );
}

main();
