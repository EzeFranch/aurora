// Swap the <script type="text/x-dc" data-dc-script ...> body with the enhanced component.
const fs = require('fs');
const file = 'index.html';
let html = fs.readFileSync(file, 'utf8');
const comp = fs.readFileSync('_component.js', 'utf8');

const marker = html.indexOf('data-dc-script');
if (marker < 0) { console.error('dc script not found'); process.exit(1); }
const tagStart = html.lastIndexOf('<script', marker);
const open = html.indexOf('>', marker) + 1;
const close = html.indexOf('</script>', open);
if (tagStart < 0 || open <= 0 || close < 0) { console.error('bounds error'); process.exit(1); }

const before = html.slice(0, open);
const after = html.slice(close);
fs.writeFileSync(file, before + '\n' + comp.trimEnd() + '\n' + after, 'utf8');
console.log('Component swapped. New file size (KB):', Math.round(Buffer.byteLength(before + comp + after, 'utf8') / 1024));
