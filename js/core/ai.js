/* CPU: 실제 키 입력(가상)을 만들어 내므로 사람과 똑같은 커맨드 판정을 통과한다. */
(function (IF) {
  'use strict';
  const { pick } = IF.Util;

  class AI {
    constructor(fighter, level) {
      this.f = fighter;
      this.level = level == null ? 0.6 : level;  // 0 ~ 1
      this.queue = [];
      this.hold = null;
      this.wait = 0;
    }

    keysFor(digit, facing, button) {
      const d = Number(digit) - 1;
      const row = Math.floor(d / 3), col = d % 3;   // row 0 = 아래, 2 = 위 / col 0 = 뒤, 2 = 앞
      const v = {};
      if (row === 0) v.down = true;
      if (row === 2) v.up = true;
      const fwd = facing > 0 ? 'right' : 'left', back = facing > 0 ? 'left' : 'right';
      if (col === 2) v[fwd] = true;
      if (col === 0) v[back] = true;
      if (button) v[button === '*' ? 'L' : button] = true;
      return v;
    }

    queueCommand(cmd) {
      const p = typeof cmd === 'string' ? IF.parseCommand(cmd) : cmd;
      const facing = this.f.facing;
      const motion = p.motion || '5';
      for (let i = 0; i < motion.length; i++) {
        const last = i === motion.length - 1;
        this.queue.push(this.keysFor(motion[i], facing));
        this.queue.push(this.keysFor(motion[i], facing, last ? p.button : null));
      }
      this.queue.push({});
    }

    press(button, dirDigit) {
      this.queue.push(this.keysFor(dirDigit || 5, this.f.facing));
      this.queue.push(this.keysFor(dirDigit || 5, this.f.facing, button));
      this.queue.push({});
    }

    holdKeys(digit, frames) { this.hold = { digit, frames }; }

    think(game) {
      const f = this.f, o = game.fighters.find((x) => x !== f);
      const inp = f.input;
      if (game.phase !== 'fight') { inp.virtual = {}; return; }
      if (this.queue.length) { inp.virtual = this.queue.shift(); return; }

      const dist = Math.abs(o.x - f.x);
      const lv = this.level;

      // 방어 판단 (상대 공격/발사체가 다가올 때)
      const threat = (o.move && o.move.frame <= o.move.def.startup + o.move.def.active && dist < 260) ||
        game.projectiles.some((p) => p.owner === o && Math.abs(p.x - f.x) < 180 && Math.sign(p.vx) === Math.sign(f.x - p.x));
      if ((threat || f.state === 'blockstun') && Math.random() < 0.35 + lv * 0.6) {
        const low = o.move && o.move.def.level === 'low';
        inp.virtual = this.keysFor(low ? 1 : 4, f.facing);
        this.hold = null;
        return;
      }

      if (this.hold && this.hold.frames-- > 0) { inp.virtual = this.keysFor(this.hold.digit, f.facing); return; }
      this.hold = null;

      if (this.wait > 0) { this.wait--; inp.virtual = {}; return; }
      if (!f.controllable) { inp.virtual = {}; return; }

      const d = f.def;
      const projSpecials = d.specials.filter((s) => s.move.projectiles.length && !s.air && (!s.resourceCost || f.res >= s.resourceCost));
      const otherSpecials = d.specials.filter((s) => !s.move.projectiles.length && !s.air && (!s.resourceCost || f.res >= s.resourceCost));
      const r = Math.random();

      // 초필살기
      if (d.super && f.meter >= d.super.cost && dist < 330 && r < 0.05 + lv * 0.1) { this.queueCommand(d.super.parsed); return; }

      if (dist > 300) {
        if (projSpecials.length && r < 0.03 + lv * 0.03) this.queueCommand(pick(projSpecials).parsed);
        else if (r < 0.015) { this.queue.push(this.keysFor(6, f.facing), {}, this.keysFor(6, f.facing), {}); }
        else this.holdKeys(6, 10 + Math.floor(Math.random() * 20));
      } else if (dist > 130) {
        if (r < 0.03) this.holdKeys(9, 4);
        else if (projSpecials.length && r < 0.06) this.queueCommand(pick(projSpecials).parsed);
        else if (r < 0.1) this.holdKeys(4, 15);
        else this.holdKeys(6, 8);
      } else {
        // 근접
        if (r < 0.2 + lv * 0.3) {
          const roll = Math.random();
          if (otherSpecials.length && roll < 0.25) this.queueCommand(pick(otherSpecials).parsed);
          else if (roll < 0.45) { this.press('L'); this.queue.push({}, {}); this.press('H'); if (otherSpecials.length && Math.random() < lv) this.queueCommand(pick(otherSpecials).parsed); }
          else if (roll < 0.6) this.press('S', 2);
          else if (roll < 0.75) this.press('H', 2);
          else this.press(pick(['L', 'H', 'S']));
          this.wait = Math.floor((1 - lv) * 20);
        } else if (r < 0.6) {
          this.holdKeys(4, 10);
        } else {
          inp.virtual = {};
          this.wait = 4;
        }
      }
      inp.virtual = this.queue.length ? this.queue.shift() : this.hold ? this.keysFor(this.hold.digit, f.facing) : {};
    }
  }

  IF.AI = AI;
})(window.IF = window.IF || {});
