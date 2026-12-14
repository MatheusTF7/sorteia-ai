import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import ts from 'typescript';
import { compileScript, parse } from '@vue/compiler-sfc';
import { createRenderer, nextTick } from 'vue';

const sourceUrl = (code) => `data:text/javascript;base64,${Buffer.from(code).toString('base64')}`;
function transpile(source, imports = {}) {
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
  });
  return sourceUrl(
    outputText.replace(/from ['"]([^'"]+)['"]/g, (original, specifier) =>
      imports[specifier] ? `from ${JSON.stringify(imports[specifier])}` : original,
    ),
  );
}
async function moduleUrl(path, imports = {}) {
  return transpile(await readFile(new URL(path, import.meta.url), 'utf8'), imports);
}
const utilityUrl = await moduleUrl('../src/utils/team-table.ts', {
  './random': await moduleUrl('../src/utils/random.ts'),
});
const { drawTableSeats, getStarterCandidates } = await import(utilityUrl);
const teams = [['Ana', 'Bruno'], ['Caio', 'Dora'], ['Eva', 'Fábio'], ['Gabi']];

function seededRandom(seed) {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
}

test('seats only the opening pairs, with partners opposite, without changing the teams', () => {
  const original = structuredClone(teams);
  const layouts = new Set();
  for (let seed = 1; seed <= 100; seed++) {
    const seats = drawTableSeats(teams, seededRandom(seed));
    assert.equal(seats.length, 4);
    assert.deepEqual(seats.map((seat) => seat.member).sort(), teams.slice(0, 2).flat().sort());
    seats.forEach((seat, index) => {
      assert.ok(teams[seat.teamIndex].includes(seat.member));
      assert.equal(seat.teamIndex, seats[(index + 2) % 4].teamIndex);
      assert.notEqual(seat.teamIndex, seats[(index + 1) % 4].teamIndex);
    });
    layouts.add(JSON.stringify(seats));
  }
  assert.ok(layouts.size > 1, 'seating positions vary between draws');
  assert.deepEqual(teams, original);
});

test('supports larger teams, singles and empty seats without seating anyone from the queue', () => {
  for (const opening of [
    [['A'], ['B']],
    [
      ['A', 'B', 'C'],
      ['D', 'E', 'F'],
    ],
    [['A', 'B'], ['C']],
    [['A'], ['B', 'C', 'D']],
  ]) {
    const seats = drawTableSeats([...opening, ['Waiting']], () => 0.999999);
    assert.equal(seats.length, Math.max(...opening.map((team) => team.length)) * 2);
    assert.deepEqual(
      seats
        .filter((seat) => seat.member)
        .map((seat) => seat.member)
        .sort(),
      opening.flat().sort(),
    );
    seats.forEach((seat, index) => {
      assert.notEqual(seat.teamIndex, seats[(index + 1) % seats.length].teamIndex);
    });
  }
  assert.deepEqual(drawTableSeats([]), []);
  assert.deepEqual(drawTableSeats([['A']]), []);
});

test('starter defaults to opening teams, including uneven teams and leader mode', () => {
  assert.deepEqual(getStarterCandidates(teams, 2), ['Ana', 'Bruno', 'Caio', 'Dora']);
  assert.deepEqual(getStarterCandidates([['A'], ['B', 'C'], ['D', 'E']], 2), ['A', 'B', 'C']);
  assert.deepEqual(
    getStarterCandidates(
      [
        ['A', 'B', 'C'],
        ['D', 'E', 'F'],
        ['G', 'H'],
      ],
      2,
    ),
    ['A', 'B', 'C', 'D', 'E', 'F'],
  );
  assert.deepEqual(getStarterCandidates([], 2), []);
});

test('turning off the opening-team restriction preserves full-team and largest-team selection', () => {
  assert.deepEqual(getStarterCandidates(teams, 2, false), teams.slice(0, 3).flat());
  assert.deepEqual(
    getStarterCandidates(
      [
        ['A', 'B', 'C'],
        ['D', 'E'],
      ],
      4,
      false,
    ),
    ['A', 'B', 'C'],
  );
  assert.deepEqual(getStarterCandidates([], 2, false), []);
});

const vueUrl = import.meta.resolve('vue');
const descriptor = parse(
  await readFile(new URL('../src/pages/draw-pages/DrawTeamsPage.vue', import.meta.url), 'utf8'),
).descriptor;
const compiled = compileScript(descriptor, { id: 'teams-test' });
const pageUrl = transpile(compiled.content, {
  vue: vueUrl,
  'vue-i18n': sourceUrl('export const useI18n = () => ({ t: (key) => key });'),
  quasar: sourceUrl('export const useQuasar = () => ({ notify() {} });'),
  'src/components/CardTableSeats.vue': sourceUrl('export default {};'),
  'src/composables/useSavedConfigs': await moduleUrl('../src/composables/useSavedConfigs.ts', {
    vue: vueUrl,
  }),
  'src/composables/useResultFocus': sourceUrl(
    `import { ref } from ${JSON.stringify(vueUrl)}; export const useResultFocus = () => ({ resultSection: ref(null), focusResult() {} });`,
  ),
  'src/utils/team-table': utilityUrl,
});
const { default: TeamsPage } = await import(pageUrl);
TeamsPage.render = () => null;
const renderer = createRenderer({
  insert() {},
  remove() {},
  patchProp() {},
  setText() {},
  setElementText() {},
  createElement: () => ({}),
  createText: () => ({}),
  createComment: () => ({}),
  parentNode: () => null,
  nextSibling: () => null,
});

async function withPage(run) {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: { getItem: () => null, setItem() {} },
  });
  const app = renderer.createApp(TeamsPage);
  try {
    const page = app.mount({}).$.setupState;
    page.participants = teams.flat();
    await nextTick();
    await run(page);
  } finally {
    app.unmount();
    if (previous) Object.defineProperty(globalThis, 'localStorage', previous);
    else delete globalThis.localStorage;
  }
}

test('page draws seating and repeatedly picks the starter only from the opening teams', async () => {
  await withPage(async (page) => {
    page.cardTable = true;
    await nextTick();
    page.generateTeams();
    assert.deepEqual(
      page.teams.map((team) => team.length),
      [2, 2, 2, 1],
    );
    assert.equal(page.tableSeats.length, 4);
    const seats = JSON.stringify(page.tableSeats);
    for (let draw = 0; draw < 100; draw++) {
      page.pickStarter();
      assert.ok(page.teams.slice(0, 2).flat().includes(page.starter));
    }
    assert.equal(JSON.stringify(page.tableSeats), seats, 'redrawing the starter preserves seats');
    page.initialTeamsStarter = false;
    await nextTick();
    assert.equal(page.starterCandidates.length, 6);
    page.initialTeamsStarter = true;
    await nextTick();
    assert.ok(page.teams.slice(0, 2).flat().includes(page.starter));
    page.defineStarter = false;
    await nextTick();
    assert.equal(page.starter, null);
    page.defineStarter = true;
    await nextTick();
    assert.ok(page.teams.slice(0, 2).flat().includes(page.starter));
    page.participants.pop();
    await nextTick();
    assert.deepEqual(page.teams, []);
    assert.deepEqual(page.tableSeats, []);
    assert.equal(page.starter, null);
  });
});

test('page supports heads and requires two teams only when table seating is enabled', async () => {
  await withPage(async (page) => {
    page.teamSize = 10;
    await nextTick();
    assert.equal(page.isValidConfiguration, true);
    page.generateTeams();
    assert.equal(page.teams.length, 1);
    assert.deepEqual(page.tableSeats, []);
    page.cardTable = true;
    await nextTick();
    assert.equal(page.isValidConfiguration, false);
    page.generateTeams();
    assert.deepEqual(page.teams, []);
    page.teamSize = 2;
    page.groupingMode = 'leaders';
    page.teamLeaders = ['Ana', 'Caio', 'Eva'];
    await nextTick();
    page.generateTeams();
    assert.equal(page.teams.length, 3);
    assert.ok(
      page.teams.every(
        (team) => team.filter((name) => page.teamLeaders.includes(name)).length === 1,
      ),
    );
    assert.ok(
      page.tableSeats.every(
        (seat) => seat.member === null || page.teams[seat.teamIndex].includes(seat.member),
      ),
    );
    assert.ok(page.teams.slice(0, 2).flat().includes(page.starter));
    page.teamSize = 1.5;
    await nextTick();
    assert.equal(page.isValidConfiguration, false);
  });
});
