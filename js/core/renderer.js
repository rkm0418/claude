/* 렌더러: 이미지 에셋 없이 캐릭터/배경/HUD 를 코드로 그린다.
 * 캐릭터 정의에서 draw / drawExtra 로 교체·추가 가능. */
(function (IF) {
  'use strict';
  const C = IF.CONFIG;
  const FONT = '"Noto Sans KR", "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';

  // ---------- 포즈 계산 (오른쪽을 보는 기준, 원점 = 발 중앙) ----------
  function moveProgress(m) {
    const d = m.def, fr = m.frame;
    if (fr <= d.startup) return d.startup ? fr / d.startup : 1;
    if (fr <= d.startup + d.active) return 1;
    return Math.max(0, 1 - (fr - d.startup - d.active) / Math.max(1, d.recovery));
  }

  function computePose(f) {
    const t = f.stateFrame;
    const P = {
      hip: [0, -72], neck: [0, -128], head: [0, -147],
      handF: [28, -110], handB: [16, -104],
      footF: [14, 0], footB: [-14, 0],
      rot: 0, lying: false, crouch: false, face: 'normal', propAngle: -0.9, progress: 0,
    };
    const crouchify = () => {
      P.crouch = true;
      for (const k of ['hip', 'neck', 'head', 'handF', 'handB']) P[k] = [P[k][0], P[k][1] + 40];
      P.hip = [P.hip[0] - 6, P.hip[1] + 5];
      P.footF = [22, 0]; P.footB = [-22, 0];
    };
    switch (f.state) {
      case 'idle': case 'intro': {
        const b = Math.sin(t / 9) * 2;
        P.neck[1] += b; P.head[1] += b; P.handF[1] += b; P.handB[1] += b;
        break;
      }
      case 'walk': {
        const s = Math.sin(t / 5) * 13;
        P.footF = [10 + s, 0]; P.footB = [-10 - s, 0];
        P.handF[0] += s * 0.3;
        break;
      }
      case 'crouch': crouchify(); break;
      case 'jump':
        P.footF = [18, -26]; P.footB = [-8, -18];
        P.handF = [26, -130]; P.handB = [-10, -120];
        break;
      case 'dash':
        P.rot = (f.data._dashDir || 1) * 0.25;
        P.footF = [26, 0]; P.footB = [-26, -10];
        break;
      case 'blockstun':
        if (f.crouching) crouchify();
        P.handF = [24, P.neck[1] + 2]; P.handB = [22, P.neck[1] + 18];
        P.face = 'hurt';
        break;
      case 'hitstun':
        if (f.crouching) crouchify();
        P.rot = -0.25; P.handF = [-10, -100]; P.handB = [-25, -115]; P.face = 'hurt';
        break;
      case 'airHit':
        P.rot = -0.5 - Math.min(1, t * 0.04); P.face = 'hurt';
        P.handF = [-15, -150]; P.handB = [15, -150]; P.footF = [20, -10];
        break;
      case 'knockdown': case 'ko':
        P.lying = true; P.face = 'ko';
        P.handF = [30, -120]; P.handB = [-20, -120];
        break;
      case 'win': {
        P.handF = [10, -205 + Math.sin(t / 6) * 5]; P.handB = [-20, -100]; P.face = 'happy';
        P.propAngle = -1.5;
        break;
      }
    }

    if (f.state === 'blocking' || (f.blocking && f.controllable)) {
      P.handF = [24, P.neck[1] + 2]; P.handB = [22, P.neck[1] + 18];
    }

    if (f.move && f.state === 'attack') {
      const d = f.move.def, p = moveProgress(f.move), fr = f.move.frame;
      P.progress = p;
      P.face = 'angry';
      if (d.id && d.id[0] === 'c') crouchify();
      if (d.id && d.id[0] === 'j') { P.footF = [18, -26]; P.footB = [-8, -18]; }
      const ny = P.neck[1];
      switch (d.pose) {
        case 'punch':
          P.handF = [28 + 62 * p, ny + 14]; P.handB = [8, ny + 24]; P.rot = 0.12 * p; P.propAngle = 0;
          break;
        case 'kick':
          P.footF = [20 + 62 * p, -78 * p - (P.crouch ? 0 : 0)]; P.rot = -0.18 * p;
          P.handF = [20, ny + 8]; P.handB = [-12, ny + 20];
          break;
        case 'low':
          if (!P.crouch) crouchify();
          P.footF = [22 + 72 * p, -4];
          break;
        case 'uppercut':
          P.handF = [30 + 6 * p, ny + 16 - 78 * p]; P.handB = [6, ny + 26]; P.rot = -0.1 * p; P.propAngle = -1.5;
          break;
        case 'cast':
          P.handF = [32 + 34 * p, ny + 6]; P.handB = [26 + 26 * p, ny + 20]; P.propAngle = -0.3;
          break;
        case 'slam':
          P.handF = [12 + 50 * p, ny - 60 + 95 * p]; P.handB = [0, ny + 20]; P.rot = 0.25 * p; P.propAngle = -1.4 + 1.8 * p;
          break;
        case 'flurry':
          P.handF = [30 + 52 * Math.abs(Math.sin(fr * 0.9)) * p, ny + 14 + Math.sin(fr * 1.7) * 22];
          P.handB = [26 + 40 * Math.abs(Math.cos(fr * 0.9)) * p, ny + 20 + Math.cos(fr * 1.3) * 18];
          P.propAngle = Math.sin(fr) * 0.8;
          break;
        case 'stance':
          P.handF = [32, ny - 10]; P.handB = [30, ny + 22]; P.propAngle = -1.57;
          break;
        case 'dash':
          P.rot = 0.3; P.handF = [40 + 40 * p, ny + 20]; P.footB = [-30, -12];
          break;
        case 'raise':
          P.handF = [10, ny - 70 * p]; P.handB = [-10, ny - 60 * p]; P.propAngle = -1.57; P.face = 'happy';
          break;
      }
    }
    return P;
  }

  // ---------- 기본 캐릭터 그리기 ----------
  function limb(ctx, a, b, w, color, bend) {
    const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const len = Math.hypot(dx, dy) || 1;
    const k = bend || 0;
    const ex = mx - (dy / len) * k, ey = my + (dx / len) * k;
    ctx.strokeStyle = color; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(ex, ey); ctx.lineTo(b[0], b[1]); ctx.stroke();
  }

  function drawProp(ctx, v, hand, angle) {
    const pc = v.propColor;
    ctx.save();
    ctx.translate(hand[0], hand[1]);
    ctx.rotate(angle);
    switch (v.prop) {
      case 'pointer':
        ctx.strokeStyle = pc || '#c8a165'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(-6, 0); ctx.lineTo(58, 0); ctx.stroke();
        ctx.fillStyle = '#e74c3c'; ctx.beginPath(); ctx.arc(58, 0, 3.5, 0, Math.PI * 2); ctx.fill();
        break;
      case 'book':
        ctx.fillStyle = pc || '#8e44ad'; ctx.fillRect(-4, -16, 26, 32);
        ctx.fillStyle = '#f5f0e1'; ctx.fillRect(20, -14, 4, 28);
        ctx.fillStyle = '#ffd166'; ctx.fillRect(2, -6, 14, 4);
        break;
      case 'marker':
        ctx.fillStyle = pc || '#2d98da'; ctx.fillRect(-2, -3, 24, 6);
        ctx.fillStyle = '#fff'; ctx.fillRect(18, -3, 6, 6);
        break;
      case 'flask':
        ctx.fillStyle = 'rgba(220,240,255,0.85)';
        ctx.beginPath(); ctx.moveTo(2, -16); ctx.lineTo(8, -16); ctx.lineTo(8, -6); ctx.lineTo(18, 12); ctx.lineTo(-8, 12); ctx.lineTo(2, -6); ctx.closePath(); ctx.fill();
        ctx.fillStyle = pc || '#2ecc71';
        ctx.beginPath(); ctx.moveTo(-4, 4); ctx.lineTo(14, 4); ctx.lineTo(18, 12); ctx.lineTo(-8, 12); ctx.closePath(); ctx.fill();
        break;
      case 'mic':
        ctx.fillStyle = '#333'; ctx.fillRect(-2, -3, 20, 6);
        ctx.fillStyle = pc || '#bbb'; ctx.beginPath(); ctx.arc(22, 0, 7, 0, Math.PI * 2); ctx.fill();
        break;
    }
    ctx.restore();
  }

  function drawHair(ctx, v, head) {
    const [hx, hy] = head;
    ctx.fillStyle = v.hair;
    switch (v.hairStyle) {
      case 'bald':
        ctx.fillStyle = v.hair;
        ctx.fillRect(hx - 18, hy - 2, 5, 8);
        break;
      case 'long':
        ctx.beginPath(); ctx.arc(hx, hy - 3, 19, Math.PI, 0); ctx.fill();
        ctx.fillRect(hx - 19, hy - 3, 12, 34);
        break;
      case 'spiky':
        ctx.beginPath();
        ctx.moveTo(hx - 18, hy - 2);
        for (let i = 0; i < 6; i++) { ctx.lineTo(hx - 18 + i * 7 + 3, hy - 30 + (i % 2) * 10); ctx.lineTo(hx - 18 + i * 7 + 7, hy - 14); }
        ctx.lineTo(hx + 18, hy - 4); ctx.closePath(); ctx.fill();
        break;
      case 'bun':
        ctx.beginPath(); ctx.arc(hx, hy - 3, 18.5, Math.PI, 0); ctx.fill();
        ctx.beginPath(); ctx.arc(hx - 8, hy - 22, 9, 0, Math.PI * 2); ctx.fill();
        break;
      case 'wavy':
        ctx.beginPath(); ctx.arc(hx, hy - 4, 19, Math.PI * 0.9, Math.PI * 2.1); ctx.fill();
        for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(hx - 14 + i * 9, hy - 18, 7, 0, Math.PI * 2); ctx.fill(); }
        break;
      default: // short
        ctx.beginPath(); ctx.arc(hx, hy - 3, 18.5, Math.PI * 1.02, Math.PI * 1.98); ctx.fill();
        ctx.fillRect(hx - 18, hy - 6, 8, 10);
    }
  }

  function drawFace(ctx, v, head, face) {
    const [hx, hy] = head;
    ctx.fillStyle = '#1a1a1a';
    if (face === 'ko') {
      ctx.strokeStyle = '#1a1a1a'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(hx + 5, hy - 5); ctx.lineTo(hx + 11, hy + 1); ctx.moveTo(hx + 11, hy - 5); ctx.lineTo(hx + 5, hy + 1); ctx.stroke();
    } else if (face === 'happy') {
      ctx.strokeStyle = '#1a1a1a'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(hx + 8, hy - 1, 3, Math.PI, 0); ctx.stroke();
      ctx.beginPath(); ctx.arc(hx + 9, hy + 7, 4, 0, Math.PI); ctx.stroke();
    } else {
      ctx.fillRect(hx + 6, hy - 4, 4, face === 'hurt' ? 2 : 5);
      if (face === 'angry') {
        ctx.strokeStyle = '#1a1a1a'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(hx + 3, hy - 10); ctx.lineTo(hx + 12, hy - 7); ctx.stroke();
      }
      ctx.fillRect(hx + 6, hy + 8, face === 'hurt' ? 7 : 6, face === 'hurt' ? 4 : 2);
    }
    if (v.glasses) {
      ctx.strokeStyle = '#111'; ctx.lineWidth = 2;
      ctx.strokeRect(hx + 2, hy - 7, 11, 8);
      ctx.beginPath(); ctx.moveTo(hx + 2, hy - 4); ctx.lineTo(hx - 12, hy - 5); ctx.stroke();
    }
  }

  function drawDefaultBody(ctx, f, P) {
    const v = f.def.visual;
    const bulk = v.bulk;
    const shoulder = [P.neck[0], P.neck[1] + 8];

    // 뒷팔
    limb(ctx, shoulder, P.handB, 10 * bulk, shade(v.suit, -25), -8);
    ctx.fillStyle = v.skin; ctx.beginPath(); ctx.arc(P.handB[0], P.handB[1], 5, 0, Math.PI * 2); ctx.fill();
    // 다리
    limb(ctx, P.hip, P.footB, 13 * bulk, shade(v.pants, -20), 8);
    limb(ctx, P.hip, P.footF, 13 * bulk, v.pants, 8);
    ctx.fillStyle = '#111';
    ctx.fillRect(P.footB[0] - 7, P.footB[1] - 5, 16, 6);
    ctx.fillRect(P.footF[0] - 7, P.footF[1] - 5, 18, 6);

    // 몸통
    const w = 19 * bulk;
    ctx.fillStyle = v.suit;
    ctx.beginPath();
    ctx.moveTo(P.neck[0] - w, P.neck[1] + 4);
    ctx.lineTo(P.neck[0] + w, P.neck[1] + 4);
    ctx.lineTo(P.hip[0] + w * 0.85, P.hip[1] + 6);
    ctx.lineTo(P.hip[0] - w * 0.85, P.hip[1] + 6);
    ctx.closePath(); ctx.fill();
    if (v.coat) {
      ctx.fillStyle = typeof v.coat === 'string' ? v.coat : '#f4f6f8';
      ctx.beginPath();
      ctx.moveTo(P.neck[0] - w - 2, P.neck[1] + 4);
      ctx.lineTo(P.neck[0] + w + 2, P.neck[1] + 4);
      ctx.lineTo(P.hip[0] + w + 6, P.hip[1] + 34);
      ctx.lineTo(P.hip[0] - w - 6, P.hip[1] + 34);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = v.suit;
      ctx.fillRect(P.neck[0] - 5, P.neck[1] + 4, 10, (P.hip[1] - P.neck[1]) + 2);
    }
    // 셔츠 + 넥타이
    ctx.fillStyle = v.shirt;
    ctx.beginPath(); ctx.moveTo(P.neck[0] - 6, P.neck[1] + 4); ctx.lineTo(P.neck[0] + 6, P.neck[1] + 4); ctx.lineTo(P.neck[0], P.neck[1] + 22); ctx.closePath(); ctx.fill();
    if (v.tie) {
      ctx.fillStyle = v.tie;
      ctx.beginPath(); ctx.moveTo(P.neck[0] - 2.5, P.neck[1] + 5); ctx.lineTo(P.neck[0] + 2.5, P.neck[1] + 5); ctx.lineTo(P.neck[0] + 4, P.neck[1] + 30); ctx.lineTo(P.neck[0], P.neck[1] + 35); ctx.lineTo(P.neck[0] - 4, P.neck[1] + 30); ctx.closePath(); ctx.fill();
    }

    // 머리
    ctx.fillStyle = v.skin;
    ctx.beginPath(); ctx.arc(P.head[0], P.head[1], 17, 0, Math.PI * 2); ctx.fill();
    drawHair(ctx, v, P.head);
    drawFace(ctx, v, P.head, P.face);

    // 앞팔 + 소품
    limb(ctx, shoulder, P.handF, 10 * bulk, v.suit, 8);
    drawProp(ctx, v, P.handF, P.propAngle);
    ctx.fillStyle = v.skin; ctx.beginPath(); ctx.arc(P.handF[0], P.handF[1], 5.5, 0, Math.PI * 2); ctx.fill();
  }

  function shade(hex, amt) {
    if (!hex || hex[0] !== '#' || hex.length !== 7) return hex;
    const n = parseInt(hex.slice(1), 16);
    const r = Math.max(0, Math.min(255, (n >> 16) + amt));
    const g = Math.max(0, Math.min(255, ((n >> 8) & 255) + amt));
    const b = Math.max(0, Math.min(255, (n & 255) + amt));
    return '#' + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
  }

  const api = { computePose, drawDefaultBody, drawProp, limb, shade, FONT };

  function drawFighter(ctx, f, game) {
    const P = computePose(f);
    const v = f.def.visual;
    const sc = f.def.stats.height;

    // 그림자
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath(); ctx.ellipse(f.x, C.GROUND_Y + 3, 36 * v.bulk, 7, 0, 0, Math.PI * 2); ctx.fill();

    ctx.save();
    ctx.translate(f.x, f.y);
    ctx.scale(f.facing * sc, sc);
    if (P.lying) {
      ctx.translate(0, -12);
      ctx.rotate(-Math.PI / 2);
    } else if (P.rot) {
      ctx.translate(0, -60); ctx.rotate(P.rot); ctx.translate(0, 60);
    }
    if (f.invuln > 0 && f.invuln % 4 < 2) ctx.globalAlpha = 0.5;

    // 오라 (버프 중)
    const aura = f.buffs.length ? f.buffs[f.buffs.length - 1].color : null;
    if (aura) {
      ctx.save();
      ctx.shadowColor = aura; ctx.shadowBlur = 25;
      ctx.globalAlpha *= 0.35 + Math.sin(f.stateFrame / 4) * 0.1;
      ctx.fillStyle = aura;
      ctx.beginPath(); ctx.ellipse(0, -80, 40 * v.bulk, 95, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    if (f.def.draw) f.def.draw(ctx, f, P, api);
    else drawDefaultBody(ctx, f, P);
    if (f.def.drawExtra) f.def.drawExtra(ctx, f, P, api);

    if (f.flash > 0) {
      ctx.globalCompositeOperation = 'source-atop';
      ctx.fillStyle = 'rgba(255,255,255,0.6)';
      ctx.fillRect(-80, -220, 160, 230);
      ctx.globalCompositeOperation = 'source-over';
    }
    ctx.restore();

    if (game && game.debug) drawBoxes(ctx, f);
  }

  function drawBoxes(ctx, f) {
    const hb = f.hurtbox();
    ctx.strokeStyle = 'rgba(80,160,255,0.9)'; ctx.lineWidth = 1;
    ctx.strokeRect(hb.x, hb.y, hb.w, hb.h);
    const ab = f.hitbox();
    if (ab) { ctx.strokeStyle = 'rgba(255,60,60,0.9)'; ctx.strokeRect(ab.x, ab.y, ab.w, ab.h); }
  }

  function drawProjectile(ctx, p, game) {
    const s = p.spec;
    ctx.save();
    if (s.glow) { ctx.shadowColor = s.glow; ctx.shadowBlur = 18; }
    switch (s.shape) {
      case 'circle':
        ctx.fillStyle = s.color;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.w / 2, 0, Math.PI * 2); ctx.fill();
        if (p.text && p.text !== '?') {
          ctx.shadowBlur = 0;
          ctx.fillStyle = '#000'; ctx.font = s.font; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText(p.text, p.x, p.y + 1);
        }
        break;
      case 'rect':
        ctx.fillStyle = s.color;
        ctx.fillRect(p.x - p.w / 2, p.y - p.h / 2, p.w, p.h);
        if (p.text && p.text !== '?') {
          ctx.shadowBlur = 0; ctx.fillStyle = '#111'; ctx.font = s.font; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText(p.text, p.x, p.y + 1);
        }
        break;
      case 'burst': {
        const a = 1 - p.age / s.life;
        const r = Math.max(p.w, p.h) / 2 * (0.6 + 0.4 * (1 - a));
        const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
        g.addColorStop(0, '#fff'); g.addColorStop(0.45, s.color); g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.globalAlpha = Math.max(0.2, a);
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fill();
        break;
      }
      case 'custom':
        if (s.draw) s.draw(ctx, p, game);
        break;
      default: // text
        ctx.font = s.font; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(0,0,0,0.7)';
        ctx.strokeText(p.text, p.x, p.y);
        ctx.fillStyle = s.color; ctx.fillText(p.text, p.x, p.y);
    }
    ctx.restore();
    if (game && game.debug) { const b = p.box(); ctx.strokeStyle = 'rgba(255,60,60,0.9)'; ctx.strokeRect(b.x, b.y, b.w, b.h); }
  }

  // ---------- 배경 (강의실) ----------
  function drawStage(ctx, stage, frame) {
    const W = C.WIDTH, H = C.HEIGHT, G = C.GROUND_Y;
    const wall = ctx.createLinearGradient(0, 0, 0, G);
    wall.addColorStop(0, shade(stage.wallColor, 20)); wall.addColorStop(1, shade(stage.wallColor, -25));
    ctx.fillStyle = wall; ctx.fillRect(0, 0, W, G);

    // 칠판
    const bx = 150, by = 70, bw = 660, bh = 230;
    ctx.fillStyle = '#6b4f2a'; ctx.fillRect(bx - 12, by - 12, bw + 24, bh + 24);
    ctx.fillStyle = stage.boardColor; ctx.fillRect(bx, by, bw, bh);
    ctx.fillStyle = '#ddd'; ctx.fillRect(bx, by + bh + 6, bw, 6);
    ctx.save();
    ctx.beginPath(); ctx.rect(bx, by, bw, bh); ctx.clip();
    ctx.fillStyle = 'rgba(255,255,255,0.82)';
    ctx.font = `600 26px ${FONT}`;
    ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    (stage.boardText || []).forEach((line, i) => {
      ctx.fillText(line, bx + 24 + (i % 2) * 18, by + 20 + i * 40);
    });
    ctx.restore();

    // 시계
    ctx.fillStyle = '#f5f5f5'; ctx.beginPath(); ctx.arc(70, 90, 26, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#333'; ctx.lineWidth = 3;
    const a1 = frame / 600, a2 = frame / 50;
    ctx.beginPath(); ctx.moveTo(70, 90); ctx.lineTo(70 + Math.sin(a1) * 14, 90 - Math.cos(a1) * 14); ctx.stroke();
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(70, 90); ctx.lineTo(70 + Math.sin(a2) * 20, 90 - Math.cos(a2) * 20); ctx.stroke();

    // 교탁 실루엣 / 창문
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fillRect(850, 60, 80, 150);
    ctx.fillRect(30, 160, 80, 150);

    // 바닥
    const fl = ctx.createLinearGradient(0, G, 0, H);
    fl.addColorStop(0, '#8a6a43'); fl.addColorStop(1, '#5e4529');
    ctx.fillStyle = fl; ctx.fillRect(0, G, W, H - G);
    ctx.strokeStyle = 'rgba(0,0,0,0.2)'; ctx.lineWidth = 1;
    for (let i = -10; i <= 10; i++) {
      ctx.beginPath(); ctx.moveTo(W / 2 + i * 50, G); ctx.lineTo(W / 2 + i * 120, H); ctx.stroke();
    }
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(0, G, W, 3);

    // 무대 이름
    ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.font = `600 13px ${FONT}`; ctx.textAlign = 'center';
    ctx.fillText(stage.name, W / 2, H - 12);
  }

  // ---------- HUD ----------
  function drawBar(ctx, x, y, w, h, ratio, ratio2, color, flip, bg) {
    ctx.fillStyle = bg || 'rgba(0,0,0,0.6)'; ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
    const fillW = (r, c) => {
      ctx.fillStyle = c;
      const rw = w * Math.max(0, Math.min(1, r));
      ctx.fillRect(flip ? x + w - rw : x, y, rw, h);
    };
    if (ratio2 != null) fillW(ratio2, '#e8e8e8');
    fillW(ratio, color);
  }

  function drawHUD(ctx, game) {
    const W = C.WIDTH;
    const [a, b] = game.fighters;
    const bw = 370, by = 22;
    ctx.textBaseline = 'alphabetic';
    [a, b].forEach((f, i) => {
      const flip = i === 0;
      const x = i === 0 ? 30 : W - 30 - bw;
      const r = f.hp / f.maxHp;
      const col = r > 0.5 ? '#f7c948' : r > 0.25 ? '#f39c12' : '#e74c3c';
      drawBar(ctx, x, by, bw, 22, r, f.displayHp / f.maxHp, col, flip);
      // 이름
      ctx.font = `900 17px ${FONT}`;
      ctx.textAlign = i === 0 ? 'left' : 'right';
      ctx.lineWidth = 4; ctx.strokeStyle = '#000';
      const nm = `${f.def.name}  ${f.def.title ? '· ' + f.def.title : ''}`;
      ctx.strokeText(nm, i === 0 ? x : x + bw, by + 42);
      ctx.fillStyle = '#fff'; ctx.fillText(nm, i === 0 ? x : x + bw, by + 42);
      // 라운드 승리
      for (let k = 0; k < C.ROUNDS_TO_WIN; k++) {
        ctx.fillStyle = k < f.wins ? '#ffd166' : 'rgba(255,255,255,0.25)';
        const px = i === 0 ? x + bw - 12 - k * 18 : x + 12 + k * 18;
        ctx.beginPath(); ctx.arc(px, by + 37, 6, 0, Math.PI * 2); ctx.fill();
      }
      // 고유 게이지
      if (f.def.resource) {
        const rr = f.def.resource;
        const gx = i === 0 ? x : x + bw - 200;
        drawBar(ctx, gx, by + 50, 200, 7, f.res / f.resMax, null, rr.color, flip);
        ctx.font = `700 11px ${FONT}`; ctx.fillStyle = rr.color;
        ctx.textAlign = i === 0 ? 'left' : 'right';
        ctx.fillText(`${rr.name} ${Math.floor(f.res)}/${f.resMax}`, i === 0 ? gx + 206 : gx - 6, by + 57);
      }
      // 버프 목록
      const labels = f.buffs.filter((bf) => bf.label);
      labels.forEach((bf, k) => {
        ctx.font = `700 12px ${FONT}`;
        ctx.textAlign = i === 0 ? 'left' : 'right';
        ctx.fillStyle = bf.color;
        const secs = Math.ceil((bf.frames - bf.age) / 60);
        ctx.fillText(`▲ ${bf.label} ${secs}s`, i === 0 ? x : x + bw, by + 76 + k * 15);
      });

      // 초필 게이지 (하단)
      const mw = 240, mx = i === 0 ? 30 : W - 30 - mw, my = C.HEIGHT - 30;
      const full = f.meter >= C.METER_MAX;
      drawBar(ctx, mx, my, mw, 12, f.meter / C.METER_MAX, null, full ? (game.frame % 20 < 10 ? '#ff6bd6' : '#ffd166') : '#4fc3f7', flip);
      ctx.font = `900 13px ${FONT}`; ctx.textAlign = i === 0 ? 'left' : 'right';
      ctx.fillStyle = full ? '#ffd166' : '#cfe8ff';
      const superName = f.def.super ? f.def.super.name : '초필살기';
      ctx.fillText(full ? `${superName} 준비!` : `필살 ${Math.floor(f.meter)}%`, i === 0 ? mx : mx + mw, my - 6);

      // 콤보 표시 (맞는 쪽 기준 -> 때린 쪽 화면에)
      if (f.comboTaken >= 2) {
        const cx = i === 0 ? W - 150 : 150;
        ctx.textAlign = 'center';
        ctx.font = `900 40px ${FONT}`;
        ctx.lineWidth = 6; ctx.strokeStyle = '#000';
        ctx.strokeText(`${f.comboTaken} HIT`, cx, 190);
        ctx.fillStyle = '#ffd166'; ctx.fillText(`${f.comboTaken} HIT`, cx, 190);
        ctx.font = `700 16px ${FONT}`; ctx.fillStyle = '#fff';
        ctx.fillText(`${f.comboDamage} 데미지`, cx, 212);
      }
    });

    // 타이머
    const tm = Math.max(0, Math.ceil(game.timer));
    ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(W / 2 - 34, 12, 68, 50);
    ctx.font = `900 36px ${FONT}`; ctx.textAlign = 'center';
    ctx.fillStyle = tm <= 10 ? '#ff6b6b' : '#fff';
    ctx.fillText(String(tm), W / 2, 51);
  }

  function drawBubble(ctx, f) {
    if (!f.bubble) return;
    const text = f.bubble.text;
    ctx.font = `700 15px ${FONT}`;
    const w = Math.min(320, ctx.measureText(text).width + 22);
    const x = Math.max(10, Math.min(C.WIDTH - w - 10, f.x - w / 2));
    const y = f.y - f.height * f.def.stats.height - 70;
    ctx.globalAlpha = Math.min(1, f.bubble.frames / 15);
    ctx.fillStyle = '#fff'; ctx.strokeStyle = '#111'; ctx.lineWidth = 2;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(x, y, w, 30, 10); else ctx.rect(x, y, w, 30);
    ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(f.x - 6, y + 30); ctx.lineTo(f.x + 6, y + 30); ctx.lineTo(f.x, y + 42); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#111'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(text, x + w / 2, y + 15, w - 12);
    ctx.textBaseline = 'alphabetic';
    ctx.globalAlpha = 1;
  }

  function bigText(ctx, text, y, color, size) {
    ctx.font = `900 ${size || 72}px ${FONT}`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 10; ctx.strokeStyle = '#000';
    ctx.strokeText(text, C.WIDTH / 2, y);
    ctx.fillStyle = color || '#fff';
    ctx.fillText(text, C.WIDTH / 2, y);
    ctx.textBaseline = 'alphabetic';
  }

  IF.Renderer = { computePose, drawFighter, drawProjectile, drawStage, drawHUD, drawBubble, bigText, shade, api, FONT };
})(window.IF = window.IF || {});
