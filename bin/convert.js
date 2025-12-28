#!/usr/bin/env node
const fs = require('fs');
const path = require('path');
const readline = require('readline');

const { parseEDL, writeEDL } = require('../lib/edl');
const { parseCUT, writeCUT } = require('../lib/cut');

function usage() {
  console.log(`Usage: com-skip-convertor [options] <input>

Options:
  --to <edl|cut|auto> Target format (edl, cut) or 'auto' (default) - auto will create the missing counterpart only
  --out <path>         Output file or directory (optional). If omitted, the counterpart is written next to the source file
  --recursive          Recurse when input is a directory
  --yes                Don't prompt for overwrites, overwrite all
  --no                 Don't prompt for overwrites, skip all
  --help               Show this help
`);
}

const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
let overwriteAll = null; // null = ask, true = overwrite all, false = skip all
const stats = { converted: 0, skipped: 0, errors: 0 };

function prompt(question) {
  return new Promise(resolve => rl.question(question, resolve));
}

async function shouldOverwrite(filePath) {
  if (overwriteAll !== null) return overwriteAll;
  const answer = await prompt(`File exists: ${filePath}. Overwrite? (yes/no/all/none) `);
  const lower = answer.toLowerCase().trim();
  if (lower === 'all') { overwriteAll = true; return true; }
  if (lower === 'none') { overwriteAll = false; return false; }
  return lower === 'yes' || lower === 'y';
}

function isDirectory(p) {
  try { return fs.statSync(p).isDirectory(); } catch (e) { return false; }
}

async function convertFile(src, targetFormat, outPath) {
  try {
    if (fs.existsSync(outPath)) {
      const should = await shouldOverwrite(outPath);
      if (!should) {
        stats.skipped++;
        console.log(`Skipped: ${outPath}`);
        return;
      }
    }
    
    const content = fs.readFileSync(src, 'utf8');
    let data;
    const ext = path.extname(src).toLowerCase();
    if (ext === '.edl') data = parseEDL(content);
    else data = parseCUT(content);

    let out;
    if (targetFormat === 'edl') out = writeEDL(data);
    else out = writeCUT(data);

    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    fs.writeFileSync(outPath, out, 'utf8');
    stats.converted++;
    console.log(`Converted: ${src} → ${outPath}`);
  } catch (e) {
    stats.errors++;
    console.error(`Error converting ${src}: ${e.message}`);
  }
}

// When targetFormat is 'auto', we convert only when the counterpart is missing.
async function walkAndConvert(inputPath, targetFormat, outOverride, recursive) {
  if (isDirectory(inputPath)) {
    const files = fs.readdirSync(inputPath);
    for (const f of files) {
      const full = path.join(inputPath, f);
      if (isDirectory(full)) {
        if (recursive) await walkAndConvert(full, targetFormat, outOverride, recursive);
        continue;
      }
      const ext = path.extname(full).toLowerCase();
      if (ext !== '.edl' && ext !== '.cut') continue;

      const base = path.basename(full, ext);

      if (targetFormat === 'auto') {
        // Determine counterpart
        const counterpartExt = ext === '.edl' ? '.cut' : '.edl';
        const counterpartPath = path.join(path.dirname(full), base + counterpartExt);
        const outPath = outOverride || counterpartPath;
        if (fs.existsSync(outPath)) {
          // counterpart already exists
          stats.skipped++;
          console.log(`Skipped (exists): ${outPath}`);
          continue;
        }
        const perFileTarget = counterpartExt === '.edl' ? 'edl' : 'cut';
        await convertFile(full, perFileTarget, outPath);
        continue;
      }

      const outExt = targetFormat === 'edl' ? '.edl' : '.cut';
      const outPath = outOverride || path.join(path.dirname(full), base + outExt);
      await convertFile(full, targetFormat, outPath);
    }
  } else {
    const ext = path.extname(inputPath).toLowerCase();
    if (ext !== '.edl' && ext !== '.cut') {
      console.error('Input must be a .edl or .cut file or directory');
      process.exit(2);
    }

    const base = path.basename(inputPath, ext);

    if (targetFormat === 'auto') {
      const counterpartExt = ext === '.edl' ? '.cut' : '.edl';
      const counterpartPath = path.join(path.dirname(inputPath), base + counterpartExt);
      const outPath = outOverride || counterpartPath;
      if (fs.existsSync(outPath)) {
        console.log(`Skipped (exists): ${outPath}`);
        process.exit(0);
      }
      const perFileTarget = counterpartExt === '.edl' ? 'edl' : 'cut';
      await convertFile(inputPath, perFileTarget, outPath);
      return;
    }

    const outExt = targetFormat === 'edl' ? '.edl' : '.cut';
    const outPath = outOverride || path.join(path.dirname(inputPath), base + outExt);
    await convertFile(inputPath, targetFormat, outPath);
  }
}

// Simple arg parsing
const args = process.argv.slice(2);
if (args.length === 0) { usage(); process.exit(1); }
let targetFormat = null;
let out = null;
let recursive = false;
let input = null;
let forceYes = false;
let forceNo = false;

for (let i = 0; i < args.length; i++) {
  const a = args[i];
  if (a === '--help') { usage(); process.exit(0); }
  if (a === '--to') { targetFormat = args[++i]; continue; }
  if (a === '--out') { out = args[++i]; continue; }
  if (a === '--recursive') { recursive = true; continue; }
  if (a === '--yes') { forceYes = true; continue; }
  if (a === '--no') { forceNo = true; continue; }
  if (!input) input = a;
}

if (forceYes && forceNo) {
  console.error('Cannot use both --yes and --no');
  process.exit(2);
}
if (forceYes) overwriteAll = true;
if (forceNo) overwriteAll = false;

if (!targetFormat) {
  // default to auto mode: convert only the missing counterpart
  targetFormat = 'auto';
} else if (!['edl','cut','auto'].includes(targetFormat)) {
  console.error("--to must be edl, cut, or auto"); usage(); process.exit(2);
}
if (!input) { console.error('input required'); usage(); process.exit(2); }

(async () => {
  await walkAndConvert(input, targetFormat, out, recursive);
  rl.close();
  
  // Summary
  console.log('\n=== Summary ===');
  console.log(`Converted: ${stats.converted}`);
  console.log(`Skipped:   ${stats.skipped}`);
  console.log(`Errors:    ${stats.errors}`);
})().catch(e => {
  console.error(e);
  rl.close();
  process.exit(1);
});
