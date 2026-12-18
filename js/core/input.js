/* 입력: 키보드 상태 + 플레이어별 입력 기록 / 커맨드(236L 등) 판정
 * 방향은 넘패드 표기 (캐릭터가 바라보는 방향 기준):
 *   7 8 9
 *   4 5 6     6 = 앞, 4 = 뒤, 2 = 아래, 8 = 위
 *   1 2 3
 */
(function (IF) {
  'use strict';

  class Keyboard {
    constructor() {
      this.down = new Set();
      this.pressed = new Set();
      if (typeof window !== 'undefined' && window.addEventListener) {
        window.addEventListener('keydown', (e) => {
          if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault();
          if (!this.down.has(e.code)) this.pressed.add(e.code);
          this.down.add(e.code);
        });
        window.addEventListener('keyup', (e) => this.down.delete(e.code));
        window.addEventListener('blur', () => this.down.clear());
      }
    }
    isDown(codes) { return [].concat(codes).some((c) => this.down.has(c)); }
    justPressed(codes) { return [].concat(codes).some((c) => this.pressed.has(c)); }
    endFrame() { this.pressed.clear(); }
  }

  class PlayerInput {
    constructor(keymap, keyboard) {
      this.keymap = keymap;
      this.kb = keyboard;
      this.virtual = null;   // AI 가 채우는 가상 입력 {up,down,left,right,L,H,S}
      this.history = [];     // 방향(넘패드) 기록
      this.prev = { L: false, H: false, S: false };
      this.cur = { dir: 5, fx: 0, v: 0, pressed: {}, held: {} };
    }

    readRaw() {
      if (this.virtual) return this.virtual;
      const m = this.keymap, k = this.kb;
      if (!m || !k) return {};
      // 한 프레임 안에 눌렀다 뗀 빠른 입력도 놓치지 않도록 justPressed 도 포함
      const on = (c) => k.isDown(c) || k.justPressed(c);
      return {
        up: on(m.up), down: on(m.down), left: on(m.left), right: on(m.right),
        L: on(m.L), H: on(m.H), S: on(m.S),
      };
    }

    update(facing) {
      const r = this.readRaw();
      const h = (r.right ? 1 : 0) - (r.left ? 1 : 0);
      const v = (r.up ? 1 : 0) - (r.down ? 1 : 0);
      const fx = h * facing;               // +1 앞 / -1 뒤
      const dir = 5 + fx + v * 3;
      const pressed = {}, held = {};
      for (const b of IF.BUTTONS) {
        held[b] = !!r[b];
        pressed[b] = !!r[b] && !this.prev[b];
        this.prev[b] = !!r[b];
      }
      this.cur = { dir, fx, v, pressed, held };
      this.history.push(dir);
      if (this.history.length > IF.CONFIG.INPUT_HISTORY) this.history.shift();
    }

    anyPressed() { return IF.BUTTONS.some((b) => this.cur.pressed[b]); }

    buttonMatch(button) {
      if (button === '*') return this.anyPressed();
      return !!this.cur.pressed[button];
    }

    // motion: '236' 같은 문자열. 최근 window 프레임 안에 순서대로 입력되었는지
    motionMatch(motion, win) {
      if (!motion) return true;
      win = win || IF.CONFIG.COMMAND_WINDOW + motion.length * 3;
      let idx = motion.length - 1;
      const h = this.history;
      for (let i = h.length - 1, n = 0; i >= 0 && n < win; i--, n++) {
        if (String(h[i]) === motion[idx]) {
          idx--;
          if (idx < 0) return true;
        }
      }
      return false;
    }

    commandMatch(parsed) {
      return this.buttonMatch(parsed.button) && this.motionMatch(parsed.motion);
    }

    // 66 / 44 대시: 방금 d 를 눌렀고, 직전 몇 프레임 안에 중립 -> d 가 있었음
    dashMatch(d) {
      const h = this.history, n = h.length;
      if (n < 3 || h[n - 1] !== d || h[n - 2] === d) return false;
      let sawNeutral = false;
      for (let i = n - 2, c = 0; i >= 0 && c < 14; i--, c++) {
        if (h[i] === 5) sawNeutral = true;
        else if (h[i] === d && sawNeutral) return true;
        else if (h[i] !== 5) return false;
      }
      return false;
    }
  }

  IF.Keyboard = Keyboard;
  IF.PlayerInput = PlayerInput;
})(window.IF = window.IF || {});
