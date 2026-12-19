/* 이펙트(파티클/글자/흔들림) + 간단한 효과음 */
(function (IF) {
  'use strict';
  const { rand } = IF.Util;

  class Effects {
    constructor() {
      this.parts = [];
      this.texts = [];
      this.shakeAmt = 0;
      this.shakeFrames = 0;
      this.flashFrames = 0;
      this.flashColor = '#fff';
    }
    hit(x, y, color, power) {
      const n = Math.min(26, 8 + Math.floor((power || 40) / 8));
      for (let i = 0; i < n; i++) {
        const a = rand(0, Math.PI * 2), s = rand(2, 9);
        this.parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: rand(10, 22), max: 22, color, size: rand(2, 5), type: 'spark' });
      }
      this.parts.push({ x, y, vx: 0, vy: 0, life: 8, max: 8, color: '#fff', size: 20 + (power || 40) / 4, type: 'ring' });
    }
    block(x, y) {
      for (let i = 0; i < 8; i++) {
        const a = rand(-1, 1), s = rand(2, 5);
        this.parts.push({ x, y, vx: Math.cos(a) * s * (Math.random() < 0.5 ? -1 : 1), vy: Math.sin(a) * s, life: 12, max: 12, color: '#8fd3ff', size: 3, type: 'spark' });
      }
      this.parts.push({ x, y, vx: 0, vy: 0, life: 8, max: 8, color: '#8fd3ff', size: 26, type: 'shield' });
    }
    dust(x, y) {
      for (let i = 0; i < 6; i++) {
        this.parts.push({ x: x + rand(-20, 20), y, vx: rand(-1.5, 1.5), vy: rand(-1.5, -0.3), life: 18, max: 18, color: 'rgba(220,220,220,0.6)', size: rand(4, 8), type: 'dust' });
      }
    }
    burst(x, y, color, radius) {
      this.parts.push({ x, y, vx: 0, vy: 0, life: 18, max: 18, color, size: radius || 60, type: 'boom' });
      this.hit(x, y, color, 80);
    }
    text(x, y, str, color, scale) {
      this.texts.push({ x, y, str, color: color || '#fff', life: 50, max: 50, scale: scale || 1 });
    }
    shake(amt, frames) { this.shakeAmt = Math.max(this.shakeAmt, amt); this.shakeFrames = Math.max(this.shakeFrames, frames); }
    flash(color, frames) { this.flashColor = color; this.flashFrames = frames; }

    update() {
      for (const p of this.parts) {
        p.x += p.vx; p.y += p.vy; p.vx *= 0.9; p.vy *= 0.9;
        if (p.type === 'spark') p.vy += 0.2;
        p.life--;
      }
      this.parts = this.parts.filter((p) => p.life > 0);
      for (const t of this.texts) { t.y -= 0.8; t.life--; }
      this.texts = this.texts.filter((t) => t.life > 0);
      if (this.shakeFrames > 0) this.shakeFrames--; else this.shakeAmt = 0;
      if (this.flashFrames > 0) this.flashFrames--;
    }

    offset() {
      if (this.shakeFrames <= 0) return { x: 0, y: 0 };
      return { x: rand(-1, 1) * this.shakeAmt, y: rand(-1, 1) * this.shakeAmt };
    }

    draw(ctx) {
      for (const p of this.parts) {
        const a = Math.max(0, p.life / p.max);
        ctx.globalAlpha = a;
        if (p.type === 'ring' || p.type === 'shield') {
          ctx.strokeStyle = p.color;
          ctx.lineWidth = 4 * a;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * (1.4 - a * 0.6), 0, Math.PI * 2);
          ctx.stroke();
        } else if (p.type === 'boom') {
          const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.size * (1.3 - a * 0.5));
          g.addColorStop(0, '#ffffff');
          g.addColorStop(0.4, p.color);
          g.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * (1.3 - a * 0.5), 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = p.color;
          ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
        }
      }
      ctx.globalAlpha = 1;
      ctx.textAlign = 'center';
      for (const t of this.texts) {
        ctx.globalAlpha = Math.min(1, t.life / 20);
        ctx.font = `${Math.round(24 * t.scale)}px "Jua", sans-serif`;
        ctx.lineWidth = 4;
        ctx.strokeStyle = '#1b1b2f'; ctx.lineJoin = 'round';
        ctx.strokeText(t.str, t.x, t.y);
        ctx.fillStyle = t.color;
        ctx.fillText(t.str, t.x, t.y);
      }
      ctx.globalAlpha = 1;
    }
  }

  // WebAudio 로 만드는 아주 단순한 효과음 (에셋 없이)
  const Sound = {
    ctx: null,
    enabled: true,
    init() {
      if (this.ctx || typeof window === 'undefined' || !window.AudioContext) return;
      try { this.ctx = new window.AudioContext(); } catch (e) { this.ctx = null; }
    },
    play(type) {
      if (!this.enabled || !this.ctx) return;
      const presets = {
        swing: [220, 120, 0.05, 'triangle', 0.05],
        hit: [180, 60, 0.08, 'square', 0.12],
        heavy: [120, 40, 0.16, 'sawtooth', 0.16],
        block: [600, 400, 0.05, 'square', 0.06],
        special: [400, 900, 0.12, 'sine', 0.08],
        super: [200, 1200, 0.4, 'sawtooth', 0.12],
        ko: [300, 50, 0.8, 'sawtooth', 0.2],
        land: [90, 50, 0.08, 'sine', 0.1],
        select: [660, 880, 0.06, 'square', 0.05],
        confirm: [440, 1320, 0.15, 'square', 0.07],
      };
      const p = presets[type];
      if (!p) return;
      const [f1, f2, dur, wave, vol] = p;
      const t = this.ctx.currentTime;
      const o = this.ctx.createOscillator(), g = this.ctx.createGain();
      o.type = wave;
      o.frequency.setValueAtTime(f1, t);
      o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t + dur);
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      o.connect(g).connect(this.ctx.destination);
      o.start(t); o.stop(t + dur);
    },
  };

  IF.Effects = Effects;
  IF.Sound = Sound;
})(window.IF = window.IF || {});
