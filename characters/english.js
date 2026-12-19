/* 예시 캐릭터 2: 영어 강사 — 스피드형 + 순간이동 + 게이지가 차면 자동 각성 */
IF.registerCharacter({
  id: 'english',
  name: '버터 정',
  title: '네이티브 영어 강사',
  subject: '영어',
  description: '"Repeat after me!" 혀를 굴리는 만큼 빨라진다. 체력은 낮지만 압박이 무서운 스피드형.',

  stats: { maxHp: 880, walkSpeed: 4.1, backSpeed: 3.4, dashSpeed: 11, jumpPower: 17, weight: 0.95 },

  visual: {
    skin: '#f5d0b0', hair: '#d4a017', hairStyle: 'wavy',
    stick: '#ff8c1a', suit: '#e67e22', pants: '#2c3e50', shirt: '#fdfdfd', tie: null,
    prop: 'mic', propColor: '#e0e0e0', bulk: 0.9, aura: '#f39c12',
  },

  stage: {
    name: '온라인 라이브 스튜디오',
    boardText: ['Phrasal Verbs: give up / give in', 'R vs L 발음 주의!!', 'Repeat after me ~ ♪', 'Subjunctive: If I were you...'],
    wallColor: '#4a3b5c', boardColor: '#2d2d44',
  },

  quotes: {
    intro: ['Hello everyone~!', "Let's get it started!"],
    win: ['Perfect! 발음까지 완벽~', 'See you next class~'],
    lose: ['Oh my... 리스닝 실패...'],
    super: ['Native speed, 따라올 수 있어?'],
    hit: ['Nice!', 'Repeat!', 'Pardon?'],
  },

  resource: { name: '텐션', max: 100, start: 20, color: '#f39c12' },

  passive: {
    name: 'Fluent Mode',
    description: '공격 적중·전진으로 텐션 상승. 100이 되면 6초간 속도 1.25배, 공격력 1.15배.',
    onUpdate(f, game) {
      if (f.hasBuff('fluent')) return;
      if (f.state === 'walk' && f.input.cur.fx > 0) f.addResource(0.12);
      if (f.res >= f.resMax) {
        f.addBuff({
          id: 'fluent', label: 'Fluent Mode', frames: 360, speed: 1.25, power: 1.15, color: '#f39c12',
          onTick: (ff) => { ff.res = ff.resMax * (1 - ff.buffs.find((b) => b.id === 'fluent').age / 360); },
          onEnd: (ff) => { ff.res = 0; },
        });
        f.say('Now I\'m fluent!', 80);
        game.fx.text(f.x, f.y - 190, 'FLUENT MODE!', '#f39c12', 1.4);
      }
    },
    onHit(info) {
      if (!info.attacker.hasBuff('fluent')) info.attacker.addResource(8);
    },
  },

  moves: {
    L: { name: '마이크 잽', damage: 26, startup: 3, recovery: 6 },
    H: { name: '하이톤 스트레이트', damage: 62, startup: 7 },
    S: { name: '스텝 킥', damage: 50, startup: 6, motion: [{ frame: 1, vx: 4 }] },
    jS: { name: '플라잉 킥', damage: 55, hitbox: { x: 5, y: -70, w: 80, h: 35 } },
  },

  specials: [
    {
      name: '단어 카드', command: '236L',
      description: '빠른 단어 카드를 날린다.',
      move: {
        startup: 9, active: 1, recovery: 18, hitbox: null, pose: 'cast',
        projectile: { text: ['vocab', 'idiom', 'apple', 'grammar', 'TOEIC'], shape: 'rect', w: 70, h: 30, vx: 11, damage: 45, hitstun: 15, color: '#fffbe6', glow: '#f39c12', font: 'bold 16px sans-serif' },
      },
    },
    {
      name: '리스닝 스텝', command: '214L',
      description: '사라졌다가 상대 등 뒤로 나타난다.',
      move: {
        startup: 20, active: 1, recovery: 12, hitbox: null, pose: 'stance', invincible: [1, 18],
        onFrame(f, game, m) {
          if (m.frame === 12) {
            const o = game.opponent(f);
            const side = Math.sign(f.x - o.x) || 1;
            f.x = IF.Util.clamp(o.x - side * 70, IF.CONFIG.STAGE_LEFT, IF.CONFIG.STAGE_RIGHT);
            f.facing = Math.sign(o.x - f.x) || f.facing;
            game.fx.text(f.x, f.y - 170, 'Behind you!', '#f39c12', 1);
            game.fx.dust(f.x, f.y);
          }
        },
      },
    },
    {
      name: '라이징 인토네이션', command: '623S',
      description: '억양처럼 솟구치는 대공 킥.',
      move: {
        startup: 5, active: 10, recovery: 22, damage: 90, launch: true, knockback: { x: 4, y: 13 },
        invincible: [1, 6], pose: 'kick', hitText: '↗ ?',
        hitbox: { x: 0, y: -170, w: 80, h: 140 },
        motion: [{ frame: 4, vx: 4, vy: -14 }],
      },
    },
    {
      name: '쉐도잉 러시', command: '236S',
      description: '말 따라하듯 4연타 돌진. 텐션 30 소모.',
      resourceCost: 30,
      move: {
        startup: 7, active: 20, recovery: 16, damage: 28, hits: 4, hitstun: 14, pose: 'flurry',
        hitbox: { x: 5, y: -140, w: 85, h: 90 },
        motion: [{ from: 5, to: 22, vx: 6 }],
      },
    },
  ],

  super: {
    name: 'Native Speed Talk',
    command: '236236*',
    description: '말풍선 6발을 원어민 속도로 쏟아낸다.',
    move: {
      startup: 8, active: 1, recovery: 50, hitbox: null, pose: 'cast', invincible: [1, 20],
      projectiles: [0, 1, 2, 3, 4, 5].map((i) => ({
        spawnFrame: 8 + i * 6,
        text: ['Blah', 'Yada', 'Like', 'Ya know', 'Totally', 'Literally'][i],
        shape: 'rect', w: 80, h: 34, vx: 12, y: -150 + (i % 3) * 30,
        damage: 40, hitstun: 22, clash: false, color: '#ffe0b3', glow: '#ff6b00', font: 'bold 17px sans-serif',
      })),
    },
  },
});
