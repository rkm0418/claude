/* =====================================================================
 *  새 강사 캐릭터 템플릿
 *  1) 이 파일을 복사해서 characters/내캐릭터.js 로 저장
 *  2) id 를 다른 캐릭터와 겹치지 않게 바꾸기
 *  3) index.html 의 "캐릭터" 구역에 <script src="characters/내캐릭터.js"></script> 추가
 *  4) 브라우저 새로고침 → 캐릭터 선택 화면에 등장
 *
 *  필수는 id 와 name 뿐. 나머지는 빼면 기본값이 들어간다.
 *  좌표 규칙: x = 캐릭터가 바라보는 앞쪽(+), y = 발바닥 기준 위쪽이 음수(-)
 *            키 150 정도 (머리 꼭대기 ≈ -165, 가슴 ≈ -115, 허리 ≈ -75)
 *  시간 단위: 프레임 (60프레임 = 1초)
 *  커맨드: 넘패드 표기 + 버튼 → '236L' = ↓↘→ + 약
 *           7 8 9 / 4 5 6 / 1 2 3  (6 = 앞, 4 = 뒤)
 *           버튼: L(약) H(강) S(특수) *(아무 공격)
 * ===================================================================== */
IF.registerCharacter({
  id: 'my_teacher',              // ★ 필수. 영문/숫자, 다른 캐릭터와 달라야 함
  name: '홍길동',                // ★ 필수. 표시 이름
  title: '사회탐구 강사',         // 이름 옆 칭호
  subject: '사회',               // 선택 화면 왼쪽 위 과목 태그
  description: '한 줄 소개. 선택 화면에 표시된다.',

  // ---------------- 능력치 ----------------
  stats: {
    maxHp: 1000,      // 체력
    walkSpeed: 3.2,   // 앞으로 걷기
    backSpeed: 2.6,   // 뒤로 걷기
    dashSpeed: 9,     // 앞앞 / 뒤뒤 대시
    jumpPower: 16,    // 점프 높이
    jumpSpeed: 4,     // 대각선 점프 가로 속도
    weight: 1.0,      // 중력 배율 (클수록 빨리 떨어짐)
    defense: 1.0,     // 받는 데미지 = 데미지 / defense
    power: 1.0,       // 주는 데미지 배율
    height: 1.0,      // 키 (그림 + 피격 판정 크기)
  },

  // ---------------- 외형 (캐주얼 스틱맨, 이미지 없이 코드로 그림) ----------------
  visual: {
    stick: '#3d7bff',     // ★ 스틱맨 몸 색 (캐릭터 대표색). 없으면 suit 색 사용
    ink: '#1b1b2f',       // 외곽선 색
    headSize: 1.0,        // 머리 크기 배율
    skin: '#f2c9a0',
    hair: '#222222',      // 머리 위 실루엣 색
    hairStyle: 'short',   // short | long | bald | spiky | bun | wavy
    suit: '#2b3a67',      // 상의
    pants: '#1d2333',
    shirt: '#ffffff',
    tie: '#c0392b',       // 몸통 위 넥타이 (null 이면 없음)
    coat: false,          // true 또는 색상('#fff') → 뒤로 펄럭이는 가운
    glasses: false,
    prop: 'marker',       // pointer(지시봉) | book | marker | flask | mic | none
    propColor: null,
    bulk: 1.0,            // 선 굵기 = 체격 (0.8 ~ 1.3)
    aura: '#ffd166',      // 초필 연출 / 공격 궤적 / 히트 이펙트 색
  },

  // ---------------- 전용 스테이지 (칠판 문구) ----------------
  stage: {
    name: '사탐 강의실',
    boardText: ['칠판 1줄', '칠판 2줄', '★ 시험에 나온다 ★'],
    wallColor: '#3b4a5a',
    boardColor: '#24473a',
  },

  // ---------------- 대사 (배열이면 랜덤) ----------------
  quotes: {
    intro: ['수업 시작합니다.'],
    win: ['오늘 수업은 여기까지.'],
    lose: ['...보강 잡겠습니다.'],
    super: ['이건 시험에 나온다!'],   // 초필 사용 시
    hit: ['여기 밑줄!'],              // 공격 적중 시 가끔
  },

  // ---------------- 고유 게이지 (선택) ----------------
  // 체력바 아래에 표시. f.res 로 읽고 f.addResource(n) 으로 증감.
  resource: { name: '열정', max: 100, start: 0, color: '#ff9f43' },

  // ---------------- 노멀기 (선택, 없으면 기본 기술) ----------------
  // 키: L H S (서서) / cL cH cS (앉아서) / jL jH jS (점프)
  // 아래 "기술 필드" 를 그대로 쓸 수 있다. 바꾸고 싶은 값만 적으면 됨.
  moves: {
    L: { name: '마커 콕', damage: 30 },
    H: { name: '교재 후려치기', damage: 75, pose: 'slam' },
  },

  // ---------------- 필살기 ----------------
  specials: [
    {
      name: '판서 투척',
      command: '236L',
      description: '기술표에 표시되는 설명',
      // air: true,          // 공중에서도 사용 ('only' 면 공중 전용)
      // resourceCost: 30,   // 고유 게이지 소모
      // condition: (f, game) => f.hp < f.maxHp * 0.5,   // 사용 조건
      move: {
        // ===== 기술 필드 (노멀기/필살기/초필 공통) =====
        startup: 12,        // 발동까지 프레임
        active: 1,          // 판정 유지 프레임
        recovery: 22,       // 후딜
        hitbox: null,       // 근접 판정 없음 (발사체만)
        pose: 'cast',       // punch | kick | low | uppercut | cast | slam | flurry | stance | dash | raise
        projectile: {
          text: ['A', 'B', 'C'],   // 글자 (배열이면 랜덤)
          shape: 'text',           // text | circle | rect | burst | custom
          vx: 8, vy: 0, gravity: 0,
          w: 36, h: 36,
          damage: 60, hitstun: 18,
          color: '#ffffff', glow: '#ffd166',
          font: 'bold 30px sans-serif',
          // hits: 2, hitCooldown: 10,      // 다단히트
          // onGround: (p, game) => {},     // 바닥에 닿을 때
          // onHit: (info) => {},           // 맞혔을 때
        },
      },
    },
    {
      name: '열정 어퍼',
      command: '623H',
      move: {
        startup: 4, active: 10, recovery: 30,
        damage: 100,
        hitstun: 20, blockstun: 12, hitstop: 12,
        level: 'mid',              // mid | low(앉아 가드) | overhead(서서 가드) | unblockable
        launch: true,              // 띄우기
        knockback: { x: 3, y: 13 },
        invincible: [1, 8],        // 1~8프레임 무적
        // armor: [1, 10],         // 슈퍼아머
        hitbox: { x: 5, y: -190, w: 60, h: 150 },
        motion: [{ frame: 4, vx: 3, vy: -13 }],   // 4프레임째 위로 점프
        // motion: [{ from: 5, to: 20, vx: 10 }],  // 5~20프레임 동안 앞으로 이동
        // hits: 3, hitInterval: 4,                 // 다단히트
        hitText: '열정!',          // 히트 시 뜨는 글자
        shake: 5,                  // 화면 흔들림
        quote: '일어나!',          // 사용 시 말풍선
        // onStart(f, game, move) {},
        // onFrame(f, game, move) { if (move.frame === 10) {...} },
        // onHit(info) { info.damage *= 2; },
      },
    },
  ],

  // ---------------- 초필살기 (필살 게이지 100%) ----------------
  super: {
    name: '전 범위 총정리',
    command: '236236*',
    description: '5연타 후 날려버린다.',
    move: {
      startup: 6, active: 30, recovery: 30,
      damage: 40, hits: 5, hitInterval: 6,
      invincible: [1, 10],
      pose: 'flurry',
      hitbox: { x: 10, y: -150, w: 100, h: 110 },
      motion: [{ from: 1, to: 6, vx: 8 }],
    },
  },

  // ---------------- 훅에서만 쓰는 기술 (선택) ----------------
  // f.doMove('키', game) 로 시작. 반격기, 파생기 등에 사용.
  extraMoves: {
    // followUp: { name: '추가타', startup: 3, active: 4, recovery: 15, damage: 80 },
  },

  // ---------------- 패시브 (캐릭터 개성의 핵심) ----------------
  // 모든 훅은 선택. info 객체 필드:
  //   info.attacker / info.defender / info.move / info.projectile / info.game
  //   info.damage (수정 가능) / info.hitstun / info.knockback / info.launch / info.knockdown
  //   info.blocked / info.counter / info.combo / info.cancel (true 면 이 공격 무효)
  // 파이터(f) 에서 자주 쓰는 것:
  //   f.hp, f.maxHp, f.meter, f.res, f.x, f.y, f.facing, f.state, f.move, f.data(자유 저장소)
  //   f.addBuff({ id, label, frames, power, speed, defense, dot, color, onTick, onEnd })
  //   f.hasBuff(id), f.removeBuff(id), f.addResource(n), f.addMeter(n), f.say('대사')
  //   f.doMove('extraMoves 키', game)
  // game 에서 자주 쓰는 것:
  //   game.opponent(f), game.spawnAt(f, 발사체스펙, x, y), game.fx.text(x, y, '글자', '#색', 크기)
  //   game.fx.shake(세기, 프레임), game.fx.burst(x, y, '#색', 반경)
  passive: {
    name: '열정 강의',
    description: '공격을 맞힐 때마다 열정 +10. 100이 되면 5초간 공격력 1.3배.',
    onInit(f, game) {},                // 매치 시작
    onRoundStart(f, game) {},          // 라운드 시작
    onUpdate(f, game) {                // 매 프레임
      if (f.res >= f.resMax && !f.hasBuff('passion')) {
        f.res = 0;
        f.addBuff({ id: 'passion', label: '열정 폭발', frames: 300, power: 1.3, color: '#ff9f43' });
        f.say('불타오른다!');
      }
    },
    onHit(info) {                      // 내가 때렸을 때 (데미지 적용 전)
      info.attacker.addResource(10);
    },
    onDamaged(info) {},                // 내가 맞았을 때 (데미지 적용 전)
    onBlock(info) {},                  // 내가 가드했을 때
    onMoveStart(f, move, game) {},     // 기술을 시작할 때
  },

  // ---------------- 그림 직접 그리기 (고급, 선택) ----------------
  // drawExtra: 기본 그림 위에 덧그림 (모자, 이펙트 등). P = 관절 좌표(head, neck, hip, handF, handB, footF, footB)
  // drawExtra(ctx, f, P, api) {
  //   ctx.fillStyle = '#000';
  //   ctx.fillRect(P.head[0] - 18, P.head[1] - 26, 36, 8);   // 모자 챙
  // },
  // draw(ctx, f, P, api) { ... }   // 기본 그림을 완전히 대체 (스프라이트 이미지 등)
});
