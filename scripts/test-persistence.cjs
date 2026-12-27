// A real Electron restart test using disposable, explicitly isolated data.
const fs = require('node:fs/promises');
const path = require('node:path');
const { spawn } = require('node:child_process');
const assert = require('node:assert/strict');
const { emptyState, writeAtomic, readState } = require('../store.cjs');
const { emptyDraft } = require('../app/src/engine.mjs');
const catalog = require('../app/public/catalog.json');
const root = path.resolve(__dirname, '..');
const packaged = process.argv[2];
async function run(executable, args, qaRoot, count) {
  await new Promise((resolve, reject) => {
    const child = spawn(executable, args, {
      cwd: root,
      windowsHide: true,
      env: { ...process.env, SYHZ_QA_DIR: qaRoot, SYHZ_EXPECT_TROPHIES: String(count) },
    });
    const timer = setTimeout(() => {
      child.kill();
      reject(new Error('Persistence test timed out'));
    }, 60000);
    let output = '';
    child.stdout.on('data', (chunk) => {
      output += chunk;
    });
    child.stderr.on('data', (chunk) => {
      output += chunk;
    });
    child.on('error', (error) => {
      clearTimeout(timer);
      reject(error);
    });
    child.on('close', (code) => {
      clearTimeout(timer);
      if (output.trim()) console.log(output.trim());
      if (code !== 0) reject(new Error(`Electron exited ${code}`));
      else resolve();
    });
  });
}
async function testPersistence() {
  const qaParent = path.join(root, 'outputs', 'app-qa');
  await fs.mkdir(qaParent, { recursive: true });
  const qaRoot = await fs.mkdtemp(path.join(qaParent, 'restart-test-'));
  const file = path.join(qaRoot, 'profile/collection-v1.json');
  const state = emptyState();
  state.selectedCharacter = '1002';
  state.selectedScenario = 'larc';
  state.progress['1002'] = catalog.races.slice(3, 39).map((r) => r.id);
  // v1.0 drafts have no inGame field. A new plan must coexist with that original data.
  const oldDraft = emptyDraft(catalog.characters.find((c) => c.id === '1002'));
  oldDraft.entries[23] = { raceId: '1024', origin: 'manual' };
  oldDraft.aptitudes.long = 'S';
  state.drafts['1002:100201:larc'] = oldDraft;
  await writeAtomic(file, state, catalog);
  const executable = packaged ? path.resolve(packaged) : require('electron');
  const prefix = packaged ? [] : ['.'];
  await run(executable, [...prefix, '--smoke-test', '--persistence-exercise'], qaRoot, 36);
  const afterClose = (await readState(file, catalog)).state;
  if (afterClose.progress['1002'].length !== 37)
    throw new Error('Last click was not saved before exit');
  assert.deepEqual(afterClose.drafts, state.drafts);
  console.log('First close: 37 trophies persisted');
  await run(executable, [...prefix, '--smoke-test'], qaRoot, 37);
  console.log('Restart: UI restored 37 trophies without importing. Profile:', qaRoot);
  const newDraft = emptyDraft(catalog.characters.find((c) => c.id === '1108'));
  newDraft.entries[23] = { raceId: '1024', origin: 'manual', inGame: true };
  afterClose.selectedCharacter = '1108';
  afterClose.selectedScenario = 'uaf';
  afterClose.drafts['1108:110801:uaf'] = newDraft;
  await writeAtomic(file, afterClose, catalog);
  await run(executable, [...prefix, '--smoke-test', '--persistence-exercise'], qaRoot, 0);
  await run(executable, [...prefix, '--smoke-test'], qaRoot, 1);
  const restored = (await readState(file, catalog)).state;
  assert.deepEqual(restored.drafts, afterClose.drafts);
  assert.deepEqual(restored.progress['1002'], afterClose.progress['1002']);
  assert.equal(restored.selectedScenario, 'uaf');
  assert.equal(restored.progress['1108'].length, 1);
  console.log('Restart: U.A.F. plan, checked race, new trophy, and previous save all intact.');
}
testPersistence().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
