/* 헤드리스 엔진 테스트: node --test tests/
 * 브라우저 없이 엔진 + 캐릭터 스크립트를 불러와 로직을 검증한다. */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..');

function loadGame() {
  const errors = [];
  const ctx = {
    console: { log() {}, warn() {}, error: (m) => errors.push(m) },
    Math, Object, Array, String, Number, JSON, Set, Map, Error, RegExp, Infinity, NaN, parseInt, isFinite,
  };
  ctx.window = ctx;
  vm.createContext(ctx);
  // index.html 의 script 순서 그대로 (main.js 제외)
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const srcs = [...html.matchAll(/<script src="([^"]+)"/g)].map((m) => m[1]).filter((s) => !s.endsWith('main.js'));
  for (const s of srcs) vm.runInContext(fs.readFileSync(path.join(ROOT, s), 'utf8'), ctx, { filename: s });
  return { IF: ctx.IF, errors };
}

function runMatch(IF, a, b, maxFrames) {
  const m = new IF.Match(IF.Characters.get(a), IF.Characters.get(b), { cpu: [true, true], cpuLevel: 0.8, silent: true });
  let f = 0;
  while (m.phase !== 'matchEnd' && f < maxFrames) { m.update(); f++; }
  return { m, frames: f };
}

test('모든 캐릭터가 오류 없이 등록된다', () => {
  const { IF, errors } = loadGame();
  assert.strictEqual(errors.length, 0, errors.join('\n'));
  assert.strictEqual(IF.Characters.errors.length, 0, IF.Characters.errors.join('\n'));
  assert.ok(IF.Characters.list.length >= 4);
  for (const c of IF.Characters.list) {
    for (const k of ['L', 'H', 'S', 'cL', 'cH', 'cS', 'jL', 'jH', 'jS']) assert.ok(c.moves[k], `${c.id}.${k}`);
  }
});

test('잘못된 캐릭터 정의는 등록이 거부되고 이유가 남는다', () => {
  const { IF } = loadGame();
  const r = IF.registerCharacter({ id: 'bad', name: '불량', moves: { X: {} }, specials: [{ command: '236Q', move: {} }] });
  assert.strictEqual(r, null);
  assert.ok(IF.Characters.errors.length === 1);
  assert.match(IF.Characters.errors[0], /moves\.X/);
});

test('최소 정의(id, name)만으로도 플레이 가능한 캐릭터가 된다', () => {
  const { IF } = loadGame();
  const d = IF.registerCharacter({ id: 'mini', name: '신규 강사' });
  assert.ok(d);
  const { m } = runMatch(IF, 'mini', 'math', 60 * 60);
  assert.ok(m.fighters.some((f) => f.wins > 0 || f.hp < f.maxHp));
});

test('커맨드 입력 판정: 236L / 623H / 대시', () => {
  const { IF } = loadGame();
  const inp = new IF.PlayerInput(null, null);
  const feed = (keys) => { inp.virtual = keys; inp.update(1); };
  feed({ down: true }); feed({ down: true, right: true }); feed({ right: true }); feed({ right: true, L: true });
  assert.ok(inp.commandMatch(IF.parseCommand('236L')));
  assert.ok(!inp.commandMatch(IF.parseCommand('236H')));
  assert.ok(!inp.commandMatch(IF.parseCommand('214L')));

  // 왼쪽을 볼 때는 좌우가 반대
  const inp2 = new IF.PlayerInput(null, null);
  const feed2 = (keys) => { inp2.virtual = keys; inp2.update(-1); };
  feed2({ down: true }); feed2({ down: true, left: true }); feed2({ left: true, H: true });
  assert.ok(inp2.commandMatch(IF.parseCommand('236H')));

  const inp3 = new IF.PlayerInput(null, null);
  const feed3 = (keys) => { inp3.virtual = keys; inp3.update(1); };
  feed3({}); feed3({ right: true }); feed3({}); feed3({ right: true });
  assert.ok(inp3.dashMatch(6));
});

test('가드: 뒤로 누르면 데미지가 칩 데미지로 줄어든다', () => {
  const { IF } = loadGame();
  const m = new IF.Match(IF.Characters.get('math'), IF.Characters.get('math'), { cpu: [false, false], silent: true });
  m.phase = 'fight';
  const [a, b] = m.fighters;
  a.state = b.state = 'idle';
  a.x = 400; b.x = 460; a.facing = 1; b.facing = -1;
  b.input.virtual = { right: true }; b.input.update(b.facing); // b 는 왼쪽을 보므로 오른쪽 = 뒤
  const hit = a.def.moves.H;
  const before = b.hp;
  IF.Combat.resolveHit(m, a, b, hit, {});
  assert.strictEqual(b.state, 'blockstun');
  assert.strictEqual(before - b.hp, hit.chip);

  b.state = 'idle'; b.input.virtual = {}; b.input.update(b.facing);
  const hp2 = b.hp;
  IF.Combat.resolveHit(m, a, b, hit, {});
  assert.strictEqual(b.state, 'hitstun');
  assert.ok(hp2 - b.hp >= hit.damage * 0.9);
});

test('하단 공격은 서서 가드할 수 없다', () => {
  const { IF } = loadGame();
  const m = new IF.Match(IF.Characters.get('math'), IF.Characters.get('math'), { cpu: [false, false], silent: true });
  m.phase = 'fight';
  const [a, b] = m.fighters;
  a.state = b.state = 'idle';
  b.input.virtual = { right: true }; b.input.update(b.facing);
  IF.Combat.resolveHit(m, a, b, a.def.moves.cS, {});
  assert.notStrictEqual(b.state, 'blockstun');
});

test('국어 강사 반격기: 자세 중 맞으면 데미지 무효 + 반격 기술로 전환', () => {
  const { IF } = loadGame();
  const m = new IF.Match(IF.Characters.get('math'), IF.Characters.get('korean'), { cpu: [false, false], silent: true });
  m.phase = 'fight';
  const [a, k] = m.fighters;
  a.state = k.state = 'idle';
  const counter = k.def.specials.find((s) => s.move.tag === 'counter');
  k.startMove(counter.move, m);
  for (let i = 0; i < 5; i++) k.updateMove(m);
  const hp = k.hp;
  IF.Combat.resolveHit(m, a, k, a.def.moves.H, {});
  assert.strictEqual(k.hp, hp);
  assert.strictEqual(k.move.def.id, 'counterHit');
});

test('수학 강사 패시브: 증명 3스택 후 필살기 데미지 1.6배', () => {
  const { IF } = loadGame();
  const m = new IF.Match(IF.Characters.get('math'), IF.Characters.get('korean'), { cpu: [false, false], silent: true });
  m.phase = 'fight';
  const [a, b] = m.fighters;
  const sp = a.def.specials.find((s) => s.name === '미분 어퍼').move;
  const hitOnce = () => { b.state = 'idle'; b.comboTaken = 0; b.hp = b.maxHp; b.input.virtual = {}; b.input.update(b.facing); IF.Combat.resolveHit(m, a, b, sp, {}); return b.maxHp - b.hp; };
  const normal = hitOnce();
  hitOnce(); hitOnce();
  assert.strictEqual(a.res, 3);
  const boosted = hitOnce();
  assert.ok(Math.abs(boosted / normal - 1.6) < 0.02, `${boosted} / ${normal}`);
  assert.strictEqual(a.res, 0);
});

test('CPU 대 CPU: 모든 대진이 예외 없이 끝까지 진행된다', () => {
  const { IF } = loadGame();
  const ids = IF.Characters.list.map((c) => c.id);
  let supers = 0, specials = 0;
  for (const a of ids) {
    for (const b of ids) {
      const { m, frames } = runMatch(IF, a, b, 60 * 60 * 8);
      const hurt = m.fighters.some((f) => f.wins > 0 || f.hp < f.maxHp);
      assert.ok(hurt, `${a} vs ${b}: 아무도 데미지를 받지 않음`);
      assert.ok(frames > 0);
      if (m.phase === 'matchEnd') assert.ok(m.winner);
    }
  }
  // 몇 판 더 돌려서 필살기/초필 발동 확인
  for (let i = 0; i < 6; i++) {
    const m = new IF.Match(IF.Characters.get(ids[i % ids.length]), IF.Characters.get(ids[(i + 1) % ids.length]), { cpu: [true, true], cpuLevel: 0.9, silent: true });
    const origSuper = m.onSuper.bind(m);
    m.onSuper = (f, s) => { supers++; origSuper(f, s); };
    m.fighters.forEach((f) => { const o = f.startMove.bind(f); f.startMove = (d, g) => { if (d.kind === 'special') specials++; o(d, g); }; });
    for (let k = 0; k < 60 * 90 && m.phase !== 'matchEnd'; k++) m.update();
  }
  assert.ok(specials > 0, '필살기가 한 번도 안 나감');
  assert.ok(supers > 0, '초필살기가 한 번도 안 나감');
});

test('characters/_template.js 를 그대로 불러와도 등록·대전이 된다', () => {
  const { IF, errors } = loadGame();
  const ctx = { IF, window: { IF }, console };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'characters/_template.js'), 'utf8'), ctx);
  assert.strictEqual(IF.Characters.errors.length, 0, IF.Characters.errors.join('\n'));
  assert.ok(IF.Characters.get('my_teacher'));
  const { m } = runMatch(IF, 'my_teacher', 'science', 60 * 60 * 4);
  assert.ok(m.fighters.some((f) => f.wins > 0 || f.hp < f.maxHp));
  assert.strictEqual(errors.length, 0);
});
