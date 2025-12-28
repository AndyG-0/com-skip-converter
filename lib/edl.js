// parse and write simple EDL format: start\tend\taction (action 0=cut)
function parseEDL(text) {
  const lines = text.split(/\r?\n/).map(l => l.trim()).filter(l => l && !l.startsWith('#'));
  const ranges = [];
  for (const ln of lines) {
    const parts = ln.split(/\s+/);
    if (parts.length < 2) continue;
    const start = parseFloat(parts[0]);
    const end = parseFloat(parts[1]);
    const action = parts.length >= 3 ? parseInt(parts[2],10) : 0;
    if (isNaN(start) || isNaN(end)) continue;
    if (action === 0) ranges.push({ start, end });
  }
  return ranges;
}

function writeEDL(ranges) {
  return ranges.map(r => `${r.start}\t${r.end}\t0`).join('\n') + (ranges.length? '\n':'');
}

module.exports = { parseEDL, writeEDL };
