const fs = require('fs');
const h = fs.readFileSync('display/display.html', 'utf8');
const m = h.match(/<script>([\s\S]*?)<\/script>/);
if (!m) { console.log('NO SCRIPT FOUND'); process.exit(1); }
const src = m[1];
try {
  new Function(src);
  console.log('JS SYNTAX OK');
} catch(e) {
  const lnMatch = e.message.match(/at .*?:(\d+):/);
  if (lnMatch) {
    const ln = parseInt(lnMatch[1]);
    const lines = src.split('\n');
    console.log('Error at line ' + ln + ': ' + e.message);
    for (let i = Math.max(0, ln-3); i < Math.min(lines.length, ln+2); i++) {
      console.log((i+1) + (i+1===ln ? ' >>> ' : '     ') + lines[i]);
    }
  } else {
    console.log('Error: ' + e.message);
    const lines = src.split('\n');
    lines.forEach((l, i) => console.log((i+1) + ' ' + l));
  }
}
