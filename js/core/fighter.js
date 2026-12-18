/* 파이터: 상태머신 + 물리 + 기술 진행 */
(function (IF) {
  'use strict';
  const C = IF.CONFIG;
  const { clamp, pick } = IF.Util;

  const CONTROLLABLE = new Set(['idle', 'walk', 'crouch']);

  class Fighter {
    constructor(def, side, input) {
      this.def = def;
      this.side = side;            // 0 = 1P, 1 = 2P
      this.input = input;
      this.wins = 0;
      this.reset();
    }

    reset() {
      const s = this.def.stats;
      this.x = this.side === 0 ? 280 : C.WIDTH - 280;
      this.y = C.GROUND_Y;
      this.vx = 0; this.vy = 0;
      this.facing = this.side === 0 ? 1 : -1;
      this.maxHp = s.maxHp;
      this.hp = s.maxHp;
      this.displayHp = s.maxHp;    // 체력바 잔상
      this.meter = this.meter || 0;
      this.state = 'idle';
      this.stateFrame = 0;
      this.move = null;
      this.stun = 0;
      this.invuln = 0;
      this.juggle = 0;
      this.comboTaken = 0;
      this.comboDamage = 0;
      this.airAttackUsed = false;
      this.crouching = false;
      this.blocking = false;
      this.buffs = [];
      this.mods = { power: 1, speed: 1, defense: 1 };
      this.bubble = null;
      this.flash = 0;
      this.data = {};              // 캐릭터 고유 데이터 저장 공간
      const r = this.def.resource;
      this.res = r ? r.start : 0;
      this.resMax = r ? r.max : 0;
    }

    get grounded() { return this.y >= C.GROUND_Y && this.vy >= 0; }
    get height() { return 150 * this.def.stats.height; }
    get controllable() { return CONTROLLABLE.has(this.state); }
    get isDown() { return this.state === 'knockdown' || this.state === 'ko'; }

    setState(s) { this.state = s; this.stateFrame = 0; }

    say(text, frames) {
      if (!text) return;
      if (Array.isArray(text)) text = pick(text);
      if (!text) return;
      this.bubble = { text, frames: frames || 90 };
    }

    // ---- 버프/디버프 ----
    addBuff(b) {
      const buff = Object.assign({ id: 'buff' + Math.random(), frames: 300, power: 1, speed: 1, defense: 1, dot: 0, label: null, color: '#ffd166' }, b, { age: 0 });
      this.buffs = this.buffs.filter((x) => x.id !== buff.id);
      this.buffs.push(buff);
      this.recalcMods();
      return buff;
    }
    removeBuff(id) {
      const b = this.buffs.find((x) => x.id === id);
      this.buffs = this.buffs.filter((x) => x.id !== id);
      if (b && b.onEnd) b.onEnd(this);
      this.recalcMods();
    }
    hasBuff(id) { return this.buffs.some((b) => b.id === id); }
    recalcMods() {
      const m = { power: this.def.stats.power, speed: 1, defense: this.def.stats.defense };
      for (const b of this.buffs) { m.power *= b.power; m.speed *= b.speed; m.defense *= b.defense; }
      this.mods = m;
    }

    addResource(n) {
      if (!this.def.resource) return;
      this.res = clamp(this.res + n, 0, this.resMax);
    }
    addMeter(n) { this.meter = clamp(this.meter + n, 0, C.METER_MAX); }

    hook(name, ...args) {
      const fn = this.def.passive && this.def.passive[name];
      if (typeof fn === 'function') return fn(...args);
    }

    // ---- 박스 ----
    hurtbox() {
      if (this.state === 'knockdown' || this.state === 'ko') return { x: this.x - 50, y: this.y - 30, w: 100, h: 30 };
      const h = this.crouching ? this.height * 0.62 : this.height;
      const w = 50 * this.def.visual.bulk;
      return { x: this.x - w / 2, y: this.y - h, w, h };
    }

    boxToWorld(b) {
      const x = this.facing === 1 ? this.x + b.x : this.x - b.x - b.w;
      return { x, y: this.y + b.y, w: b.w, h: b.h };
    }

    hitbox() {
      const m = this.move;
      if (!m || !m.def.hitbox || !this.moveActive()) return null;
      return this.boxToWorld(m.def.hitbox);
    }

    moveActive() {
      const m = this.move;
      if (!m) return false;
      return m.frame > m.def.startup && m.frame <= m.def.startup + m.def.active;
    }

    canMoveHit() {
      const m = this.move;
      if (!this.moveActive() || m.hitCount >= m.def.hits) return false;
      return m.frame - m.lastHitFrame >= m.def.hitInterval;
    }

    // ---- 기술 시작 ----
    startMove(def, game) {
      this.move = { def, frame: 0, hitCount: 0, lastHitFrame: -999, connected: false };
      this.setState('attack');
      if (this.grounded) this.vx = 0;
      if (def.quote) this.say(def.quote, 70);
      if (def.kind !== 'normal' && game) game.sound('special');
      else if (game) game.sound('swing');
      if (def.onStart) def.onStart(this, game, this.move);
      this.hook('onMoveStart', this, this.move, game);
    }

    // extraMoves 에 정의한 기술을 직접 시작 (훅에서 사용)
    doMove(key, game) {
      const mv = this.def.extraMoves[key];
      if (!mv) { console.warn(`[${this.def.id}] extraMoves.${key} 없음`); return false; }
      this.startMove(mv, game);
      return true;
    }

    tryAttack(game, specialsOnly) {
      const d = this.def, inp = this.input;
      // 초필살기
      if (d.super && this.meter >= d.super.cost && inp.commandMatch(d.super.parsed) &&
          (d.super.air ? true : this.grounded) &&
          (!d.super.condition || d.super.condition(this, game))) {
        this.meter -= d.super.cost;
        this.startMove(d.super.move, game);
        game.onSuper(this, d.super);
        return true;
      }
      // 필살기
      for (const sp of d.specialsOrdered) {
        if (!this.grounded && !sp.air) continue;
        if (this.grounded && sp.air === 'only') continue;
        if (sp.resourceCost && this.res < sp.resourceCost) continue;
        if (sp.condition && !sp.condition(this, game)) continue;
        if (inp.commandMatch(sp.parsed)) {
          if (sp.resourceCost) this.res -= sp.resourceCost;
          this.startMove(sp.move, game);
          return true;
        }
      }
      if (specialsOnly) return false;
      // 노멀기
      for (const b of ['H', 'S', 'L']) {
        if (!inp.cur.pressed[b]) continue;
        let key;
        if (!this.grounded) {
          if (this.airAttackUsed) return false;
          key = 'j' + b;
          this.airAttackUsed = true;
        } else {
          key = (inp.cur.v < 0 ? 'c' : '') + b;
        }
        this.crouching = key[0] === 'c';
        this.startMove(this.def.moves[key], game);
        return true;
      }
      return false;
    }

    // ---- 메인 업데이트 ----
    update(game) {
      const s = this.def.stats, inp = this.input.cur;
      this.stateFrame++;
      this.invulnLite = false;
      if (this.invuln > 0) this.invuln--;
      if (this.flash > 0) this.flash--;
      if (this.bubble && --this.bubble.frames <= 0) this.bubble = null;
      if (this.displayHp > this.hp) this.displayHp = Math.max(this.hp, this.displayHp - this.maxHp * 0.006);
      else this.displayHp = this.hp;

      this.updateBuffs(game);
      this.hook('onUpdate', this, game);

      const speed = this.mods.speed;
      switch (this.state) {
        case 'idle': case 'walk': case 'crouch': {
          this.blocking = false;
          this.airAttackUsed = false;
          if (this.comboTaken && this.state !== 'hitstun') { this.comboTaken = 0; this.comboDamage = 0; this.juggle = 0; }
          if (this.tryAttack(game)) break;
          if (inp.v > 0) {
            this.vy = -s.jumpPower;
            this.vx = inp.fx * this.facing * s.jumpSpeed * speed;
            this.y -= 1;
            this.setState('jump');
            break;
          }
          if (this.input.dashMatch(6)) { this.setState('dash'); this.data._dashDir = 1; break; }
          if (this.input.dashMatch(4)) { this.setState('dash'); this.data._dashDir = -1; break; }
          if (inp.v < 0) {
            this.crouching = true;
            this.vx = 0;
            if (this.state !== 'crouch') this.setState('crouch');
          } else if (inp.fx !== 0) {
            this.crouching = false;
            this.vx = inp.fx * this.facing * (inp.fx > 0 ? s.walkSpeed : s.backSpeed) * speed;
            if (this.state !== 'walk') this.setState('walk');
          } else {
            this.crouching = false;
            this.vx = 0;
            if (this.state !== 'idle') this.setState('idle');
          }
          break;
        }
        case 'dash': {
          const dir = this.data._dashDir || 1;
          const t = this.stateFrame;
          const dur = dir > 0 ? 16 : 18;
          this.vx = dir * this.facing * s.dashSpeed * speed * (1 - t / dur) * (dir < 0 ? 0.9 : 1);
          if (dir < 0 && t < 8) this.invulnLite = true;
          if (t > 6 && dir > 0 && this.tryAttack(game)) break;
          if (t >= dur) { this.vx = 0; this.setState('idle'); }
          break;
        }
        case 'jump': {
          if (!this.airAttackUsed && this.tryAttack(game)) break;
          if (this.grounded && this.stateFrame > 2) this.land(game);
          break;
        }
        case 'attack':
          this.updateMove(game);
          break;
        case 'hitstun': case 'blockstun':
          this.stun--;
          if (this.grounded) this.vx *= 0.82;
          if (this.stun <= 0) {
            this.setState(this.crouching && this.state === 'blockstun' ? 'crouch' : 'idle');
            this.blocking = false;
          }
          break;
        case 'airHit':
          if (this.grounded && this.stateFrame > 2) {
            this.vx = 0; this.vy = 0;
            this.setState('knockdown');
            game.fx.shake(3, 6);
            game.sound('land');
          }
          break;
        case 'knockdown':
          this.vx *= 0.8;
          if (this.stateFrame >= C.KNOCKDOWN_FRAMES) {
            this.invuln = C.GETUP_INVULN;
            this.juggle = 0;
            this.setState('idle');
          }
          break;
        case 'ko':
          if (this.grounded) this.vx *= 0.85;
          break;
        case 'win': case 'intro':
          this.vx = 0;
          break;
      }

      // 물리
      this.x += this.vx;
      if (!this.grounded || this.vy < 0) {
        this.vy += C.GRAVITY * s.weight;
        this.y += this.vy;
        if (this.y >= C.GROUND_Y) { this.y = C.GROUND_Y; this.vy = 0; }
      }
      this.x = clamp(this.x, C.STAGE_LEFT, C.STAGE_RIGHT);
    }

    land(game) {
      this.vx = 0; this.vy = 0;
      this.airAttackUsed = false;
      this.move = null;
      this.setState('idle');
      if (game) game.fx.dust(this.x, this.y);
    }

    updateMove(game) {
      const m = this.move;
      if (!m) { this.setState('idle'); return; }
      const d = m.def;
      m.frame++;

      // 이동
      if (d.motion) {
        for (const mo of d.motion) {
          if (mo.frame != null && mo.frame === m.frame) {
            if (mo.vx != null) this.vx = mo.vx * this.facing * this.mods.speed;
            if (mo.vy != null) { this.vy = mo.vy; if (mo.vy < 0) this.y -= 1; }
          } else if (mo.from != null && m.frame >= mo.from && m.frame <= mo.to) {
            if (mo.vx != null) this.vx = mo.vx * this.facing * this.mods.speed;
            if (mo.vy != null) this.vy = mo.vy;
          }
        }
      } else if (this.grounded) {
        this.vx *= 0.7;
      }

      // 발사체
      for (const p of d.projectiles) {
        if (p.spawnFrame === m.frame) game.spawnProjectile(this, p);
      }

      if (d.onFrame) d.onFrame(this, game, m);

      // 캔슬 (노멀 -> 필살)
      if (d.cancelable && m.connected && m.frame > d.startup && this.tryAttack(game, true)) return;

      // 공중 기술 중 착지
      const wasAir = d.id && d.id[0] === 'j';
      if (wasAir && this.grounded && m.frame > 1) {
        this.move = null;
        this.land(game);
        return;
      }

      if (m.frame >= d.total) {
        if (d.onEnd) d.onEnd(this, game, m);
        this.move = null;
        if (this.grounded) this.setState(this.input.cur.v < 0 ? 'crouch' : 'idle');
        else { this.setState('jump'); this.airAttackUsed = true; }
        if (this.state === 'idle') this.crouching = false;
      }
    }

    isInvincible() {
      if (this.invuln > 0 || this.invulnLite) return true;
      const m = this.move;
      if (m && m.def.invincible && m.frame >= m.def.invincible[0] && m.frame <= m.def.invincible[1]) return true;
      if (this.state === 'airHit' && this.juggle >= C.JUGGLE_LIMIT) return true;
      if (this.state === 'knockdown' || this.state === 'ko') return true;
      return false;
    }

    hasArmor() {
      const m = this.move;
      return !!(m && m.def.armor && m.frame >= m.def.armor[0] && m.frame <= m.def.armor[1]);
    }

    // 가드 가능? (attackerX: 공격 오는 쪽)
    tryBlock(level, attackerX) {
      if (level === 'unblockable') return false;
      if (!(this.controllable || this.state === 'blockstun')) return false;
      if (!this.grounded) return false;
      const inp = this.input.cur;
      const towards = Math.sign(attackerX - this.x) || this.facing;
      // 공격이 오는 방향 반대로 누르고 있어야 가드
      const h = inp.fx * this.facing;   // 월드 기준 가로 입력
      if (h === 0 || Math.sign(h) === towards) return false;
      const crouch = inp.v < 0;
      if (level === 'low' && !crouch) return false;
      if (level === 'overhead' && crouch) return false;
      this.crouching = crouch;
      return true;
    }

    updateBuffs(game) {
      if (!this.buffs.length) return;
      let changed = false;
      for (const b of this.buffs) {
        b.age++;
        if (b.dot && b.age % 30 === 0 && this.hp > 1 && this.state !== 'ko') {
          this.hp = Math.max(1, this.hp - b.dot);
          game.fx.text(this.x, this.y - this.height - 10, `-${b.dot}`, b.color, 0.8);
        }
        if (b.onTick) b.onTick(this, game, b);
      }
      const expired = this.buffs.filter((b) => b.age >= b.frames);
      if (expired.length) {
        this.buffs = this.buffs.filter((b) => b.age < b.frames);
        expired.forEach((b) => b.onEnd && b.onEnd(this, game));
        changed = true;
      }
      if (changed) this.recalcMods();
    }
  }

  IF.Fighter = Fighter;
})(window.IF = window.IF || {});
