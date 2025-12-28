const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');
const os = require('os');

function mkd(tmp) {
  fs.mkdirSync(tmp, { recursive: true });
  return tmp;
}

function copyExample(exampleName, destDir) {
  const src = path.join(__dirname, '..', 'examples', exampleName);
  const dest = path.join(destDir, exampleName);
  fs.copyFileSync(src, dest);
  return dest;
}

async function run() {
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'csc-integ-'));
  const m1 = mkd(path.join(tmpRoot, 'm1'));
  const m2 = mkd(path.join(tmpRoot, 'm2'));
  const logDir = mkd(path.join(tmpRoot, 'logs'));

  // Copy an example .edl and .cut into separate folders
  copyExample('The Santa Clause 2025_12_08_03_00_00.edl', m1);
  copyExample('Step_Brothers_2025.11.30.cut', m2);

  // Build env for running the entrypoint script
  const env = Object.assign({}, process.env, {
    LOG_DIR: logDir,
    INPUT_DIRS: `${m1},${m2}`,
    CONVERT_TO: 'auto',
    AUTO_OVERWRITE: 'true',
    RECURSIVE: 'true',
    DRY_RUN: 'false',
    CONVERT_BIN: './bin/convert.js'
  });

  console.log('Integration test: running entrypoint with:', { m1, m2, logDir });

  // Run entrypoint once
  const cmd = `bash ./docker-entrypoint.sh once`;
  try {
    execSync(cmd, { env, stdio: 'inherit', cwd: path.join(__dirname, '..') });
  } catch (e) {
    console.error('Entry point failed:', e.message);
    process.exit(2);
  }

  // Verify outputs: each folder should now have the counterpart file
  const expectedM1 = path.join(m1, 'The Santa Clause 2025_12_08_03_00_00.cut');
  const expectedM2 = path.join(m2, 'Step_Brothers_2025.11.30.edl');

  if (!fs.existsSync(expectedM1)) {
    console.error('Missing expected output in m1:', expectedM1);
    process.exit(3);
  }
  if (!fs.existsSync(expectedM2)) {
    console.error('Missing expected output in m2:', expectedM2);
    process.exit(4);
  }

  console.log('Integration test: success — outputs created');

  // Cleanup
  try {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  } catch (e) { /* ignore */ }
}

run().catch(err => {
  console.error('Integration test failed:', err);
  process.exit(1);
});
