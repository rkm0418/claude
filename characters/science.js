/* 예시 캐릭터 4: 과학(화학) 강사 — 설치/폭발형 + 지속 데미지 디버프 + 자기 버프 */
const SCIENCE_BOOM = {
  shape: 'burst', w: 110, h: 110, vx: 0, vy: 0, life: 18, hits: 1,
  damage: 70, hitstun: 20, knockback: { x: 5, y: 7 }, launch: true,
  color: '#2ecc71', clash: false, destroyOnGround: false, shake: 4, hitstop: 8,
};

IF.registerCharacter({
  id: 'science',
  name: '닥터 한',
  title: '화학 실험 마스터',
  subject: '과학',
  description: '"반응은 언제나 연쇄적이지." 플라스크를 던져 폭발시키는 설치·원거리형. 맞은 상대는 산화된다.',

  stats: { maxHp: 1000, walkSpeed: 3.2, jumpPower: 16 },

  visual: {
    skin: '#f1c27d', hair: '#9b9b9b', hairStyle: 'spiky',
    stick: '#26b35a', suit: '#3d5a40', pants: '#22302a', shirt: '#dff9e8', tie: '#16a085',
    coat: '#f4f6f8', glasses: true, prop: 'flask', propColor: '#2ecc71', aura: '#2ecc71',
  },

  stage: {
    name: '화학 실험실',
    boardText: ['2H₂ + O₂ → 2H₂O  (ΔH < 0)', '실험실 안전수칙 1. 뛰지 않기', 'PV = nRT', '이온화 경향: K Ca Na Mg Al ...'],
    wallColor: '#33505a', boardColor: '#1e3d40',
  },

  quotes: {
    intro: ['보안경 착용했나?', '오늘의 실험을 시작하지.'],
    win: ['반응 완료. 생성물: 승리.', '이론과 실험이 일치했군.'],
    lose: ['...촉매가 부족했나.'],
    super: ['연쇄 반응, 개시!'],
    hit: ['산화!', '반응한다!', '평형 이동!'],
  },

  resource: { name: '반응열', max: 100, start: 0, color: '#2ecc71' },

  passive: {
    name: '산화 반응',
    description: '필살기 적중 시 상대를 3초간 산화(초당 데미지). 필살기 사용마다 반응열이 쌓이고 100이면 폭주(공격력 1.3배).',
    onHit(info) {
      const isSpecial = info.move.kind === 'special' || info.move.kind === 'super' || !!info.projectile;
      if (!isSpecial) return;
      info.defender.addBuff({ id: 'oxidize', label: '산화', frames: 180, dot: 6, color: '#a3e635' });
    },
    onMoveStart(f, move, game) {
      if (move.def.kind !== 'special') return;
      f.addResource(20);
      if (f.res >= f.resMax && !f.hasBuff('runaway')) {
        f.res = 0;
        f.addBuff({ id: 'runaway', label: '폭주 반응', frames: 300, power: 1.3, color: '#2ecc71' });
        game.fx.text(f.x, f.y - 190, '폭주 반응!', '#2ecc71', 1.4);
      }
    },
  },

  moves: {
    L: { name: '플라스크 톡', damage: 30 },
    H: { name: '비커 스윙', damage: 82, pose: 'slam', hitbox: { x: 10, y: -140, w: 85, h: 40 } },
    cS: { name: '미끄러운 바닥', damage: 50, level: 'low', knockdown: true, knockback: { x: 2, y: 4 }, hitbox: { x: 10, y: -25, w: 100, h: 25 } },
  },

  specials: [
    {
      name: '플라스크 투척', command: '236L',
      description: '짧은 포물선. 바닥에 닿으면 폭발.',
      move: {
        startup: 12, active: 1, recovery: 22, hitbox: null, pose: 'cast',
        projectile: {
          text: '⚗', shape: 'circle', w: 26, h: 26, vx: 6.5, vy: -9, gravity: 0.5, color: '#2ecc71', glow: '#2ecc71',
          damage: 50, hitstun: 16, font: 'bold 16px sans-serif',
          onGround: (p, game) => game.spawnAt(p.owner, SCIENCE_BOOM, p.x, IF.CONFIG.GROUND_Y - 45),
        },
      },
    },
    {
      name: '원거리 투척', command: '236H',
      description: '멀리 던지는 플라스크.',
      move: {
        startup: 14, active: 1, recovery: 24, hitbox: null, pose: 'cast',
        projectile: {
          shape: 'circle', w: 26, h: 26, vx: 8.5, vy: -10, gravity: 0.45, color: '#00cec9', glow: '#00cec9',
          damage: 40, hitstun: 16,
          onGround: (p, game) => game.spawnAt(p.owner, Object.assign({}, SCIENCE_BOOM, { color: '#00cec9' }), p.x, IF.CONFIG.GROUND_Y - 45),
        },
      },
    },
    {
      name: '전기분해', command: '623L',
      description: '머리 위로 전류를 뿜는 무적 대공.',
      move: {
        startup: 5, active: 8, recovery: 24, damage: 85, launch: true, knockback: { x: 3, y: 12 },
        invincible: [1, 7], pose: 'raise', sparkColor: '#74b9ff', hitText: '⚡',
        hitbox: { x: -10, y: -230, w: 90, h: 120 },
      },
    },
    {
      name: '촉매 투여', command: '214S',
      description: '스스로에게 촉매를 써서 5초간 속도 1.2배, 공격력 1.15배.',
      move: {
        startup: 20, active: 1, recovery: 10, hitbox: null, pose: 'raise', quote: '활성화 에너지를 낮춘다!',
        onFrame(f, game, m) {
          if (m.frame === 20) {
            f.addBuff({ id: 'catalyst', label: '촉매', frames: 300, speed: 1.2, power: 1.15, color: '#74b9ff' });
            game.fx.text(f.x, f.y - 190, '촉매!', '#74b9ff', 1.2);
          }
        },
      },
    },
  ],

  super: {
    name: '연쇄 반응',
    command: '236236*',
    description: '앞쪽으로 폭발이 연쇄적으로 번져 나간다.',
    move: {
      startup: 10, active: 1, recovery: 50, hitbox: null, pose: 'cast', invincible: [1, 20],
      onFrame(f, game, m) {
        const k = (m.frame - 10) / 7;
        if (m.frame >= 10 && Number.isInteger(k) && k < 6) {
          const x = f.x + f.facing * (70 + k * 75);
          game.spawnAt(f, Object.assign({}, SCIENCE_BOOM, {
            damage: 60, w: 130, h: 130, hitstun: 30, launch: k === 5, knockback: { x: 2, y: k === 5 ? 14 : 2 },
            color: k % 2 ? '#2ecc71' : '#fdcb6e',
          }), x, IF.CONFIG.GROUND_Y - 60);
          game.fx.shake(4, 6);
        }
      },
    },
  },
});
