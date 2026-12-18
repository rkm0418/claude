/* 캐릭터 레지스트리: 캐릭터 정의(데이터)를 받아 기본값을 채우고 검증한다.
 * 캐릭터 파일에서는 IF.registerCharacter({...}) 만 호출하면 된다.
 * 전체 필드 설명은 docs/CHARACTER_GUIDE.md 와 characters/_template.js 참고. */
(function (IF) {
  'use strict';
  const { merge } = IF.Util;

  // ---- 기술(공격) 기본값 ----
  const HIT_DEFAULTS = {
    damage: 50,
    chip: 0,              // 가드 시 깎이는 데미지
    hitstun: 16,          // 맞았을 때 경직 프레임
    blockstun: 10,        // 가드 시 경직 프레임
    hitstop: 8,           // 히트 시 화면 정지
    knockback: { x: 4, y: 0 }, // y > 0 이면 띄움
    level: 'mid',         // 'mid' | 'low'(앉아서 가드) | 'overhead'(서서 가드) | 'unblockable'
    launch: false,        // 맞으면 공중에 뜸
    knockdown: false,     // 맞으면 다운
    meterGain: null,      // 기본: 데미지의 12%
    shake: 0,             // 화면 흔들림
    sparkColor: null,
    hitText: null,        // 히트 시 띄울 글자
  };

  const MOVE_DEFAULTS = Object.assign({}, HIT_DEFAULTS, {
    name: '',
    startup: 5,           // 발동 전 프레임
    active: 3,            // 판정 유지 프레임
    recovery: 10,         // 후딜레이 프레임
    hitbox: { x: 20, y: -115, w: 60, h: 24 }, // 캐릭터 기준 (x: 앞쪽, y: 발 기준 위로 음수)
    hits: 1,              // 다단히트 횟수
    hitInterval: null,    // 다단히트 간격 (기본: active / hits)
    pose: 'punch',        // 그림 포즈: punch, kick, low, uppercut, cast, slam, flurry, stance, dash
    cancelable: false,    // 히트/가드 시 필살기로 캔슬 가능
    motion: null,         // [{frame, vx, vy}] (해당 프레임에 속도 지정) / [{from, to, vx, vy}] (구간 지속)
    invincible: null,     // [시작프레임, 끝프레임] 무적
    armor: null,          // [시작프레임, 끝프레임] 슈퍼아머 (맞아도 안 끊김)
    projectiles: null,    // 발사체 목록
    quote: null,          // 사용 시 말풍선 대사
    onStart: null,        // (f, game, move) => {}
    onFrame: null,        // (f, game, move) => {}  매 프레임
    onHit: null,          // (info) => {}  이 기술이 맞혔을 때 (데미지 적용 전)
    onEnd: null,          // (f, game, move) => {}
  });

  const PROJECTILE_DEFAULTS = Object.assign({}, HIT_DEFAULTS, {
    spawnFrame: null,     // 기본: 기술의 startup 마지막 프레임
    x: 60, y: -110,       // 생성 위치 (캐릭터 기준)
    vx: 7, vy: 0,
    gravity: 0,
    w: 36, h: 36,
    life: 180,
    hits: 1,
    hitCooldown: 10,
    hitstop: 6,
    shape: 'text',        // 'text' | 'circle' | 'rect' | 'burst' | 'custom'
    text: '?',
    font: 'bold 30px sans-serif',
    color: '#ffffff',
    glow: null,
    clash: true,          // 상대 발사체와 상쇄
    destroyOnGround: true,
    onGround: null,       // (proj, game) => {}
    onUpdate: null,       // (proj, game) => {}
    onHit: null,          // (info) => {}
    draw: null,           // (ctx, proj) => {}  shape: 'custom' 일 때
  });

  const CHARACTER_DEFAULTS = {
    id: null,
    name: '이름없음',
    title: '',
    subject: '',
    description: '',
    stats: {
      maxHp: 1000,
      walkSpeed: 3.2,
      backSpeed: 2.6,
      dashSpeed: 9,
      jumpPower: 16,
      jumpSpeed: 4,       // 대각선 점프 가로 속도
      weight: 1.0,        // 중력 배율
      defense: 1.0,       // 받는 데미지 = 데미지 / defense
      power: 1.0,         // 주는 데미지 배율
      height: 1.0,        // 키(피격판정/그림 크기)
    },
    visual: {
      skin: '#f2c9a0',
      hair: '#222222',
      hairStyle: 'short', // short | long | bald | spiky | bun | wavy
      suit: '#2b3a67',
      pants: '#1d2333',
      shirt: '#ffffff',
      tie: '#c0392b',     // null 이면 넥타이 없음
      coat: false,        // 긴 가운(실험복 등)
      glasses: false,
      prop: 'none',       // pointer | book | marker | flask | mic | none
      propColor: null,
      bulk: 1.0,          // 체격
      aura: null,         // 기본 오라 색
    },
    portrait: null,       // 초상화 이모지/문자 (선택 화면)
    stage: {
      name: '강의실',
      boardText: ['오늘의 수업'],
      wallColor: '#3b4a5a',
      boardColor: '#24473a',
    },
    quotes: {
      intro: ['수업 시작합니다.'],
      win: ['오늘 수업은 여기까지.'],
      lose: ['...복습하고 오겠습니다.'],
      super: ['이건 시험에 나온다!'],
      hit: [],
    },
    resource: null,       // { name, max, start, color } 캐릭터 고유 게이지
    moves: {},            // L, H, S, cL, cH, cS, jL, jH, jS
    specials: [],         // [{ name, command: '236L', move: {...}, air, resourceCost, condition }]
    super: null,          // { name, command: '236236*', cost: 100, move: {...} }
    extraMoves: {},       // 커맨드 없이 훅에서 f.doMove('키', game) 로 꺼내 쓰는 기술
    passive: {},          // { name, description, onInit, onRoundStart, onUpdate, onHit, onDamaged, onBlock, onMoveStart }
    draw: null,           // (ctx, f, pose, api) 그림 전체 교체
    drawExtra: null,      // (ctx, f, pose, api) 기본 그림 위에 덧그리기
  };

  // 기본 노멀기 (캐릭터가 정의 안 하면 이것 사용)
  const DEFAULT_NORMALS = {
    L:  { name: '잽', startup: 4, active: 3, recovery: 7, damage: 30, hitstun: 13, blockstun: 9, hitstop: 6, hitbox: { x: 15, y: -125, w: 55, h: 22 }, pose: 'punch', cancelable: true },
    H:  { name: '스트레이트', startup: 8, active: 4, recovery: 16, damage: 70, hitstun: 20, blockstun: 14, hitstop: 10, knockback: { x: 6, y: 0 }, hitbox: { x: 15, y: -125, w: 75, h: 26 }, pose: 'punch', cancelable: true },
    S:  { name: '킥', startup: 7, active: 4, recovery: 14, damage: 60, hitstun: 18, blockstun: 12, hitbox: { x: 10, y: -90, w: 80, h: 28 }, pose: 'kick' },
    cL: { name: '앉아 잽', startup: 4, active: 3, recovery: 7, damage: 25, hitstun: 12, hitbox: { x: 15, y: -80, w: 55, h: 20 }, pose: 'punch', cancelable: true },
    cH: { name: '올려치기', startup: 7, active: 4, recovery: 18, damage: 70, hitstun: 20, launch: true, knockback: { x: 2, y: 13 }, hitbox: { x: 10, y: -170, w: 55, h: 100 }, pose: 'uppercut', cancelable: true },
    cS: { name: '다리 걸기', startup: 8, active: 4, recovery: 18, damage: 55, level: 'low', knockdown: true, knockback: { x: 2, y: 4 }, hitbox: { x: 10, y: -25, w: 90, h: 25 }, pose: 'low' },
    jL: { name: '점프 잽', startup: 4, active: 8, recovery: 6, damage: 30, level: 'overhead', hitbox: { x: 10, y: -110, w: 50, h: 30 }, pose: 'punch' },
    jH: { name: '점프 내려치기', startup: 7, active: 6, recovery: 10, damage: 70, level: 'overhead', hitstop: 10, hitbox: { x: 10, y: -100, w: 65, h: 40 }, pose: 'slam' },
    jS: { name: '점프 킥', startup: 6, active: 8, recovery: 8, damage: 55, level: 'overhead', hitbox: { x: 5, y: -70, w: 70, h: 35 }, pose: 'kick' },
  };

  function normalizeProjectile(p, move) {
    const out = merge(PROJECTILE_DEFAULTS, p);
    if (out.spawnFrame == null) out.spawnFrame = move.startup;
    if (p.chip == null) out.chip = Math.round(out.damage * 0.2);
    out._norm = true;
    return out;
  }

  function normalizeMove(m, id, opts) {
    opts = opts || {};
    const d = merge(MOVE_DEFAULTS, m);
    d.id = id;
    if (m.hitbox === null) d.hitbox = null;
    if (m.chip == null && opts.special) d.chip = Math.round(d.damage * 0.15);
    if (d.hitInterval == null) d.hitInterval = Math.max(1, Math.floor(d.active / Math.max(1, d.hits)));
    const projs = [].concat(m.projectile || [], m.projectiles || []);
    d.projectiles = projs.map((p) => normalizeProjectile(p, d));
    d.total = d.startup + d.active + d.recovery;
    d.kind = opts.kind || 'normal';
    return d;
  }

  function parseCommand(cmd) {
    const m = /^(\d*)([LHS*])$/.exec(String(cmd).replace(/\s/g, ''));
    if (!m) throw new Error(`잘못된 커맨드 형식: "${cmd}" (예: 236L, 623*, 214S)`);
    return { motion: m[1], button: m[2], raw: cmd };
  }

  function validate(def) {
    const errors = [];
    if (!def.id || typeof def.id !== 'string') errors.push('id(문자열)가 필요합니다');
    if (!def.name) errors.push('name 이 필요합니다');
    for (const k of Object.keys(def.moves || {})) {
      if (!(k in DEFAULT_NORMALS)) errors.push(`moves.${k}: 알 수 없는 노멀기 키 (가능: ${Object.keys(DEFAULT_NORMALS).join(', ')})`);
    }
    (def.specials || []).forEach((s, i) => {
      if (!s.command) errors.push(`specials[${i}]: command 가 필요합니다`);
      if (!s.move) errors.push(`specials[${i}]: move 가 필요합니다`);
    });
    if (def.super && (!def.super.command || !def.super.move)) errors.push('super: command 와 move 가 필요합니다');
    return errors;
  }

  const Characters = {
    list: [],
    byId: {},
    errors: [],

    register(raw) {
      const errors = validate(raw);
      if (errors.length) {
        const msg = `[캐릭터 등록 실패: ${raw && (raw.id || raw.name)}]\n - ` + errors.join('\n - ');
        this.errors.push(msg);
        console.error(msg);
        return null;
      }
      const def = merge(CHARACTER_DEFAULTS, raw);
      def.quotes = merge(CHARACTER_DEFAULTS.quotes, raw.quotes);

      try {
        // 노멀기
        const moves = {};
        for (const key of Object.keys(DEFAULT_NORMALS)) {
          const base = DEFAULT_NORMALS[key];
          moves[key] = normalizeMove(Object.assign({}, base, (raw.moves || {})[key]), key, { kind: 'normal' });
        }
        def.moves = moves;

        // 필살기 (긴 커맨드 우선)
        def.specials = (raw.specials || []).map((s, i) => {
          const parsed = parseCommand(s.command);
          return Object.assign({}, s, {
            index: i,
            parsed,
            move: normalizeMove(Object.assign({ name: s.name }, s.move), `sp${i}`, { kind: 'special', special: true }),
          });
        });
        def.specialsOrdered = def.specials.slice().sort((a, b) => b.parsed.motion.length - a.parsed.motion.length || a.index - b.index);

        // 초필살기
        if (raw.super) {
          def.super = Object.assign({ cost: IF.CONFIG.METER_MAX }, raw.super, {
            parsed: parseCommand(raw.super.command),
            move: normalizeMove(Object.assign({ name: raw.super.name }, raw.super.move), 'super', { kind: 'super', special: true }),
          });
        }
        // 추가 기술 (훅 전용)
        def.extraMoves = {};
        for (const [k, mv] of Object.entries(raw.extraMoves || {})) {
          def.extraMoves[k] = normalizeMove(mv, k, { kind: 'special', special: true });
        }
      } catch (e) {
        const msg = `[캐릭터 등록 실패: ${raw.id}] ${e.message}`;
        this.errors.push(msg);
        console.error(msg);
        return null;
      }

      if (raw.resource) def.resource = Object.assign({ name: '게이지', max: 100, start: 0, color: '#7fd1ff' }, raw.resource);
      def.passive = raw.passive || {};

      if (this.byId[def.id]) {
        this.list = this.list.filter((c) => c.id !== def.id); // 같은 id 면 덮어쓰기
      }
      this.byId[def.id] = def;
      this.list.push(def);
      return def;
    },

    get(id) { return this.byId[id]; },
  };

  IF.Characters = Characters;
  IF.registerCharacter = (def) => Characters.register(def);
  IF.normalizeMove = normalizeMove;
  IF.normalizeProjectile = normalizeProjectile;
  IF.parseCommand = parseCommand;
  IF.DEFAULT_NORMALS = DEFAULT_NORMALS;
})(window.IF = window.IF || {});
