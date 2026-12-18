/* 일타 파이터 - 전역 설정 / 조작키 */
(function (IF) {
  'use strict';

  IF.CONFIG = {
    WIDTH: 960,
    HEIGHT: 540,
    GROUND_Y: 470,
    STAGE_LEFT: 40,
    STAGE_RIGHT: 920,
    GRAVITY: 0.85,
    ROUND_TIME: 99,          // 초
    ROUNDS_TO_WIN: 2,
    FPS: 60,
    INPUT_HISTORY: 45,       // 입력 기록 프레임 수
    COMMAND_WINDOW: 20,      // 커맨드 입력 허용 프레임
    PUSH_WIDTH: 46,          // 캐릭터끼리 밀어내는 폭
    METER_MAX: 100,          // 필살기(초필) 게이지 최대치
    COMBO_SCALING: 0.1,      // 콤보 1히트당 데미지 감소율
    MIN_SCALING: 0.3,
    JUGGLE_LIMIT: 6,
    KNOCKDOWN_FRAMES: 40,
    GETUP_INVULN: 20,
    SUPER_FREEZE: 50,        // 초필살기 연출 정지 프레임
  };

  // 키 매핑 (KeyboardEvent.code). 배열이면 아무거나 눌러도 인식.
  IF.KEYMAPS = {
    p1: {
      up: 'KeyW', down: 'KeyS', left: 'KeyA', right: 'KeyD',
      L: 'KeyJ', H: 'KeyK', S: 'KeyL',
      start: ['Enter', 'Space'],
    },
    p2: {
      up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight',
      L: ['Numpad1', 'Comma'], H: ['Numpad2', 'Period'], S: ['Numpad3', 'Slash'],
      start: ['NumpadEnter', 'Numpad0'],
    },
  };

  IF.BUTTONS = ['L', 'H', 'S'];
  IF.BUTTON_NAMES = { L: '약공격', H: '강공격', S: '특수' };

  IF.Util = {
    clamp: (v, a, b) => Math.max(a, Math.min(b, v)),
    lerp: (a, b, t) => a + (b - a) * t,
    pick: (arr) => arr[Math.floor(Math.random() * arr.length)],
    rand: (a, b) => a + Math.random() * (b - a),
    overlap(a, b) {
      return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
    },
    // 얕은 병합 + 객체 필드 1단계 병합
    merge(base, over) {
      const out = Object.assign({}, base);
      if (!over) return out;
      for (const k of Object.keys(over)) {
        const v = over[k];
        if (v && typeof v === 'object' && !Array.isArray(v) && typeof v !== 'function' &&
            base[k] && typeof base[k] === 'object' && !Array.isArray(base[k])) {
          out[k] = Object.assign({}, base[k], v);
        } else {
          out[k] = v;
        }
      }
      return out;
    },
  };
})(window.IF = window.IF || {});
