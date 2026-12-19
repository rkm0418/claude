# 강사 캐릭터 만들기 가이드

캐릭터 하나 = `IF.registerCharacter({...})` 호출 하나.
필수 필드는 `id`, `name` 두 개뿐이고, 나머지는 전부 기본값이 있다.
전체 필드가 주석으로 정리된 견본은 [`characters/_template.js`](../characters/_template.js).

```js
IF.registerCharacter({ id: 'social', name: '홍길동' });   // 이것만으로도 플레이 가능
```

## 기본 규칙

- **시간 = 프레임** (60프레임 = 1초)
- **좌표**: `x` 는 캐릭터가 바라보는 앞쪽이 +, `y` 는 발바닥 기준 위가 − (키 ≈ 150)
  - 머리 ≈ `-150`, 가슴 ≈ `-115`, 허리 ≈ `-75`, 발 ≈ `0`
- **커맨드**: 넘패드 표기 + 버튼
  ```
  7 8 9      6 = 앞, 4 = 뒤 (캐릭터가 보는 방향 기준)
  4 5 6      236L    = ↓↘→ + 약
  1 2 3      623H    = →↓↘ + 강
             214S    = ↓↙← + 특수
             236236* = ↓↘→↓↘→ + 아무 공격
  ```
  버튼은 `L`(약) `H`(강) `S`(특수) `*`(아무거나). 커맨드가 긴 기술이 먼저 판정된다.

## 개성을 만드는 4가지 층

### 1. 능력치 `stats`
체력, 걷기/대시 속도, 점프, 무게, 공격력/방어력 배율, 키. 숫자만 바꿔도 "느리고 단단한 강사", "빠르고 약한 강사"가 된다.

### 2. 기술 `moves` / `specials` / `super`
모든 기술은 같은 필드를 쓴다.

| 필드 | 의미 |
|---|---|
| `startup / active / recovery` | 발동 / 판정 유지 / 후딜 프레임 |
| `damage, hitstun, blockstun, hitstop` | 데미지, 맞은 경직, 가드 경직, 타격 정지 |
| `chip` | 가드 시 깎이는 데미지 (필살기는 기본 15%) |
| `level` | `mid` / `low`(앉아 가드) / `overhead`(서서 가드) / `unblockable` |
| `hitbox: {x,y,w,h}` | 공격 판정. `null` 이면 근접 판정 없음 |
| `knockback: {x,y}` | 밀려남. `launch: true` 면 띄움, `knockdown: true` 면 다운 |
| `hits, hitInterval` | 다단히트 |
| `motion` | `[{frame, vx, vy}]` 순간 속도 / `[{from, to, vx}]` 구간 이동 |
| `invincible: [a,b]` / `armor: [a,b]` | 무적 / 슈퍼아머 프레임 |
| `projectile` / `projectiles` | 발사체 (아래) |
| `pose` | 그림 포즈: `punch kick low uppercut cast slam flurry stance dash raise` |
| `cancelable` | 맞히면 필살기로 캔슬 가능 |
| `hitText, shake, sparkColor, quote` | 연출 (히트 글자, 화면 흔들림, 불꽃 색, 사용 대사) |
| `onStart / onFrame / onHit / onEnd` | 기술 전용 스크립트 |

필살기 항목에는 추가로 `air`(공중 사용), `resourceCost`(고유 게이지 소모), `condition(f, game)`(사용 조건)을 줄 수 있다.

**발사체** 필드: `text`(배열이면 랜덤), `shape`(`text circle rect burst custom`), `x, y, vx, vy, gravity, w, h, life, hits, color, glow, font`, `clash`(상쇄 여부), `onGround`, `onUpdate`, `onHit`, `draw` + 위의 히트 관련 필드 전부.

### 3. 고유 게이지 `resource` + 패시브 `passive`
캐릭터의 "규칙"을 만드는 곳. 훅 함수 안에서는 무엇이든 할 수 있다.

| 훅 | 시점 |
|---|---|
| `onInit(f, game)` / `onRoundStart(f, game)` | 매치 / 라운드 시작 |
| `onUpdate(f, game)` | 매 프레임 |
| `onHit(info)` | 내가 맞혔을 때 (데미지 적용 **전**, `info.damage` 수정 가능) |
| `onDamaged(info)` | 내가 맞았을 때 (`info.cancel = true` 로 무효화 가능) |
| `onBlock(info)` | 내가 가드했을 때 |
| `onMoveStart(f, move, game)` | 기술 시작 |

자주 쓰는 도구:

```js
f.addBuff({ id: 'rage', label: '분노', frames: 300, power: 1.3, speed: 1.1, defense: 0.9, dot: 0, color: '#f00' })
f.hasBuff('rage'); f.removeBuff('rage')
f.addResource(10); f.res; f.resMax       // 고유 게이지
f.addMeter(10); f.meter                   // 초필 게이지
f.say('대사')                             // 말풍선
f.doMove('counterHit', game)              // extraMoves 기술 발동
f.data.아무거나 = ...                      // 캐릭터 전용 자유 저장소 (라운드마다 초기화)

game.opponent(f)
game.spawnAt(f, { shape: 'burst', w: 100, h: 100, damage: 50, ... }, x, y)  // 원하는 위치에 판정 생성
game.fx.text(x, y, '글자', '#ff0', 1.2); game.fx.shake(6, 10); game.fx.burst(x, y, '#0f0', 60)
```

`dot` 을 가진 버프를 **상대**에게 걸면 지속 데미지 디버프가 된다 (과학 강사 `산화`).

### 4. 외형/연출 `visual`, `stage`, `quotes`
캐주얼 스틱맨 스타일로 코드가 그린다. `stick`(몸 색 = 캐릭터 대표색), 머리 모양/색, 넥타이, 펄럭이는 가운, 안경, 소품(지시봉/책/마커/플라스크/마이크), 선 굵기(`bulk`), 머리 크기(`headSize`), 공격 궤적 색(`aura`).
`stage.boardText` 는 그 강사의 홈 스테이지 칠판 문구. `quotes` 는 등장/승리/패배/초필/히트 대사.

더 바꾸고 싶으면 `drawExtra(ctx, f, P, api)` 로 덧그리거나 `draw` 로 완전히 교체 (스프라이트 이미지도 여기서 `ctx.drawImage` 로 가능).

## 예시 캐릭터에서 배울 수 있는 패턴

| 패턴 | 어디 |
|---|---|
| 스택이 쌓이면 다음 공격 강화 | `math.js` → `passive.onHit` |
| 마지막 타만 날리기 | `math.js` → `super.move.onHit` (`move.hitCount` 확인) |
| 게이지 가득 차면 자동 각성 버프 | `english.js` → `passive.onUpdate` |
| 순간이동 | `english.js` → `리스닝 스텝` `onFrame` |
| 시간차 다중 발사체 | `english.js` → `super.move.projectiles` (`spawnFrame`) |
| 반격기 (맞으면 무효 + 반격) | `korean.js` → `passive.onDamaged` + `extraMoves` |
| 슈퍼아머 중단기 | `korean.js` → `필독서 내려찍기` |
| 상대 머리 위에서 떨어지는 공격 | `korean.js` → `super.move.onFrame` + `game.spawnAt` |
| 바닥에 닿으면 폭발 | `science.js` → `projectile.onGround` |
| 상대에게 지속 데미지 디버프 | `science.js` → `passive.onHit` + `dot` 버프 |
| 자기 강화 기술 | `science.js` → `촉매 투여` |

## 확인 방법

- 정의가 잘못되면 등록이 거부되고 브라우저 콘솔에 이유가 나온다 (타이틀 화면에도 경고 표시).
- 대전 중 `F1` 로 판정 박스(파랑 = 피격, 빨강 = 공격)를 보면서 `hitbox` 를 조정하면 편하다.
- `ESC` 일시정지 화면에 기술표가 자동으로 만들어진다.
- `node --test tests/*.test.js` 로 모든 캐릭터끼리 CPU 대전을 돌려 오류가 없는지 확인.
