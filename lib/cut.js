// parse and write .cut format. Supports both:
// - JumpSegment format: JumpSegment("From=X","To=Y")
// - Simple format: start end [flag]

function parseCUT(text) {
  const lines = text.split(/\r?\n/).map(l=>l.trim()).filter(l=>l && !l.startsWith('#'));
  const ranges = [];
  
  for (const ln of lines) {
    // Try JumpSegment format first
    const jumpMatch = ln.match(/JumpSegment\("From=([\d.]+)","To=([\d.]+)"\)/);
    if (jumpMatch) {
      const start = parseFloat(jumpMatch[1]);
      const end = parseFloat(jumpMatch[2]);
      if (!isNaN(start) && !isNaN(end)) {
        ranges.push({ start, end });
      }
      continue;
    }
    
    // Try simple format: start end [flag]
    const parts = ln.split(/\s+/);
    if (parts.length < 2) continue;
    const start = parseFloat(parts[0]);
    const end = parseFloat(parts[1]);
    if (isNaN(start) || isNaN(end)) continue;
    ranges.push({ start, end });
  }
  
  return ranges;
}

function writeCUT(ranges) {
  // Write in JumpSegment format
  return ranges.map(r => `JumpSegment("From=${r.start}","To=${r.end}")`).join('\n') + (ranges.length? '\n':'');
}

module.exports = { parseCUT, writeCUT };
