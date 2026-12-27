import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { createRequire } from 'node:module';
import {
  context,
  defaultAptitudes,
  emptyDraft,
  planSuggestions,
  slotOf,
  blockReason,
  available,
  scheduleEntries,
  createsStreak,
  isCamp,
  scenarios,
  reservations,
  exportReservations,
  exportText,
  warnings,
} from '../app/src/engine.mjs';
const require = createRequire(import.meta.url);
const {
  validateState,
  writeAtomic,
  readState,
  emptyState,
  loadOrMigrate,
} = require('../store.cjs');
const catalog = JSON.parse(
  await fs.readFile(new URL('../app/public/catalog.json', import.meta.url), 'utf8'),
);
const qaRoot = path.resolve('outputs/app-qa');
const character = (id) => catalog.characters.find((c) => c.id === id);
const setup = (id = '1001', scenario = 'ura') => {
  const c = character(id),
    r = catalog.routes.find((r) => r.characterId === id),
    draft = emptyDraft(c);
  return { c, route: r, draft, ctx: context(catalog, r.id, scenario, draft) };
};
test('国服 2.6.0 快照覆盖 93 位马娘、159 条路线、155 座奖杯和 216 个赛期', async () => {
  assert.equal(catalog.asOf, '2026-12-27');
  assert.equal(catalog.gameVersion, '2.6.0');
  assert.equal(catalog.characters.length, 93);
  assert.equal(catalog.routes.length, 159);
  assert.equal(new Set(catalog.routes.map((r) => r.id)).size, 159);
  assert.equal(catalog.races.length, 155);
  assert.deepEqual(
    ['G1', 'G2', 'G3'].map((g) => catalog.races.filter((r) => r.grade === g).length),
    [35, 44, 76],
  );
  assert.equal(
    catalog.races.reduce((s, r) => s + r.periods.length, 0),
    216,
  );
  assert.equal(new Set(catalog.characters.map((c) => c.id)).size, 93);
  assert.equal(catalog.coverage.assets, 400);
  assert.equal(catalog.coverage.routes, catalog.routes.length);
  assert.equal(catalog.coverage.failedAssets.length, 0);
  assert.equal(catalog.coverage.failedRoutes.length, 0);
  for (const c of catalog.characters) {
    assert.ok(catalog.routes.some((r) => r.characterId === c.id && r.id === c.card_id));
    assert.ok(c.release_date <= catalog.asOf);
    const file = await fs.readFile(new URL('../app/public/' + c.portrait, import.meta.url));
    assert.equal(file.subarray(1, 4).toString(), 'PNG');
  }
  for (const r of catalog.routes) {
    assert.ok(r.goals.length >= 5);
    assert.equal(r.goals[0].slot, 11);
    assert.equal(r.goals[0].kind, 'debut');
    assert.equal(new Set(r.goals.map((g) => g.slot)).size, r.goals.length, r.name);
  }
  for (const r of catalog.races) {
    await fs.access(new URL('../app/public/' + r.trophy.replace('./', ''), import.meta.url));
    if (r.banner)
      await fs.access(new URL('../app/public/' + r.banner.replace('./', ''), import.meta.url));
  }
});
test('新增 6 名国服角色，另 4 条换装路线共享角色编号和奖杯', () => {
  assert.equal(catalog.updatedAfter, '2026-11-02');
  assert.deepEqual(
    catalog.characters
      .filter((c) => c.release_date > catalog.updatedAfter)
      .map((c) => [c.id, c.name, c.rarity, c.release_date]),
    [
      ['1054', '微光飞驹', 2, '2026-12-13'],
      ['1063', '生野狄杜斯', 2, '2026-12-23'],
      ['1088', '里见皇冠', 3, '2026-11-05'],
      ['1089', '高尚骏逸', 3, '2026-11-14'],
      ['1091', '维普露斯', 3, '2026-12-02'],
      ['1108', '鸣声雷动', 3, '2026-12-23'],
    ],
  );
  assert.match(character('1108').alias, /大鸣大放/);
  assert.match(character('1091').alias, /强击/);
  for (const id of ['106803', '106003', '102902', '102502']) {
    const route = catalog.routes.find((r) => r.id === id);
    assert.equal(route.characterId, id.slice(0, 4));
    assert.deepEqual(route.goals, setup(route.characterId).route.goals);
  }
});
test('新角色的全部固定赛事与累计目标对应正确，生野狄杜斯保留最后两场', () => {
  const races = {
    1054: '30/2013 41/1013 45/1018 51/1001 53/1002 58/1011 64/2021 65/1013 69/1018',
    1063: '22/1021 30/1004 31/2015 33/1009 43/1014 53/1003 55/1006 58/1011 59/1012 65/2025 68/1017 69/1018 71/1023',
    1088: '21/3064 28/2006 30/1005 33/1010 50/2004 53/1003 59/1012 67/1016 69/1019',
    1089: '53/2009 55/1006 59/1012 66/2027 69/1019',
    1091: '30/1004 33/1009 40/3054 43/1014 51/2005 56/1008 59/1012 69/1019',
    1108: '26/3012 30/1005 33/1010 43/1015 51/2005 53/1003 59/1012 67/1016 69/1019',
  };
  for (const [id, expected] of Object.entries(races)) {
    const { ctx } = setup(id);
    const actual = Object.values(ctx.fixed)
      .filter((g) => g.kind === 'race')
      .map((g) => `${g.slot}/${g.raceId}`)
      .join(' ');
    assert.equal(actual, expected, character(id).name);
  }
  const ikuno = setup('1063');
  assert.equal(ikuno.route.goals.length, 14);
  assert.match(ikuno.ctx.fixed[69].title, /获得第1名/);
  assert.match(ikuno.ctx.fixed[71].title, /参加 中山大奖赛/);
  assert.match(setup('1108').ctx.fixed[43].title, /参加 菊花奖/);
  assert.match(setup('1054').ctx.fixed[51].title, /参加 二月/);
  assert.deepEqual(
    setup('1054').ctx.deadlines.map((g) => g.slot),
    [24],
  );
  assert.deepEqual(
    setup('1091').ctx.deadlines.map((g) => g.slot),
    [29],
  );
  const cheval = setup('1089');
  assert.deepEqual(
    cheval.ctx.deadlines.map((g) => g.slot),
    [23, 46],
  );
  assert.match(cheval.ctx.deadlines[1].title, /G3 及以上赛事中3次进入前3/);
  assert.ok(available(catalog, 46, cheval.ctx).length);
});
test('新建方案按衣装初始化适性，保留旧方案中手动调整的适性', () => {
  const c = character('1029'),
    special = catalog.routes.find((r) => r.id === '102902');
  assert.equal(emptyDraft(c).aptitudes.dirt, 'B');
  assert.equal(emptyDraft(c, special).aptitudes.dirt, 'A');
  const draft = emptyDraft(c, special);
  draft.aptitudes.dirt = 'S';
  const state = emptyState();
  state.progress[c.id] = ['1106'];
  state.drafts['1029:102902:uaf'] = draft;
  state.drafts['1029:102901:uaf'] = emptyDraft(c);
  state.routeSelections[c.id] = '102902';
  assert.deepEqual(validateState(state, catalog), state);
  assert.equal(defaultAptitudes(c, special).dirt, 'A');
  const teio = catalog.routes.find((r) => r.id === '100303');
  assert.equal(defaultAptitudes(character('1003'), teio).long, 'A');
});
test('解析保留末项目标，并补回醒目飞鹰的累计胜场期限', () => {
  const s = setup();
  assert.equal(s.ctx.fixed[71].raceId, '1023');
  const f = setup('1046');
  assert.ok(f.ctx.deadlines.some((g) => g.slot === 24 && g.title.includes('Pre-OP')));
  assert.equal(f.ctx.fixed[11].kind, 'debut');
  assert.equal(f.ctx.fixed[24], undefined);
});
test('所有已关联的固定目标都有真实举办日期', () => {
  for (const route of catalog.routes)
    for (const g of route.goals)
      for (const id of g.raceIds) {
        const r = catalog.races.find((r) => r.id === id);
        assert.ok(r, `${route.id}: missing ${id}`);
        assert.ok(
          r.periods.some((p) => slotOf(p) === g.slot),
          `${route.name} ${g.title} -> ${r.name} slot ${g.slot}`,
        );
      }
});
test('粉丝期限不占格；固定比赛不可被普通预约覆盖', () => {
  const s = setup('1006');
  const g = s.ctx.deadlines[0];
  assert.ok(g);
  assert.equal(s.ctx.fixed[g.slot], undefined);
  const r = catalog.races.find((r) => r.periods.some((p) => slotOf(p) === 33));
  assert.equal(blockReason(33, r, setup().ctx), '该回合为固定育成目标');
});
test('青春杯回合后赛事、巅峰目标替换、女神年末赛和凯旋门远征', () => {
  const a = setup('1001', 'aoharu');
  assert.ok(a.ctx.events[23]);
  assert.equal(a.ctx.fixed[23], undefined);
  assert.ok(available(catalog, 23, a.ctx).length);
  const m = setup('1001', 'climax');
  assert.equal(m.ctx.fixed[33], undefined);
  assert.match(m.ctx.deadlines[0].title, /60 成绩/);
  assert.equal(setup('1052', 'climax').ctx.deadlines[0].title, '初级年末：获得 30 成绩点数');
  const gm = setup('1001', 'masters');
  assert.ok(gm.ctx.events[23]);
  assert.equal(gm.ctx.fixed[23], undefined);
  const l = setup('1001', 'larc');
  assert.equal(l.ctx.fixed[33].raceId, '1010');
  assert.equal(l.ctx.fixed[66].raceId, '1201');
  assert.equal(l.ctx.end, 66);
  assert.ok(l.ctx.deadlines.some((g) => g.slot === 53 && g.title.includes('支持者')));
  assert.equal(available(catalog, 36, l.ctx).length, 0);
  assert.equal(available(catalog, 67, l.ctx).length, 0);
});
test('U.A.F. 五场大会沿用个人目标，保留分支、普通预约和达成期限', () => {
  assert.equal(scenarios.length, 7);
  const uaf = setup('1089', 'uaf');
  assert.equal(uaf.ctx.end, 71);
  assert.deepEqual(uaf.ctx.fixed, setup('1089').ctx.fixed);
  assert.deepEqual(uaf.ctx.deadlines, setup('1089').ctx.deadlines);
  assert.deepEqual(Object.keys(uaf.ctx.events).map(Number), [23, 35, 47, 59, 71]);
  const all = exportText(catalog, uaf.c, uaf.ctx, uaf.draft);
  [23, 35, 47, 59, 71].forEach((slot, i) => {
    const [event] = uaf.ctx.events[slot];
    assert.match(event, /U\.A\.F\..*12 项/);
    assert.ok(event.includes(`Lv.${(i + 1) * 10}`));
    assert.ok(all.includes(event));
  });
  const hope = catalog.races.find((r) => r.id === '1024');
  assert.equal(blockReason(23, hope, uaf.ctx), '');
  uaf.draft.targetIds = ['1024', '1012'];
  const p = planSuggestions(catalog, [], uaf.ctx, uaf.draft);
  assert.deepEqual(p.additions, [{ slot: 23, raceId: '1024' }]);
  assert.deepEqual(p.covered, ['1012']);
  assert.equal(available(catalog, 59, uaf.ctx).length, 0);
  assert.equal(
    blockReason(
      42,
      catalog.races.find((r) => r.id === '1201'),
      uaf.ctx,
    ),
    '仅凯旋门计划开放',
  );
  const fuji = setup('1005', 'uaf');
  fuji.draft.branchChoices[33] = '1010';
  assert.equal(context(catalog, fuji.route.id, 'uaf', fuji.draft).fixed[33].raceId, '1010');
});
test('个人剧情限制仅影响保留角色目标的剧本，不计入连战，也不阻止回合后大会', () => {
  for (const [id, slot] of [
    ['1044', 35],
    ['1065', 65],
    ['1078', 43],
    ['1084', 34],
    ['1084', 35],
    ['1104', 45],
  ]) {
    for (const scenario of ['ura', 'aoharu', 'live', 'masters', 'uaf']) {
      const { ctx, draft } = setup(id, scenario);
      assert.equal(ctx.fixed[slot].kind, 'restricted');
      assert.deepEqual(available(catalog, slot, ctx), []);
      assert.equal(scheduleEntries(ctx, draft)[slot].racing, false);
    }
    assert.ok(available(catalog, slot, setup(id, 'climax').ctx).length);
    assert.notEqual(setup(id, 'larc').ctx.fixed[slot]?.kind, 'restricted');
  }
  const s = setup('1084', 'uaf');
  assert.match(s.ctx.events[35][0], /TRIALS 1st/);
  assert.equal(createsStreak(36, scheduleEntries(s.ctx, s.draft)), false);
});
test('老方案遇到新增剧情限制保留原记录，过滤冲突，不放宽日期和剧本校验', () => {
  const state = emptyState(),
    s = setup('1044');
  s.draft.entries[35] = { raceId: '1012', origin: 'manual' };
  state.drafts['1044:104401:ura'] = s.draft;
  state.progress['1002'] = catalog.races.slice(3, 39).map((r) => r.id);
  assert.deepEqual(validateState(state, catalog), state);
  assert.deepEqual(reservations(catalog, s.ctx, s.draft), []);
  assert.match(warnings(s.ctx, s.draft)[0], /旧预约/);
  assert.doesNotMatch(exportReservations(catalog, s.c, s.ctx, s.draft), /宝冢纪念/);
  assert.doesNotMatch(exportText(catalog, s.c, s.ctx, s.draft), /经典级 6月后半  \[预约\]/);
  assert.equal(scheduleEntries(s.ctx, s.draft)[35].raceId, undefined);
  s.draft.entries[35].raceId = '1001';
  assert.throws(() => validateState(state, catalog), /日期/);
  s.draft.entries[35].raceId = '1012';
  state.drafts['1044:104401:uaf'] = s.draft;
  assert.throws(() => validateState(state, catalog), /日期/);
});
test('我的参赛计划只列已采纳预约，按日期导出，旧记录和勾选进度可同时恢复', async () => {
  const s = setup('1089', 'uaf');
  s.draft.entries[71] = { raceId: '1023', origin: 'manual', inGame: true };
  s.draft.entries[23] = { raceId: '1024', origin: 'suggested' };
  const state = emptyState();
  state.selectedCharacter = '1089';
  state.selectedScenario = 'uaf';
  state.progress['1002'] = catalog.races.slice(3, 39).map((r) => r.id);
  state.drafts['1089:108901:uaf'] = s.draft;
  const old = setup('1002', 'larc');
  old.draft.entries[23] = { raceId: '1024', origin: 'manual' };
  state.drafts['1002:100201:larc'] = old.draft;
  await fs.mkdir(qaRoot, { recursive: true });
  const file = path.join(await fs.mkdtemp(path.join(qaRoot, 'uaf-')), 'collection-v1.json');
  await writeAtomic(file, validateState(state, catalog), catalog);
  const saved = (await readState(file, catalog)).state;
  assert.deepEqual(saved, state);
  const plan = reservations(catalog, s.ctx, saved.drafts['1089:108901:uaf']);
  assert.deepEqual(
    plan.map(({ slot, inGame }) => [slot, inGame]),
    [
      [23, false],
      [71, true],
    ],
  );
  const report = exportReservations(catalog, s.c, s.ctx, s.draft);
  assert.match(report, /\[ \] 初级 12月后半  G1 希望锦标赛/);
  assert.match(report, /\[✓\] 高级 12月后半  G1 中山大奖赛/);
  assert.doesNotMatch(report, /全国杯|宝冢纪念|达成期限|TEST STAGE/);
  assert.equal(saved.progress['1089'], undefined);
  state.drafts['1089:108901:uaf'].entries[71].inGame = 'yes';
  assert.throws(() => validateState(state, catalog), /预约记录无效/);
  delete state.drafts['1089:108901:uaf'].entries[71].inGame;
  state.drafts['1089:108901:unknown'] = s.draft;
  assert.throws(() => validateState(state, catalog), /预约方案标识无效/);
});
test('建议预览不修改存档，保留手动选择；确认预约不点亮奖杯', () => {
  const s = setup();
  const first = available(catalog, 24, s.ctx)[0];
  s.draft.entries[24] = { raceId: first.id, origin: 'manual' };
  const snapshot = JSON.stringify(s.draft),
    obtained = ['1001'];
  const p = planSuggestions(catalog, obtained, s.ctx, s.draft);
  assert.equal(JSON.stringify(s.draft), snapshot);
  assert.deepEqual(obtained, ['1001']);
  assert.ok(p.additions.every((a) => a.slot !== 24 && a.raceId !== '1001'));
});
test('仅规划所选未获得目标；默认至少 B 适性；未安排给出原因', () => {
  const s = setup();
  s.draft.targetIds = ['1001'];
  const p = planSuggestions(catalog, [], s.ctx, s.draft);
  assert.equal(p.additions.length, 0);
  assert.equal(p.skipped.length, 1);
  assert.match(p.skipped[0].reason, /适性/);
  const q = planSuggestions(catalog, ['1001'], s.ctx, s.draft);
  assert.equal(q.additions.length + q.covered.length + q.skipped.length, 0);
});
test('全部 159 条路线 × 七剧本：建议日期合法，不覆盖目标，避暑期，不新增三连战', () => {
  for (const route of catalog.routes)
    for (const sc of scenarios) {
      const c = character(route.characterId),
        draft = emptyDraft(c, route),
        s = { draft, ctx: context(catalog, route.id, sc.id, draft) },
        p = planSuggestions(catalog, [], s.ctx, s.draft),
        entries = scheduleEntries(s.ctx, s.draft);
      for (const a of p.additions) {
        const r = catalog.races.find((r) => r.id === a.raceId);
        assert.equal(blockReason(a.slot, r, s.ctx), '');
        assert.equal(entries[a.slot], undefined);
        assert.equal(isCamp(a.slot), false);
        assert.equal(createsStreak(a.slot, entries), false, `${c.name} ${sc.id} ${a.slot}`);
        entries[a.slot] = { raceId: r.id };
      }
      assert.equal(new Set(p.additions.map((a) => a.slot)).size, p.additions.length);
    }
});
test('跨年连续参赛与强制休息正确区分', () => {
  assert.equal(createsStreak(24, { 22: {}, 23: {} }), true);
  assert.equal(createsStreak(24, { 22: { racing: false }, 23: {} }), false);
  const ks = setup('1093');
  assert.equal(ks.ctx.fixed[41].kind, 'rest');
  assert.equal(ks.ctx.fixed[41].raceId, undefined);
  assert.equal(ks.ctx.fixed[65].raceId, '1013');
});
test('大和赤骥目标分支按选择切换，共享奖杯无需分角色', () => {
  const s = setup('1009');
  assert.equal(s.ctx.fixed[33].raceIds.length, 2);
  s.draft.branchChoices[33] = '1010';
  assert.equal(context(catalog, s.route.id, 'ura', s.draft).fixed[33].raceId, '1010');
});
test('跨日期与联动目标分支正确释放原回合；剧情取消赛不会贡献奖杯', () => {
  const fuji = setup('1005');
  assert.equal(fuji.ctx.fixed[32].raceId, '1007');
  assert.equal(fuji.ctx.fixed[45].raceId, '1018');
  assert.equal(fuji.ctx.fixed[33], undefined);
  fuji.draft.branchChoices[33] = '1010';
  const classic = context(catalog, fuji.route.id, 'ura', fuji.draft);
  assert.equal(classic.fixed[33].raceId, '1010');
  assert.equal(classic.fixed[43].raceId, '1015');
  assert.equal(classic.fixed[32], undefined);
  assert.equal(classic.fixed[45], undefined);
  const fine = setup('1022');
  fine.draft.branchChoices[71] = '1016';
  const moved = context(catalog, fine.route.id, 'ura', fine.draft);
  assert.equal(moved.fixed[67].raceId, '1016');
  assert.equal(moved.fixed[71], undefined);
  const tann = setup('1062');
  assert.equal(tann.ctx.fixed[69].kind, 'rest');
  assert.equal(tann.ctx.fixed[69].raceId, undefined);
  for (const r of catalog.routes)
    for (const b of r.branches || [])
      for (const o of b.options) {
        const d = emptyDraft(character(r.characterId));
        d.branchChoices[b.key] = o.id;
        const cx = context(catalog, r.id, 'ura', d);
        for (const g of o.goals) {
          assert.equal(cx.fixed[g.slot].raceId, g.raceIds[0]);
          const rr = catalog.races.find((rr) => rr.id === g.raceIds[0]);
          assert.ok(rr.periods.some((p) => slotOf(p) === g.slot));
        }
      }
});
test('存档校验隔离角色和剧本，拒绝损坏版本、未知赛事、超界日期', () => {
  const s = setup(),
    a = emptyState();
  a.progress = { 1001: ['1001'], 1002: [] };
  a.drafts['1001:100101:ura'] = s.draft;
  assert.deepEqual(validateState(a, catalog).progress, a.progress);
  assert.equal(validateState(a, catalog).drafts['1001:100101:larc'], undefined);
  for (const mutate of [
    (b) => (b.version = 99),
    (b) => (b.progress['1001'] = ['bogus']),
    (b) => (b.drafts['1001:100101:ura'].entries[72] = { raceId: '1001', origin: 'manual' }),
    (b) => (b.drafts['1001:100101:ura'].entries[33] = { raceId: '1010', origin: 'manual' }),
    (b) => (b.drafts['1001:100101:ura'].entries[24] = { raceId: '1010', origin: 'manual' }),
    (b) => (b.drafts['1001:100101:ura'].branchChoices[12] = '1001'),
    (b) => (b.drafts['1001:100101:ura'].aptitudes.turf = 'Q'),
  ]) {
    const b = structuredClone(a);
    mutate(b);
    assert.throws(() => validateState(b, catalog));
  }
});
test('原子存档、上一份自动备份及损坏文件恢复', async () => {
  await fs.mkdir(qaRoot, { recursive: true });
  const dir = await fs.mkdtemp(path.join(qaRoot, 'store-test-')),
    file = path.join(dir, 'collection.json');
  const a = emptyState();
  await writeAtomic(file, a);
  const b = structuredClone(a);
  b.progress['1001'] = ['1001'];
  await writeAtomic(file, b);
  assert.deepEqual((await readState(file, catalog)).state.progress, b.progress);
  await fs.writeFile(file, 'broken');
  const restored = await readState(file, catalog);
  assert.equal(restored.recovered, true);
  assert.deepEqual(restored.state.progress, a.progress);
  await writeAtomic(file, b, catalog);
  assert.deepEqual(JSON.parse(await fs.readFile(file + '.bak', 'utf8')).progress, a.progress);
  assert.deepEqual((await readState(file, catalog)).state.progress, b.progress);
});
test('奖杯使用游戏显示顺序，保留泥地倒序与升格赛事的原位置', () => {
  assert.equal(new Set(catalog.races.map((r) => r.trophyOrder)).size, 155);
  assert.deepEqual(
    catalog.races.slice(24, 30).map((r) => r.id),
    ['1106', '1105', '1104', '1103', '1102', '1101'],
  );
  const g2 = catalog.races.filter((r) => r.grade === 'G2');
  assert.deepEqual(
    g2.slice(0, 7).map((r) => r.id),
    ['2001', '2002', '2003', '2004', '2005', '3018', '2006'],
  );
  assert.ok(g2.findIndex((r) => r.id === '3058') < g2.findIndex((r) => r.id === '2029'));
  const g3 = catalog.races.filter((r) => r.grade === 'G3');
  assert.ok(g3.findIndex((r) => r.id === '4050') < g3.findIndex((r) => r.id === '3030'));
});
test('更名迁移保留进度、原文件及角色选择，已有新版存档优先', async () => {
  await fs.mkdir(qaRoot, { recursive: true });
  const dir = await fs.mkdtemp(path.join(qaRoot, 'migrate-test-'));
  const oldFile = path.join(dir, 'old/collection-v1.json');
  const newFile = path.join(dir, 'new/collection-v1.json');
  const state = emptyState();
  state.selectedCharacter = '1002';
  state.progress['1002'] = ['1001', '1106'];
  await writeAtomic(oldFile, state, catalog);
  const migrated = await loadOrMigrate(newFile, [oldFile], catalog);
  assert.equal(migrated.migratedFrom, oldFile);
  assert.deepEqual(migrated.state, state);
  assert.deepEqual((await readState(oldFile, catalog)).state, state);
  const current = emptyState();
  current.progress['1001'] = ['1002'];
  await writeAtomic(newFile, current, catalog);
  assert.deepEqual((await loadOrMigrate(newFile, [oldFile], catalog)).state, current);
  await fs.writeFile(newFile, 'corrupt');
  await fs.writeFile(newFile + '.bak', 'corrupt');
  await assert.rejects(loadOrMigrate(newFile, [oldFile], catalog));
});
test('文字导出包括完整三年、目标期限、普通预约和回合后活动', () => {
  const s = setup('1001', 'aoharu');
  s.draft.entries[24] = { raceId: available(catalog, 24, s.ctx)[0].id, origin: 'manual' };
  const t = exportText(catalog, s.c, s.ctx, s.draft);
  assert.match(t, /特别周/);
  assert.match(t, /高级 12月后半/);
  assert.match(t, /预约/);
  assert.match(t, /青春杯团队赛/);
});
