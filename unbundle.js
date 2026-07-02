// Extrae un "Bundled Page" de Claude Design a un sitio estático editable.
// - manifest: { uuid: { data(base64), mime, compressed } }
// - template: string HTML con los uuid incrustados como placeholders
// - ext_resources: [ { id, uuid } ] -> window.__resources
const fs = require('fs');
const zlib = require('zlib');
const path = require('path');

const SRC = process.argv[2];
const OUT = process.argv[3];
const html = fs.readFileSync(SRC, 'utf8');

function extractScript(type) {
  const re = new RegExp(
    '<script[^>]*type="' + type.replace(/\//g, '\\/') + '"[^>]*>([\\s\\S]*?)</script>',
    'i'
  );
  const m = html.match(re);
  return m ? m[1] : null;
}

const manifestRaw = extractScript('__bundler/manifest');
const templateRaw = extractScript('__bundler/template');
const extResRaw = extractScript('__bundler/ext_resources');

if (!manifestRaw || !templateRaw) {
  console.error('No se encontraron las etiquetas de bundle.');
  process.exit(1);
}

const manifest = JSON.parse(manifestRaw);
let template = JSON.parse(templateRaw);
const extResources = extResRaw ? JSON.parse(extResRaw) : [];

const MIME_EXT = {
  'image/png': 'png', 'image/jpeg': 'jpg', 'image/jpg': 'jpg', 'image/webp': 'webp',
  'image/gif': 'gif', 'image/svg+xml': 'svg', 'image/avif': 'avif', 'image/x-icon': 'ico',
  'font/woff2': 'woff2', 'font/woff': 'woff', 'font/ttf': 'ttf', 'font/otf': 'otf',
  'application/font-woff2': 'woff2', 'application/font-woff': 'woff',
  'video/mp4': 'mp4', 'video/webm': 'webm', 'audio/mpeg': 'mp3', 'application/json': 'json',
  'text/css': 'css', 'application/javascript': 'js', 'text/javascript': 'js',
};

const assetsDir = path.join(OUT, 'assets');
fs.mkdirSync(assetsDir, { recursive: true });

const uuids = Object.keys(manifest);
const uuidToPath = {};
const byMime = {};

for (const uuid of uuids) {
  const entry = manifest[uuid];
  let bytes = Buffer.from(entry.data, 'base64');
  if (entry.compressed) {
    try { bytes = zlib.gunzipSync(bytes); }
    catch (e) { console.error('gunzip falló para ' + uuid + ': ' + e.message); }
  }
  const ext = MIME_EXT[(entry.mime || '').toLowerCase()] || 'bin';
  byMime[entry.mime] = (byMime[entry.mime] || 0) + 1;
  const fname = uuid + '.' + ext;
  fs.writeFileSync(path.join(assetsDir, fname), bytes);
  uuidToPath[uuid] = 'assets/' + fname;
}

// Sustituye cada uuid en la plantilla por su ruta local.
for (const uuid of uuids) {
  template = template.split(uuid).join(uuidToPath[uuid]);
}

// SRI/crossorigin no aplican a archivos locales.
template = template.replace(/\s+integrity="[^"]*"/gi, '').replace(/\s+crossorigin="[^"]*"/gi, '');

// window.__resources con rutas locales (para recursos referenciados por id).
if (extResources.length) {
  const resourceMap = {};
  for (const e of extResources) {
    if (uuidToPath[e.uuid]) resourceMap[e.id] = uuidToPath[e.uuid];
  }
  const script = '<script>window.__resources = ' +
    JSON.stringify(resourceMap).split('</script>').join('<\\/script>') + ';</script>';
  const headOpen = template.match(/<head[^>]*>/i);
  if (headOpen) {
    const i = headOpen.index + headOpen[0].length;
    template = template.slice(0, i) + '\n' + script + template.slice(i);
  }
}

fs.writeFileSync(path.join(OUT, 'index.html'), template, 'utf8');

console.log('Assets: ' + uuids.length);
console.log('Por tipo: ' + JSON.stringify(byMime));
console.log('Tamaño plantilla (KB): ' + Math.round(Buffer.byteLength(template, 'utf8') / 1024));
console.log('ext_resources: ' + extResources.length);
