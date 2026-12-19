/* 예시 캐릭터 1: 수학 강사 — 밸런스형 + 발사체 + 무적 어퍼 + 고유 스택 */
IF.registerCharacter({
  id: 'math',
  name: '강적분',
  title: '수학 일타 강사',
  subject: '수학',
  description: '"공식은 외우는 게 아니라 이해하는 거야." 지시봉 하나로 수험생 30만을 구원한 밸런스형 강사.',

  stats: { maxHp: 1000, walkSpeed: 3.2, jumpPower: 16 },

  visual: {
    skin: '#f0c8a0', hair: '#1c1c1c', hairStyle: 'short',
    stick: '#3d7bff', suit: '#24345e', pants: '#1a2238', tie: '#e74c3c',
    glasses: true, prop: 'pointer', aura: '#5dade2',
  },

  stage: {
    name: '강남 대형학원 301호',
    boardText: ['∫₀¹ x² dx = 1/3', 'lim (1 + 1/n)ⁿ = e', '이거 시험에 무조건 나온다 ★★★', 'f\'(x) = 0 → 극값 체크!', 'Q.E.D.'],
    wallColor: '#3d4b63', boardColor: '#1f4a3a',
  },

  quotes: {
    intro: ['자, 펜 내려놓고 집중.', '오늘 진도 빠르게 나간다.'],
    win: ['증명 끝. Q.E.D.', '이 정도는 개념만 알면 풀어.'],
    lose: ['...계산 실수였어.'],
    super: ['무한히 더해주마!'],
    hit: ['기본이야!', '여기 밑줄!', '미분해!'],
  },

  // 고유 게이지: 필살기를 맞히면 증명 스택이 쌓이고 3스택에서 다음 필살기 강화
  resource: { name: '증명', max: 3, start: 0, color: '#5dade2' },

  passive: {
    name: 'Q.E.D.',
    description: '필살기 적중 시 증명 +1. 3스택이면 다음 필살기 데미지 1.6배 후 소모.',
    onHit(info) {
      const f = info.attacker;
      if (info.move.kind !== 'special' && !(info.projectile && info.projectile.owner === f)) return;
      if (f.res >= 3) {
        info.damage *= 1.6;
        f.res = 0;
        info.game.fx.text(info.defender.x, info.defender.y - 200, 'Q.E.D.!', '#5dade2', 1.6);
        info.game.fx.shake(6, 10);
      } else {
        f.addResource(1);
      }
    },
  },

  moves: {
    L: { name: '지시봉 콕', damage: 32, hitbox: { x: 15, y: -125, w: 80, h: 18 } },
    H: { name: '지시봉 휘두르기', damage: 75, startup: 9, hitbox: { x: 10, y: -135, w: 100, h: 30 }, pose: 'slam' },
    cH: { name: '그래프 올려치기', damage: 70 },
  },

  specials: [
    {
      name: '숫자 투척', command: '236L',
      description: '수학 기호를 던진다.',
      move: {
        startup: 12, active: 1, recovery: 24, hitbox: null, pose: 'cast',
        projectile: { text: ['π', 'Σ', '∫', '√', '∞', 'x²'], vx: 8, damage: 60, hitstun: 18, color: '#aee3ff', glow: '#5dade2', font: 'bold 34px serif' },
      },
    },
    {
      name: '대왕 적분', command: '236H',
      description: '느리지만 2히트하는 거대 적분 기호.',
      move: {
        startup: 18, active: 1, recovery: 30, hitbox: null, pose: 'cast',
        projectile: { text: '∫', vx: 5, damage: 45, hits: 2, hitCooldown: 12, w: 50, h: 70, color: '#ffe066', glow: '#ffb300', font: 'bold 70px serif' },
      },
    },
    {
      name: '미분 어퍼', command: '623H',
      description: '무적 대공기. 맞으면 날아간다.',
      move: {
        startup: 4, active: 10, recovery: 32, damage: 95, launch: true, knockback: { x: 3, y: 14 },
        invincible: [1, 8], pose: 'uppercut', hitstop: 12, shake: 5, hitText: "f'(x)!",
        hitbox: { x: 5, y: -190, w: 60, h: 150 },
        motion: [{ frame: 4, vx: 3, vy: -13 }],
      },
    },
    {
      name: '극한 돌진', command: '214S',
      description: 'lim→∞ ! 빠르게 돌진하며 3히트.',
      move: {
        startup: 8, active: 14, recovery: 18, damage: 30, hits: 3, hitstun: 14, pose: 'dash',
        hitbox: { x: 0, y: -130, w: 70, h: 90 },
        motion: [{ from: 6, to: 20, vx: 10 }, { frame: 21, vx: 0 }],
      },
    },
  ],

  super: {
    name: '무한급수 난타',
    command: '236236*',
    description: '지시봉 12연타 후 마지막 일격으로 날려버린다.',
    move: {
      startup: 6, active: 48, recovery: 30, damage: 22, hits: 12, hitInterval: 4, hitstun: 20, pose: 'flurry',
      knockback: { x: 1, y: 0 }, invincible: [1, 10], sparkColor: '#5dade2',
      hitbox: { x: 10, y: -150, w: 100, h: 110 },
      motion: [{ from: 1, to: 6, vx: 8 }],
      onHit(info) {
        const m = info.attacker.move;
        if (m && m.hitCount === m.def.hits - 1) {
          info.damage *= 4;
          info.launch = true;
          info.knockback = { x: 8, y: 15 };
          info.game.fx.text(info.defender.x, info.defender.y - 180, 'Σ ∞ !!', '#ffd166', 2);
          info.game.fx.shake(12, 20);
        }
      },
    },
  },
});
