/* 예시 캐릭터 3: 국어 강사 — 파워형 + 슈퍼아머 + 반격기(당신만의 규칙을 훅으로 만드는 예시) */
IF.registerCharacter({
  id: 'korean',
  name: '윤문학',
  title: '국어 비문학 끝판왕',
  subject: '국어',
  description: '"지문 안에 답이 있다." 두꺼운 필독서로 때리는 느리고 단단한 파워형. 가드할수록 강해진다.',

  stats: { maxHp: 1150, walkSpeed: 2.6, backSpeed: 2.2, dashSpeed: 8, jumpPower: 15, weight: 1.15, power: 1.0 },

  visual: {
    skin: '#e8bf94', hair: '#3b2a20', hairStyle: 'bun',
    stick: '#c2347a', suit: '#6d214f', pants: '#2d1b2e', shirt: '#f7e9d7', tie: null,
    prop: 'book', propColor: '#8e2b2b', bulk: 1.2, aura: '#c0392b',
  },

  stage: {
    name: '독서실 겸 강의실',
    boardText: ['비문학: 1문단 = 화제 제시', '"화자의 정서"에 밑줄 ___', '고전시가 필수 50선', '선지는 지문에 근거해서!'],
    wallColor: '#5a4636', boardColor: '#233d33',
  },

  quotes: {
    intro: ['오늘은 지문 세 개 끝낸다.', '책 펴세요.'],
    win: ['정답은 늘 지문 속에 있었다.', '오답노트 써 와.'],
    lose: ['...내가 지문을 잘못 읽었군.'],
    super: ['수능 비문학, 버틸 수 있겠어?'],
    hit: ['밑줄!', '근거는?', '정독해!'],
  },

  resource: { name: '정독', max: 100, start: 0, color: '#e17055' },

  passive: {
    name: '정독의 힘',
    description: '가드하거나 맞으면 정독 게이지 상승. 가득 차면 8초간 방어력 1.4배.',
    onBlock(info) { info.defender.addResource(14); },
    onDamaged(info) {
      const f = info.defender;
      // ---- 반격기: 밑줄 반격 자세 중 맞으면 데미지 무효 + 반격 ----
      const m = f.move;
      if (m && m.def.tag === 'counter' && m.frame >= 3 && m.frame <= 30 && !info.projectile) {
        info.cancel = true;
        f.doMove('counterHit', info.game);
        info.game.fx.text(f.x, f.y - 190, '밑줄 쫙!', '#ffd166', 1.5);
        info.game.hitstop = 14;
        return;
      }
      f.addResource(info.damage * 0.12);
    },
    onUpdate(f, game) {
      if (f.res >= f.resMax && !f.hasBuff('read')) {
        f.res = 0;
        f.addBuff({ id: 'read', label: '완독', frames: 480, defense: 1.4, color: '#e17055' });
        game.fx.text(f.x, f.y - 190, '완독!', '#e17055', 1.4);
        f.say('지문 다 읽었다.', 70);
      }
    },
  },

  moves: {
    L: { name: '책등 찌르기', damage: 36, startup: 5, recovery: 9 },
    H: { name: '필독서 강타', damage: 95, startup: 11, recovery: 20, hitbox: { x: 10, y: -140, w: 85, h: 40 }, pose: 'slam', shake: 3 },
    S: { name: '구둣발 차기', damage: 70, startup: 9 },
    jH: { name: '책 내려찍기', damage: 90, startup: 8 },
  },

  specials: [
    {
      name: '고전문학 투척', command: '236H',
      description: '두꺼운 고전문학을 포물선으로 던진다.',
      move: {
        startup: 16, active: 1, recovery: 26, hitbox: null, pose: 'cast',
        projectile: { text: '고전', shape: 'rect', w: 44, h: 52, vx: 6, vy: -9, gravity: 0.45, damage: 95, hitstun: 22, color: '#8e2b2b', font: 'bold 14px sans-serif', shake: 4 },
      },
    },
    {
      name: '필독서 내려찍기', command: '623H',
      description: '슈퍼아머로 버티며 내려찍는 중단기(서서 가드).',
      move: {
        startup: 16, active: 5, recovery: 24, damage: 130, level: 'overhead', knockdown: true, knockback: { x: 4, y: 5 },
        armor: [1, 16], pose: 'slam', shake: 8, hitstop: 14, hitText: '필독!',
        hitbox: { x: 10, y: -150, w: 95, h: 150 },
        motion: [{ frame: 1, vx: 3 }, { frame: 15, vx: 0 }],
      },
    },
    {
      name: '밑줄 반격', command: '214S',
      description: '반격 자세. 이 사이에 근접 공격을 받으면 무효화하고 반격.',
      move: { tag: 'counter', startup: 2, active: 28, recovery: 18, hitbox: null, pose: 'stance', quote: '어디 한번 쳐봐.' },
    },
  ],

  super: {
    name: '수능 비문학 폭포',
    command: '236236*',
    description: '하늘에서 지문 3개가 상대 위로 떨어진다.',
    move: {
      startup: 10, active: 1, recovery: 50, hitbox: null, pose: 'raise', invincible: [1, 30],
      onFrame(f, game, m) {
        if (m.frame === 10 || m.frame === 22 || m.frame === 34) {
          const o = game.opponent(f);
          game.spawnAt(f, {
            text: ['(가) 지문', '(나) 지문', '[보기]'][(m.frame - 10) / 12], shape: 'rect',
            w: 130, h: 80, vx: 0, vy: 9, life: 120, damage: 110, hitstun: 24, knockdown: m.frame === 34,
            clash: false, color: '#fdf6e3', glow: '#c0392b', font: 'bold 20px sans-serif', shake: 6, hitstop: 10,
            onGround: (p, g) => { g.fx.burst(p.x, IF.CONFIG.GROUND_Y - 20, '#e17055', 50); g.fx.shake(5, 8); },
          }, o.x, -60);
        }
      },
    },
  },

  // 커맨드로 직접 나가지 않고, 훅에서 f.doMove('counterHit', game) 으로 꺼내 쓰는 기술
  extraMoves: {
    counterHit: {
      name: '반격', startup: 2, active: 6, recovery: 20, damage: 150, launch: true, knockback: { x: 7, y: 12 },
      invincible: [1, 10], pose: 'slam', shake: 10, hitstop: 16, hitText: '근거 제시!',
      hitbox: { x: -10, y: -170, w: 130, h: 170 },
    },
  },
});
