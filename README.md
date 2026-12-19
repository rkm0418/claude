# 일타 파이터 — 인강 강사 대난투 (2D 격투게임)

브라우저에서 바로 돌아가는 2D 격투게임 엔진 + 예시 강사 4명.
**캐릭터는 전부 데이터(JS 객체 하나)로 정의**하므로, 엔진 코드를 건드리지 않고 나만의 강사를 추가할 수 있다.

## 실행

빌드 없음. `index.html` 을 브라우저로 열면 끝.
(로컬 서버를 쓰고 싶으면 `python3 -m http.server` 후 http://localhost:8000)

## 조작

| | 1P | 2P |
|---|---|---|
| 이동 | W A S D | 방향키 |
| 약 / 강 / 특수 | J / K / L | 넘패드 1 2 3 (또는 , . /) |

- 뒤로 누르기 = 가드 (하단기는 앉아서, 점프 공격/중단기는 서서)
- 앞앞 = 대시, 뒤뒤 = 백스텝(잠깐 무적)
- 앉아 강 = 띄우기, 앉아 특수 = 다리걸기
- 약/강 공격이 맞거나 가드되면 필살기로 캔슬 가능
- 필살 게이지 100% → 초필살기 (전원 `↓↘→↓↘→ + 공격`)
- 대전 중 `ESC` = 일시정지 + 기술표, `F1` = 판정 박스 표시

## 예시 강사

| 강사 | 과목 | 타입 | 개성 (패시브) |
|---|---|---|---|
| 강적분 | 수학 | 밸런스 | 필살기 적중마다 증명 스택, 3스택이면 다음 필살기 1.6배 |
| 버터 정 | 영어 | 스피드 | 텐션 100이면 자동으로 Fluent Mode (속도·공격력 업), 순간이동 |
| 윤문학 | 국어 | 파워 | 가드할수록 강해짐, 슈퍼아머 내려찍기, 반격 자세 |
| 닥터 한 | 과학 | 설치/폭발 | 맞은 상대 산화(지속 데미지), 반응열 100이면 폭주 |

전부 가상의 인물이다.

## 그림 / 폰트

- 캐릭터는 캐주얼 스틱맨 스타일 (굵은 외곽선, 관절이 꺾이는 팔다리, 공격 궤적)
- 폰트: [주아체(Jua)](https://fonts.google.com/specimen/Jua) — SIL Open Font License, `fonts/` 에 포함되어 오프라인에서도 동작

## 나만의 강사 추가하기

1. `characters/_template.js` 를 복사 → `characters/내강사.js`
2. `id`, `name` 바꾸고 원하는 값 수정
3. `index.html` 의 캐릭터 구역에 `<script src="characters/내강사.js"></script>` 한 줄 추가
4. 새로고침

자세한 설명: [docs/CHARACTER_GUIDE.md](docs/CHARACTER_GUIDE.md)

## 구조

```
index.html              진입점 (스크립트 로드 순서)
js/core/config.js       화면 크기, 중력, 라운드 시간, 키 배치 등 전역 설정
js/core/registry.js     캐릭터 등록·기본값·검증  ← 캐릭터 데이터 형식의 기준
js/core/input.js        키보드 + 커맨드(236L 등) 판정
js/core/fighter.js      캐릭터 상태머신, 물리, 기술 진행, 버프
js/core/combat.js       발사체, 히트/가드/카운터/콤보 보정 처리
js/core/effects.js      파티클, 화면 흔들림, 효과음(WebAudio)
js/core/renderer.js     스틱맨·배경·HUD 그리기 (이미지 에셋 없음)
fonts/                  주아체 + 라이선스
js/core/ai.js           CPU (실제 키 입력을 흉내 냄)
js/core/match.js        라운드/타이머/KO/초필 연출
js/scenes/scenes.js     타이틀 / 캐릭터 선택 / 대전 화면
characters/*.js         강사 데이터
tests/engine.test.js    헤드리스 테스트
```

## 테스트

```
node --test tests/*.test.js
```

모든 캐릭터 등록 검증, 커맨드 판정, 가드/하단 판정, 패시브·반격기 동작, 그리고 모든 대진을 CPU끼리 끝까지 돌려 예외가 없는지 확인한다.
