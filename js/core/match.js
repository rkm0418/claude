/* 대전(매치) 진행: 라운드, 타이머, 히트스톱, 초필 연출, KO */
(function (IF) {
  'use strict';
  const C = IF.CONFIG;
  const { pick, clamp } = IF.Util;

  class Match {
    /**
     * @param {object} p1def 캐릭터 정의
     * @param {object} p2def 캐릭터 정의
     * @param {object} opts { keyboard, cpu: [bool,bool], cpuLevel, stage }
     */
    constructor(p1def, p2def, opts) {
      opts = opts || {};
      this.opts = opts;
      const kb = opts.keyboard || null;
      this.inputs = [new IF.PlayerInput(IF.KEYMAPS.p1, kb), new IF.PlayerInput(IF.KEYMAPS.p2, kb)];
      this.fighters = [new IF.Fighter(p1def, 0, this.inputs[0]), new IF.Fighter(p2def, 1, this.inputs[1])];
      const cpu = opts.cpu || [false, true];
      this.ai = this.fighters.map((f, i) => (cpu[i] ? new IF.AI(f, opts.cpuLevel) : null));
      this.stage = opts.stage || pick([p1def, p2def]).stage;
      this.fx = new IF.Effects();
      this.projectiles = [];
      this.frame = 0;
      this.round = 1;
      this.hitstop = 0;
      this.superFreeze = 0;
      this.superInfo = null;
      this.debug = false;
      this.winner = null;
      this.roundWinner = null;
      this.fighters.forEach((f) => f.hook('onInit', f, this));
      this.startRound();
    }

    sound(t) { if (!this.opts.silent) IF.Sound.play(t); }
    opponent(f) { return this.fighters[0] === f ? this.fighters[1] : this.fighters[0]; }

    startRound() {
      this.timer = C.ROUND_TIME;
      this.projectiles = [];
      this.hitstop = 0;
      this.superFreeze = 0;
      this.roundWinner = null;
      this.fighters.forEach((f) => {
        f.reset();
        f.setState('intro');
        f.hook('onRoundStart', f, this);
      });
      this.phase = 'intro';
      this.phaseFrame = 0;
      if (this.round === 1) {
        this.fighters[0].say(this.fighters[0].def.quotes.intro, 80);
      }
    }

    spawnProjectile(owner, spec, at) {
      if (!spec._norm) spec = IF.normalizeProjectile(spec, { startup: 0 });
      const p = new IF.Projectile(owner, spec, this, at);
      this.projectiles.push(p);
      return p;
    }

    // 캐릭터 스크립트에서 쓰기 쉬운 헬퍼: 원하는 위치에 폭발/장판 등 생성
    spawnAt(owner, spec, x, y) {
      return this.spawnProjectile(owner, spec, { x, y });
    }

    onSuper(f, sup) {
      this.superFreeze = C.SUPER_FREEZE;
      this.superInfo = { f, name: sup.name, quote: sup.quote ? (Array.isArray(sup.quote) ? pick(sup.quote) : sup.quote) : pick(f.def.quotes.super) };
      f.say(this.superInfo.quote, 120);
      this.fx.flash(f.def.visual.aura || '#fff', 10);
      this.sound('super');
    }

    onKO(loser, winner) {
      if (this.phase !== 'fight') return;
      loser.setState('ko');
      loser.move = null;
      loser.vy = -10; loser.y = Math.min(loser.y, C.GROUND_Y - 1);
      loser.vx = Math.sign(loser.x - winner.x || 1) * 5;
      this.roundWinner = winner;
      this.phase = 'ko';
      this.phaseFrame = 0;
      this.fx.shake(10, 30);
      this.fx.flash('#fff', 8);
      this.sound('ko');
    }

    timeOver() {
      const [a, b] = this.fighters;
      const ra = a.hp / a.maxHp, rb = b.hp / b.maxHp;
      this.roundWinner = ra === rb ? null : ra > rb ? a : b;
      this.phase = 'ko';
      this.phaseFrame = 0;
      this.timeUp = true;
    }

    update() {
      this.frame++;
      this.phaseFrame++;
      this.fx.update();

      // 입력은 정지 중에도 기록 (커맨드 선입력)
      this.fighters.forEach((f, i) => {
        if (this.ai[i]) this.ai[i].think(this);
        f.input.update(f.facing);
      });

      if (this.superFreeze > 0) { this.superFreeze--; return; }
      if (this.hitstop > 0) { this.hitstop--; return; }

      switch (this.phase) {
        case 'intro':
          if (this.phaseFrame === 45 && this.round === 1) this.fighters[1].say(this.fighters[1].def.quotes.intro, 80);
          if (this.phaseFrame >= (this.round === 1 ? 150 : 90)) {
            this.phase = 'fight';
            this.phaseFrame = 0;
            this.fighters.forEach((f) => f.setState('idle'));
          }
          this.stepWorld(false);
          break;
        case 'fight':
          this.timer -= 1 / C.FPS;
          this.stepWorld(true);
          if (this.timer <= 0 && this.phase === 'fight') this.timeOver();
          break;
        case 'ko': {
          // 슬로우 모션
          if (this.phaseFrame < 50 && this.phaseFrame % 3 !== 0) break;
          this.stepWorld(false);
          const w = this.roundWinner;
          if (w && this.phaseFrame > 70 && w.state !== 'win' && w.grounded && w.state !== 'ko') {
            w.move = null; w.setState('win'); w.say(w.def.quotes.win, 120);
          }
          if (this.phaseFrame >= 200) this.endRound();
          break;
        }
        case 'matchEnd':
          this.stepWorld(false);
          break;
      }
    }

    stepWorld(allowHits) {
      for (const f of this.fighters) f.update(this);
      for (const p of this.projectiles) p.update(this);
      this.separate();
      this.updateFacing();
      if (allowHits) IF.Combat.checkHits(this);
      this.projectiles = this.projectiles.filter((p) => !p.dead);
    }

    endRound() {
      const w = this.roundWinner;
      if (w) w.wins++;
      const champ = this.fighters.find((f) => f.wins >= C.ROUNDS_TO_WIN);
      if (champ) {
        this.winner = champ;
        this.phase = 'matchEnd';
        this.phaseFrame = 0;
        const loser = this.opponent(champ);
        if (loser.def.quotes.lose) loser.say(loser.def.quotes.lose, 200);
        return;
      }
      this.round++;
      this.timeUp = false;
      this.startRound();
    }

    separate() {
      const [a, b] = this.fighters;
      if (a.isDown || b.isDown) return;
      const ha = a.hurtbox(), hb = b.hurtbox();
      if (ha.y > hb.y + hb.h || hb.y > ha.y + ha.h) return;
      const dx = b.x - a.x;
      const minD = C.PUSH_WIDTH * (a.def.visual.bulk + b.def.visual.bulk) / 2;
      if (Math.abs(dx) >= minD) return;
      const dir = Math.sign(dx) || (a.facing > 0 ? 1 : -1);
      const push = (minD - Math.abs(dx)) / 2;
      a.x -= dir * push; b.x += dir * push;
      // 벽에 막히면 반대쪽을 더 밀어냄
      const L = C.STAGE_LEFT, R = C.STAGE_RIGHT;
      if (a.x < L) { b.x += L - a.x; a.x = L; }
      if (a.x > R) { b.x -= a.x - R; a.x = R; }
      if (b.x < L) { a.x += L - b.x; b.x = L; }
      if (b.x > R) { a.x -= b.x - R; b.x = R; }
      a.x = clamp(a.x, L, R); b.x = clamp(b.x, L, R);
    }

    updateFacing() {
      const [a, b] = this.fighters;
      for (const [f, o] of [[a, b], [b, a]]) {
        if ((f.controllable || f.state === 'intro') && f.grounded) {
          const s = Math.sign(o.x - f.x);
          if (s !== 0) f.facing = s;
        }
      }
    }
  }

  IF.Match = Match;
})(window.IF = window.IF || {});
