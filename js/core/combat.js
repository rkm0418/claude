/* 발사체 + 히트 판정/처리 */
(function (IF) {
  'use strict';
  const C = IF.CONFIG;
  const { overlap, pick } = IF.Util;

  class Projectile {
    constructor(owner, spec, game, at) {
      this.owner = owner;
      this.spec = spec;
      this.facing = owner.facing;
      this.x = at ? at.x : owner.x + spec.x * owner.facing;
      this.y = at ? at.y : owner.y + spec.y;
      this.vx = spec.vx * owner.facing;
      this.vy = spec.vy;
      this.w = spec.w; this.h = spec.h;
      this.life = spec.life;
      this.hitsLeft = spec.hits;
      this.cooldown = 0;
      this.age = 0;
      this.dead = false;
      this.data = {};
      this.text = Array.isArray(spec.text) ? pick(spec.text) : spec.text;
      this.game = game;
    }
    box() { return { x: this.x - this.w / 2, y: this.y - this.h / 2, w: this.w, h: this.h }; }
    update(game) {
      this.age++;
      if (this.cooldown > 0) this.cooldown--;
      this.vy += this.spec.gravity;
      this.x += this.vx;
      this.y += this.vy;
      if (this.spec.onUpdate) this.spec.onUpdate(this, game);
      if (this.y + this.h / 2 >= C.GROUND_Y && this.vy > 0) {
        if (this.spec.onGround) this.spec.onGround(this, game);
        if (this.spec.destroyOnGround) this.dead = true;
        else { this.y = C.GROUND_Y - this.h / 2; this.vy = 0; }
      }
      if (--this.life <= 0 || this.x < -100 || this.x > C.WIDTH + 100) this.dead = true;
    }
  }

  // info 객체: 패시브/기술 훅에서 수정 가능
  function resolveHit(game, attacker, defender, hit, source) {
    if (defender.isInvincible()) return false;
    const fromX = source.projectile ? source.projectile.x - source.projectile.vx * 10 : attacker.x;
    const info = {
      game, attacker, defender, move: hit,
      projectile: source.projectile || null,
      damage: hit.damage * attacker.mods.power,
      hitstun: hit.hitstun,
      blockstun: hit.blockstun,
      knockback: Object.assign({}, hit.knockback),
      launch: hit.launch,
      knockdown: hit.knockdown,
      blocked: false,
      counter: false,
      armored: false,
      cancel: false,
      combo: defender.comboTaken + 1,
    };

    const blocked = defender.tryBlock(hit.level, fromX);
    const kbDir = Math.sign(defender.x - fromX) || attacker.facing;

    if (blocked) {
      info.blocked = true;
      info.damage = hit.chip * attacker.mods.power / defender.mods.defense;
      defender.hook('onBlock', info);
      if (info.cancel) return true;
      defender.hp = Math.max(1, defender.hp - Math.round(info.damage));
      defender.move = null;
      defender.setState('blockstun');
      defender.stun = info.blockstun;
      defender.blocking = true;
      defender.vx = kbDir * Math.max(3, info.knockback.x) * 0.9;
      attacker.addMeter((hit.meterGain != null ? hit.meterGain : hit.damage * 0.12) * 0.5);
      defender.addMeter(hit.damage * 0.04);
      const hb = defender.hurtbox();
      game.fx.block(defender.x + -kbDir * hb.w * 0.5, defender.y - defender.height * (defender.crouching ? 0.4 : 0.7));
      game.hitstop = Math.max(game.hitstop, Math.round(hit.hitstop * 0.7));
      game.sound('block');
      return true;
    }

    // 카운터: 상대가 기술 발동/판정 중일 때
    if (defender.move && defender.move.frame <= defender.move.def.startup + defender.move.def.active) {
      info.counter = true;
      info.damage *= 1.15;
      info.hitstun += 4;
    }
    // 콤보 보정
    const scale = Math.max(C.MIN_SCALING, 1 - defender.comboTaken * C.COMBO_SCALING);
    info.damage *= scale;
    info.damage /= defender.mods.defense;

    if (hit.onHit) hit.onHit(info);
    attacker.hook('onHit', info);
    defender.hook('onDamaged', info);
    if (info.cancel) return true;

    const dmg = Math.max(1, Math.round(info.damage));
    defender.hp = Math.max(0, defender.hp - dmg);
    defender.comboTaken++;
    defender.comboDamage += dmg;
    attacker.addMeter(hit.meterGain != null ? hit.meterGain : hit.damage * 0.12);
    defender.addMeter(dmg * 0.08);
    defender.flash = 6;

    const sparkY = source.projectile ? source.projectile.y : defender.y - defender.height * (defender.crouching ? 0.45 : 0.7);
    const sparkX = source.projectile ? source.projectile.x : defender.x - kbDir * 15;
    game.fx.hit(sparkX, sparkY, hit.sparkColor || (attacker.def.visual.aura || '#ffe066'), dmg);
    if (hit.hitText) game.fx.text(sparkX, sparkY - 30, hit.hitText, hit.sparkColor || '#fff', 1.2);
    if (info.counter) game.fx.text(defender.x, defender.y - defender.height - 30, '카운터!', '#ff5d5d', 1.1);
    if (hit.shake) game.fx.shake(hit.shake, 12);
    game.hitstop = Math.max(game.hitstop, hit.hitstop);
    game.sound(dmg >= 80 ? 'heavy' : 'hit');
    if (attacker.def.quotes.hit && attacker.def.quotes.hit.length && Math.random() < 0.12) attacker.say(attacker.def.quotes.hit, 60);

    if (defender.hp <= 0) {
      game.onKO(defender, attacker);
      return true;
    }

    // 슈퍼아머: 데미지만 받고 경직 없음
    if (defender.hasArmor() && !info.launch) {
      info.armored = true;
      game.fx.text(defender.x, defender.y - defender.height - 20, '아머', '#9ad0ff', 0.8);
      return true;
    }

    defender.move = null;
    const airborne = !defender.grounded || defender.state === 'airHit';
    if (info.launch || info.knockdown || airborne) {
      defender.setState('airHit');
      defender.juggle++;
      defender.vy = -(info.knockback.y || (airborne ? 6 : 5));
      defender.y = Math.min(defender.y, C.GROUND_Y - 1);
      defender.vx = kbDir * Math.max(1.5, info.knockback.x * 0.6);
    } else {
      defender.setState('hitstun');
      defender.stun = info.hitstun;
      defender.vx = kbDir * info.knockback.x;
    }
    return true;
  }

  // 매 프레임 판정
  function checkHits(game) {
    const [a, b] = game.fighters;
    for (const [att, def] of [[a, b], [b, a]]) {
      if (!att.move || !att.canMoveHit()) continue;
      const hb = att.hitbox();
      if (!hb) continue;
      if (overlap(hb, def.hurtbox())) {
        const m = att.move;
        if (resolveHit(game, att, def, m.def, {})) {
          m.hitCount++;
          m.lastHitFrame = m.frame;
          m.connected = true;
        }
      }
    }

    // 발사체끼리 상쇄
    const ps = game.projectiles;
    for (let i = 0; i < ps.length; i++) {
      for (let j = i + 1; j < ps.length; j++) {
        const p = ps[i], q = ps[j];
        if (p.dead || q.dead || p.owner === q.owner || !p.spec.clash || !q.spec.clash) continue;
        if (overlap(p.box(), q.box())) {
          p.hitsLeft--; q.hitsLeft--;
          if (p.hitsLeft <= 0) p.dead = true;
          if (q.hitsLeft <= 0) q.dead = true;
          game.fx.hit((p.x + q.x) / 2, (p.y + q.y) / 2, '#ffffff', 40);
          game.sound('block');
        }
      }
    }

    // 발사체 -> 캐릭터
    for (const p of ps) {
      if (p.dead || p.cooldown > 0) continue;
      const target = game.fighters.find((f) => f !== p.owner);
      if (overlap(p.box(), target.hurtbox())) {
        if (resolveHit(game, p.owner, target, p.spec, { projectile: p })) {
          p.hitsLeft--;
          p.cooldown = p.spec.hitCooldown;
          if (p.hitsLeft <= 0) p.dead = true;
        }
      }
    }
  }

  IF.Projectile = Projectile;
  IF.Combat = { resolveHit, checkHits };
})(window.IF = window.IF || {});
