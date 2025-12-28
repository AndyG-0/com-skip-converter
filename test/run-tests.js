const assert = require('assert');
const { parseEDL, writeEDL } = require('../lib/edl');
const { parseCUT, writeCUT } = require('../lib/cut');

function testEDL() {
  const t = `5.3 7.1 0\n15 16.7 1\n`;
  const r = parseEDL(t);
  assert.strictEqual(r.length, 1);
  assert.strictEqual(r[0].start, 5.3);
  assert.strictEqual(r[0].end, 7.1);
}

function testEDLWrite() {
  const ranges = [{start: 133.58, end: 360.78}];
  const out = writeEDL(ranges);
  assert(out.includes('133.58') && out.includes('360.78'), 'EDL output should contain times');
}

function testCUTJumpSegment() {
  const t = `JumpSegment("From=0.0000","To=41.8087")\nJumpSegment("From=1114.9808","To=1417.6998")`;
  const r = parseCUT(t);
  assert.strictEqual(r.length, 2);
  assert.strictEqual(r[0].start, 0.0000);
  assert.strictEqual(r[0].end, 41.8087);
  assert.strictEqual(r[1].start, 1114.9808);
}

function testCUTSimple() {
  const t = `133.58\t360.78\t0\n`;
  const r = parseCUT(t);
  assert.strictEqual(r.length, 1);
  assert.strictEqual(r[0].start, 133.58);
}

function testCUTWrite() {
  const ranges = [{start: 0.0, end: 41.8087}];
  const out = writeCUT(ranges);
  assert(out.includes('JumpSegment'), 'CUT output should be JumpSegment format');
  assert(out.includes('From=0') && out.includes('To=41.8087'), 'CUT output should contain times');
}

testEDL();
testEDLWrite();
testCUTJumpSegment();
testCUTSimple();
testCUTWrite();
console.log('All tests passed');
