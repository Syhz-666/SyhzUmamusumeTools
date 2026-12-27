// Exercise the production renderer and IPC. Only the native save dialog is stubbed.
const { app, dialog } = require('electron');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { setTimeout: pause } = require('node:timers/promises');
const { readState, emptyState } = require('../store.cjs');
const { emptyDraft } = require('../app/src/engine.mjs');
const catalog = require('../app/public/catalog.json');
const parent = path.resolve(__dirname, '../outputs/app-qa');
fs.mkdirSync(parent, { recursive: true });
const root = fs.mkdtempSync(path.join(parent, 'planner-ui-'));
process.env.SYHZ_QA_DIR = root;
process.argv.push('--qa', '--hidden-qa');
const original = emptyState();
original.selectedCharacter = '1044';
const oldPlan = emptyDraft(catalog.characters.find((c) => c.id === '1044'));
oldPlan.entries[35] = { raceId: '1012', origin: 'manual' };
original.drafts['1044:104401:ura'] = oldPlan;
fs.mkdirSync(path.join(root, 'profile'));
fs.writeFileSync(path.join(root, 'profile', 'collection-v1.json'), JSON.stringify(original));
const errors = [];
dialog.showSaveDialog = async (_window, options) => ({
  canceled: false,
  filePath: path.join(root, path.basename(options.defaultPath)),
});
dialog.showErrorBox = (title, message) => {
  console.error(title, message);
  app.exit(1);
};
setTimeout(() => {
  console.error('UI test timed out', root);
  app.exit(1);
}, 60000).unref();
app.once('browser-window-created', (_event, win) => {
  const web = win.webContents;
  web.setBackgroundThrottling(false);
  web.session.webRequest.onBeforeRequest({ urls: ['http://*/*', 'https://*/*'] }, (d, done) => {
    errors.push(d.url);
    done({ cancel: true });
  });
  web.on('console-message', (event) => {
    if (event.level === 'error') errors.push(event.message);
  });
  const evaluate = (fn, ...args) =>
    web.executeJavaScript('(' + fn.toString() + ')(...' + JSON.stringify(args) + ')');
  const until = async (condition, message) => {
    for (let i = 0; i < 150; i++) {
      if (await condition()) return;
      await pause(60);
    }
    throw new Error(message + ': ' + errors.join(', '));
  };
  const click = async (selector, text = '', index = 0) => {
    await evaluate(
      (selector, text, index) => {
        const node = [...document.querySelectorAll(selector)].filter((x) =>
          x.textContent.includes(text),
        )[index];
        if (!node || node.disabled) throw new Error('Missing/disabled: ' + selector + ' ' + text);
        node.click();
      },
      selector,
      text,
      index,
    );
    await pause(45);
  };
  const select = async (label, value) => {
    await evaluate(
      (label, value) => {
        const node = document.querySelector('select[aria-label="' + label + '"]');
        node.value = value;
        node.dispatchEvent(new Event('change', { bubbles: true }));
      },
      label,
      value,
    );
    await pause(50);
  };
  const capture = async (name) => {
    // A hidden Chromium window can initially hand back its previous compositor frame.
    await web.capturePage();
    await pause(160);
    fs.writeFileSync(path.join(root, name + '.png'), (await web.capturePage()).toPNG());
  };
  const close = () => click('.modal-title button');
  const run = async () => {
    console.log('Isolated renderer QA:', root);
    await until(
      () => evaluate(() => !!document.querySelector('.character-option')),
      'App load failed',
    );
    assert.equal(await evaluate(() => document.querySelectorAll('.character-option').length), 93);
    await click('.main-tabs button', '赛事预约');
    await click('.year-tabs button', '经典级');
    assert.match(await evaluate(() => document.querySelector('.open-plan').textContent), /0\/0/);
    await click('.calendar-container .calendar-cell', '旧预约冲突');
    assert.match(
      await evaluate(() => document.querySelector('.current-reservation').textContent),
      /宝冢纪念/,
    );
    await click('.current-reservation button', '移除旧预约');
    await click('.main-tabs button', '奖杯陈列室');
    await click('.roster-tabs button', '本次新增');
    assert.equal(await evaluate(() => document.querySelectorAll('.character-option').length), 6);
    await click('.character-option', '鸣声雷动');
    await select('育成剧本', 'uaf');
    await click('button[aria-label="点亮 皋月奖"]');
    await click('.trophy-item:has([aria-label="点亮 凯旋门奖"]) .shelf-tools button:last-child');
    assert.match(
      await evaluate(() => document.querySelector('.modal-body').textContent),
      /按剧本目标/,
    );
    await close();
    await click('.trophy-item:has([aria-label="取消点亮 皋月奖"]) .shelf-tools button:last-child');
    await click('.occurrences button', '查看目标');
    assert.match(await evaluate(() => document.querySelector('.modal-goal').textContent), /皋月奖/);
    await close();
    await click('.main-tabs button', '奖杯陈列室');
    await click('.roster-tabs button', '全部');
    await click('.character-option', '雪之美人');
    assert.equal(
      await evaluate(() => document.querySelector('[aria-label="泥地适性"]').value),
      'B',
    );
    await select('育成目标路线', '102902');
    assert.equal(
      await evaluate(() => document.querySelector('[aria-label="泥地适性"]').value),
      'A',
    );
    await select('泥地适性', 'S');
    await click('.reset-aptitudes');
    assert.equal(
      await evaluate(() => document.querySelector('[aria-label="泥地适性"]').value),
      'A',
    );
    await click('.roster-tabs button', '本次新增');
    await click('.character-option', '生野狄杜斯');
    await click('.main-tabs button', '赛事预约');
    await click('.year-tabs button', '高级');
    await click('.calendar-container .calendar-cell', '', 23);
    const goal = await evaluate(() => document.querySelector('.modal-body').textContent);
    assert.match(goal, /参加 中山大奖赛/);
    assert.match(goal, /SHOW DOWN/);
    await close();
    await click('.character-option', '高尚骏逸');
    await click('.year-tabs button', '初级');
    await click('.calendar-container .calendar-cell', '', 23);
    const deadline = await evaluate(() => document.querySelector('.modal-body').textContent);
    assert.match(deadline, /3000名粉丝/);
    assert.match(deadline, /TEST STAGE/);
    await click('.race-option', '希望锦标赛');
    await click('.open-plan');
    await click('.plan-row input');
    assert.match(
      await evaluate(() => document.querySelector('.plan-summary').textContent),
      /已设置 1 \/ 1/,
    );
    await close();
    await click('.schedule-panel .panel-footer .primary');
    await click('.modal-preview .dialog-actions .primary');
    await click('.year-tabs button', '高级');
    await until(
      () => evaluate(() => document.querySelector('.save-state').textContent.includes('已保存')),
      'Write failed',
    );
    await click('[aria-label="关闭提示"]');
    await evaluate(() => {
      const pane = document.querySelector('.calendar-container');
      pane.scrollTop = pane.scrollHeight;
    });
    await capture('schedule');
    await click('.open-plan');
    await capture('plan');
    await click('.modal-plan .dialog-actions .primary');
    await close();
    await click('.export-buttons button', '导出文字');
    await click('.export-buttons button', '导出图片');
    await until(
      () =>
        evaluate(() =>
          document.querySelector('.toast')?.textContent.includes('三年赛程图片已导出'),
        ),
      'PNG export failed',
    );
    const txt = (name) => fs.readFileSync(path.join(root, name + '.txt'), 'utf8');
    assert.match(txt('我的参赛计划'), /\[✓\] 初级 12月后半  G1 希望锦标赛/);
    assert.doesNotMatch(txt('我的参赛计划'), /宝冢纪念|全国杯|TEST STAGE/);
    assert.match(txt('优俊赛程'), /宝冢纪念/);
    assert.match(txt('优俊赛程'), /SHOW DOWN/);
    assert.equal(fs.readFileSync(path.join(root, '优俊赛程.png')).subarray(1, 4).toString(), 'PNG');
    win.setContentSize(1040, 720);
    await pause(200);
    assert.ok(
      await evaluate(() => {
        const footer = document.querySelector('.schedule-panel .panel-footer');
        const button = document.querySelector('.open-plan').getBoundingClientRect();
        const toast = document.querySelector('.toast').getBoundingClientRect();
        return (
          button.top > toast.bottom &&
          footer.scrollWidth <= footer.clientWidth &&
          document.documentElement.scrollWidth <= innerWidth
        );
      }),
    );
    await click('[aria-label="关闭提示"]');
    await capture('compact');
    await click('.year-tabs button', '初级');
    await click('.calendar-container .calendar-cell', '', 23);
    await click('.race-option', '希望锦标赛');
    await click('.open-plan');
    assert.equal(
      await evaluate(() => document.querySelector('[aria-label*="希望锦标赛"]').checked),
      true,
    );
    await close();
    await click('.calendar-container .calendar-cell', '', 23);
    await click('.race-option', '全国初级优俊');
    await click('.open-plan');
    assert.equal(
      await evaluate(() => document.querySelector('[aria-label*="全国初级优俊"]').checked),
      false,
    );
    await click('.plan-row [aria-label*="全国初级优俊"]');
    await close();
    await click('.main-tabs button', '奖杯陈列室');
    await click('.grade-tabs button', '', 2);
    await evaluate(() => {
      const card = [...document.querySelectorAll('.trophy-item')].find((x) =>
        x.textContent.includes('朱鹭夏季冲刺赛'),
      );
      card.querySelector('.shelf-tools button:last-child').click();
    });
    await until(
      () => evaluate(() => !!document.querySelector('.modal-race')),
      'Race details missing',
    );
    assert.match(
      await evaluate(() => document.querySelector('.modal-body').textContent),
      /1000m · 直线/,
    );
    assert.doesNotMatch(
      await evaluate(() => document.querySelector('.modal-body').textContent),
      /直线回转/,
    );
    await close();
    await click('.character-option', '鸣声雷动');
    await click('.grade-tabs button', '', 0);
    await capture('collection');
    await until(
      () => evaluate(() => document.querySelector('.save-state').textContent.includes('已保存')),
      'Write failed',
    );
    const { state } = await readState(path.join(root, 'profile', 'collection-v1.json'), catalog);
    assert.equal(state.selectedScenario, 'uaf');
    assert.deepEqual(state.drafts['1044:104401:ura'].entries, {});
    assert.deepEqual(state.progress, { 1108: ['1005'] });
    assert.equal(state.drafts['1089:108901:uaf'].entries[23].inGame, true);
    assert.equal(state.drafts['1089:108901:uaf'].entries[23].raceId, '1108');
    assert.deepEqual(errors, []);
    console.log('Renderer OK: roster, aptitudes, U.A.F., plan, exports, saved progress, offline.');
  };
  web.once('did-finish-load', () =>
    run()
      .then(() => win.close())
      .catch((error) => {
        console.error(error, errors);
        app.exit(1);
      }),
  );
});
require('../main.cjs');
