/* 렌더러: 이미지 에셋 없이 캐릭터/배경/HUD 를 코드로 그린다.
 * 캐릭터 정의에서 draw / drawExtra 로 교체·추가 가능. */
(function (IF) {
  'use strict';
  const C = IF.CONFIG;
  // 캐주얼 폰트: fonts/Jua-Regular.ttf (index.html 에서 @font-face 로 로드)
  const FONT = '"Jua", "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';
  // 캐릭터 파일의 'bold 30px sans-serif' 같은 발사체 폰트도 같은 폰트로 맞춘다 (serif 는 수식 기호용으로 유지)
  const fixFont = (f) => (f || '').replace(/\bbold\s+/, '').replace(/(^|\s)sans-serif$/, ' ' + FONT);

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
      hip: [-2, -66], neck: [5, -124], head: [8, -145],
      handF: [44, -122], handB: [30, -108],
      footF: [22, 0], footB: [-20, 0],
      rot: 0, lying: false, crouch: false, face: 'normal', propAngle: -0.9, progress: 0,
    };
    const crouchify = () => {
      P.crouch = true;
      for (const k of ['hip', 'neck', 'head', 'handF', 'handB']) P[k] = [P[k][0], P[k][1] + 40];
      P.hip = [P.hip[0] - 6, P.hip[1] + 8];
      P.footF = [28, 0]; P.footB = [-26, 0];
    };
    switch (f.state) {
      case 'idle': case 'intro': {
        // 통통 튀는 파이팅 자세
        const b = Math.abs(Math.sin(t / 10)) * 5;
        for (const k of ['hip', 'neck', 'head', 'handF', 'handB']) P[k][1] += b;
        break;
      }
      case 'walk': {
        const s = Math.sin(t / 4.5) * 18;
        const lift = (x) => Math.max(0, x) * 0.5;
        P.footF = [4 + s, -lift(Math.cos(t / 4.5) * 14)]; P.footB = [-4 - s, -lift(-Math.cos(t / 4.5) * 14)];
        const b = Math.abs(Math.cos(t / 4.5)) * 4;
        for (const k of ['hip', 'neck', 'head', 'handF', 'handB']) P[k][1] -= b;
        P.handF[0] += s * 0.4; P.handB[0] -= s * 0.4;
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

  // ---------- 기본 캐릭터 그리기: 캐주얼 스틱맨 ----------
  // 관절이 실제로 꺾이는 2마디 팔다리 (a: 뿌리, b: 끝, l1/l2: 마디 길이, dir: 꺾이는 방향)
  function joint(a, b, l1, l2, dir) {
    let dx = b[0] - a[0], dy = b[1] - a[1];
    let d = Math.hypot(dx, dy) || 0.001;
    const max = l1 + l2 - 0.5;
    if (d > max) { b = [a[0] + dx / d * max, a[1] + dy / d * max]; dx = b[0] - a[0]; dy = b[1] - a[1]; d = max; }
    const along = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
    const h = Math.sqrt(Math.max(0, l1 * l1 - along * along));
    const ux = dx / d, uy = dy / d;
    return [[a[0] + ux * along - uy * h * dir, a[1] + uy * along + ux * h * dir], b];
  }

  function stroke(ctx, pts, w, color) {
    ctx.strokeStyle = color; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.stroke();
  }

  // 예전 API 호환용
  function limb(ctx, a, b, w, color, bend) {
    const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const len = Math.hypot(dx, dy) || 1;
    const k = bend || 0;
    stroke(ctx, [a, [mx - (dy / len) * k, my + (dx / len) * k], b], w, color);
  }

  function drawProp(ctx, v, hand, angle, ink) {
    const pc = v.propColor;
    ink = ink || '#1b1b2f';
    ctx.save();
    ctx.translate(hand[0], hand[1]);
    ctx.rotate(angle);
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    switch (v.prop) {
      case 'pointer':
        stroke(ctx, [[-6, 0], [60, 0]], 6, ink);
        stroke(ctx, [[-6, 0], [60, 0]], 3, pc || '#e0b46c');
        ctx.fillStyle = '#ff5a5a'; ctx.strokeStyle = ink; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(61, 0, 4.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        break;
      case 'book':
        ctx.fillStyle = pc || '#8e44ad'; ctx.strokeStyle = ink; ctx.lineWidth = 3;
        roundRect(ctx, -4, -17, 28, 34, 4); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#fff7e0'; ctx.fillRect(19, -13, 4, 26);
        ctx.fillStyle = '#ffd166'; ctx.fillRect(2, -6, 13, 5);
        break;
      case 'marker':
        ctx.fillStyle = pc || '#2d98da'; ctx.strokeStyle = ink; ctx.lineWidth = 2.5;
        roundRect(ctx, -2, -4, 26, 8, 3); ctx.fill(); ctx.stroke();
        break;
      case 'flask':
        ctx.strokeStyle = ink; ctx.lineWidth = 3;
        ctx.fillStyle = '#e8f6ff';
        ctx.beginPath(); ctx.moveTo(1, -17); ctx.lineTo(9, -17); ctx.lineTo(9, -6); ctx.lineTo(20, 13); ctx.lineTo(-10, 13); ctx.lineTo(1, -6); ctx.closePath(); ctx.fill();
        ctx.fillStyle = pc || '#2ecc71';
        ctx.beginPath(); ctx.moveTo(-4, 3); ctx.lineTo(14, 3); ctx.lineTo(20, 13); ctx.lineTo(-10, 13); ctx.closePath(); ctx.fill();
        ctx.beginPath(); ctx.moveTo(1, -17); ctx.lineTo(9, -17); ctx.lineTo(9, -6); ctx.lineTo(20, 13); ctx.lineTo(-10, 13); ctx.lineTo(1, -6); ctx.closePath(); ctx.stroke();
        break;
      case 'mic':
        stroke(ctx, [[-2, 0], [18, 0]], 8, ink);
        stroke(ctx, [[-2, 0], [18, 0]], 4, '#555');
        ctx.fillStyle = pc || '#ddd'; ctx.strokeStyle = ink; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(23, 0, 8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        break;
    }
    ctx.restore();
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(x, y, w, h, r); else ctx.rect(x, y, w, h);
  }

  // 머리 위 실루엣 (머리카락 = 캐릭터 구분용 포인트)
  function drawHair(ctx, v, head, R, ink) {
    const [hx, hy] = head;
    if (v.hairStyle === 'bald' || !v.hair) return;
    ctx.fillStyle = v.hair; ctx.strokeStyle = ink; ctx.lineWidth = 3; ctx.lineJoin = 'round';
    ctx.beginPath();
    switch (v.hairStyle) {
      case 'long':
        ctx.arc(hx, hy, R + 2, Math.PI * 0.95, Math.PI * 1.9);
        ctx.quadraticCurveTo(hx - 4, hy - R * 0.4, hx - R * 0.9, hy + R * 1.6);
        ctx.lineTo(hx - R - 6, hy + R * 1.4);
        break;
      case 'spiky':
        ctx.moveTo(hx - R - 2, hy + 2);
        for (let i = 0; i < 5; i++) {
          const a = Math.PI * (1.05 + i * 0.2);
          ctx.lineTo(hx + Math.cos(a) * (R + 14), hy + Math.sin(a) * (R + 14));
          const b = Math.PI * (1.15 + i * 0.2);
          ctx.lineTo(hx + Math.cos(b) * (R + 1), hy + Math.sin(b) * (R + 1));
        }
        ctx.lineTo(hx + R * 0.7, hy - R * 0.4);
        break;
      case 'bun':
        ctx.arc(hx, hy, R + 2, Math.PI * 0.95, Math.PI * 1.95);
        ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.arc(hx - R * 0.55, hy - R - 6, 10, 0, Math.PI * 2);
        break;
      case 'wavy':
        for (let i = 0; i < 5; i++) {
          const a = Math.PI * (0.9 + i * 0.27);
          ctx.moveTo(hx + Math.cos(a) * R + 9, hy + Math.sin(a) * R);
          ctx.arc(hx + Math.cos(a) * R, hy + Math.sin(a) * R, 9, 0, Math.PI * 2);
        }
        ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.arc(hx, hy, R + 1, Math.PI * 1.0, Math.PI * 1.9);
        break;
      default: // short
        ctx.arc(hx, hy, R + 2, Math.PI * 0.98, Math.PI * 1.98);
        ctx.quadraticCurveTo(hx + 2, hy - R * 0.45, hx - R * 0.4, hy - R * 0.25);
        ctx.lineTo(hx - R - 2, hy + 3);
    }
    ctx.closePath(); ctx.fill(); ctx.stroke();
  }

  // 얼굴: 흰 눈 두 개로 감정 표현
  function drawFace(ctx, v, head, face, R, ink) {
    const [hx, hy] = head;
    const ex1 = hx + R * 0.15, ex2 = hx + R * 0.6, ey = hy - 1;
    ctx.fillStyle = '#fff'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5; ctx.lineCap = 'round';
    if (face === 'ko') {
      for (const ex of [ex1, ex2]) stroke(ctx, [[ex - 3, ey - 3], [ex + 3, ey + 3]], 2.5, '#fff'), stroke(ctx, [[ex + 3, ey - 3], [ex - 3, ey + 3]], 2.5, '#fff');
    } else if (face === 'hurt') {
      stroke(ctx, [[ex1 - 3, ey - 3], [ex1 + 2, ey], [ex1 - 3, ey + 3]], 2.5, '#fff');
      stroke(ctx, [[ex2 + 3, ey - 3], [ex2 - 2, ey], [ex2 + 3, ey + 3]], 2.5, '#fff');
    } else if (face === 'happy') {
      for (const ex of [ex1, ex2]) { ctx.beginPath(); ctx.arc(ex, ey + 2, 3.5, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke(); }
    } else {
      for (const ex of [ex1, ex2]) { ctx.beginPath(); ctx.ellipse(ex, ey, 2.6, 4, 0, 0, Math.PI * 2); ctx.fill(); }
      if (face === 'angry') {
        stroke(ctx, [[ex1 - 4, ey - 9], [ex1 + 3, ey - 6]], 2.5, '#fff');
        stroke(ctx, [[ex2 + 4, ey - 9], [ex2 - 3, ey - 6]], 2.5, '#fff');
      }
    }
    if (v.glasses) {
      ctx.strokeStyle = ink; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(ex1, ey, 6, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(ex2 + 1, ey, 6, 0, Math.PI * 2); ctx.stroke();
      stroke(ctx, [[ex1 - 6, ey], [hx - R + 1, ey - 2]], 2.5, ink);
    }
  }

  function drawDefaultBody(ctx, f, P, opts) {
    const v = f.def.visual;
    const white = opts && opts.white;
    const col = white ? '#ffffff' : (v.stick || v.suit);
    const ink = white ? '#ffffff' : (v.ink || '#1b1b2f');
    const back = white ? '#ffffff' : shade(col, -45);
    const W = 8 * v.bulk;           // 선 굵기
    const OL = 3.2;                 // 외곽선
    const R = 19 * (v.headSize || 1);
    const shoulder = [P.neck[0], P.neck[1] + 6];
    const hip = P.hip;

    // 팔꿈치는 아래로, 무릎은 앞으로 꺾임
    const armB = joint(shoulder, P.handB, 31, 30, 1);
    const armF = joint(shoulder, P.handF, 31, 30, 1);
    const legB = joint(hip, P.footB, 37, 37, -1);
    const legF = joint(hip, P.footF, 37, 37, -1);

    const line = (pts, c) => { stroke(ctx, pts, W + OL * 2, ink); stroke(ctx, pts, W, c); };

    // 가운/코트 (뒤로 펄럭)
    if (v.coat) {
      const flap = Math.max(-14, Math.min(14, -(f.vx || 0) * f.facing * 3)) - 6 + Math.sin(f.stateFrame / 6) * 2;
      ctx.fillStyle = white ? '#fff' : (typeof v.coat === 'string' ? v.coat : '#f4f6f8');
      ctx.strokeStyle = ink; ctx.lineWidth = 3; ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(shoulder[0] - 6, shoulder[1] - 2);
      ctx.lineTo(shoulder[0] + 8, shoulder[1] - 2);
      ctx.lineTo(hip[0] + 12, hip[1] + 26);
      ctx.lineTo(hip[0] - 14 + flap, hip[1] + 30);
      ctx.closePath(); ctx.fill(); ctx.stroke();
    }

    // 뒤쪽 팔다리 (어둡게)
    line([hip, legB[0], legB[1]], back);
    line([shoulder, armB[0], armB[1]], back);
    // 몸통
    line([hip, P.neck], col);
    // 넥타이
    if (v.tie && !white) {
      const tx = P.neck[0] + 2, ty = P.neck[1] + 6;
      ctx.fillStyle = v.tie; ctx.strokeStyle = ink; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(tx - 3, ty); ctx.lineTo(tx + 5, ty); ctx.lineTo(tx + 4, ty + 22); ctx.lineTo(tx + 1, ty + 26); ctx.lineTo(tx - 2, ty + 22); ctx.closePath(); ctx.fill(); ctx.stroke();
    }
    // 앞 다리
    line([hip, legF[0], legF[1]], col);
    // 머리
    ctx.fillStyle = col; ctx.strokeStyle = ink; ctx.lineWidth = OL;
    ctx.beginPath(); ctx.arc(P.head[0], P.head[1], R, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    if (!white) {
      drawHair(ctx, v, P.head, R, ink);
      drawFace(ctx, v, P.head, P.face, R, ink);
    }
    // 앞 팔 + 소품
    line([shoulder, armF[0], armF[1]], col);
    if (!white) drawProp(ctx, v, armF[1], P.propAngle, ink);
    // 주먹
    ctx.fillStyle = col; ctx.strokeStyle = ink; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(armF[1][0], armF[1][1], W * 0.75, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }

  function shade(hex, amt) {
    if (!hex || hex[0] !== '#' || hex.length !== 7) return hex;
    const n = parseInt(hex.slice(1), 16);
    const r = Math.max(0, Math.min(255, (n >> 16) + amt));
    const g = Math.max(0, Math.min(255, ((n >> 8) & 255) + amt));
    const b = Math.max(0, Math.min(255, (n & 255) + amt));
    return '#' + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
  }

  const api = { computePose, drawDefaultBody, drawProp, limb, joint, stroke, shade, FONT };

  // 공격 궤적 (스우시)
  function updateTrail(f, P) {
    const m = f.move;
    if (!m || f.state !== 'attack' || !m.def.hitbox) { f._trail = null; return; }
    const tip = (m.def.pose === 'kick' || m.def.pose === 'low') ? P.footF : P.handF;
    const t = f._trail || (f._trail = []);
    if (f._trailFrame !== f.stateFrame) {
      t.push([tip[0], tip[1]]);
      if (t.length > 6) t.shift();
      f._trailFrame = f.stateFrame;
    }
  }

  function drawTrail(ctx, f) {
    const t = f._trail;
    if (!t || t.length < 2 || !f.moveActive()) return;
    const c = f.def.visual.aura || '#ffffff';
    for (let i = 1; i < t.length; i++) {
      const a = i / t.length;
      ctx.globalAlpha = a * 0.7;
      stroke(ctx, [t[i - 1], t[i]], 4 + a * 14, c);
    }
    ctx.globalAlpha = 1;
  }

  function drawFighter(ctx, f, game) {
    const P = computePose(f);
    const v = f.def.visual;
    const sc = f.def.stats.height;
    updateTrail(f, P);

    // 그림자 (높이 뜰수록 작아짐)
    const air = Math.min(1, (C.GROUND_Y - f.y) / 200);
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.beginPath(); ctx.ellipse(f.x, C.GROUND_Y + 2, 34 * v.bulk * (1 - air * 0.5), 7 * (1 - air * 0.5), 0, 0, Math.PI * 2); ctx.fill();

    ctx.save();
    ctx.translate(f.x, f.y);
    ctx.scale(f.facing * sc, sc);
    if (P.lying) {
      ctx.translate(0, -10);
      ctx.rotate(-Math.PI / 2);
    } else if (P.rot) {
      ctx.translate(0, -60); ctx.rotate(P.rot); ctx.translate(0, 60);
    }
    if (f.invuln > 0 && f.invuln % 4 < 2) ctx.globalAlpha = 0.5;

    // 오라 (버프 중): 몸을 따라 빛나는 외곽
    const aura = f.buffs.length ? f.buffs[f.buffs.length - 1].color : null;
    if (aura && !f.def.draw) {
      ctx.save();
      ctx.globalAlpha *= 0.35 + Math.sin(f.stateFrame / 4) * 0.15;
      ctx.filter = 'blur(4px)';
      ctx.translate(0, 0);
      const vv = Object.assign({}, v, { stick: aura, ink: aura, bulk: v.bulk * 1.9, hair: null, glasses: false, tie: null, prop: 'none', coat: false });
      drawDefaultBody(ctx, Object.assign(Object.create(f), { def: Object.assign({}, f.def, { visual: vv }) }), P, { white: false });
      ctx.restore();
    }

    drawTrail(ctx, f);
    if (f.def.draw) f.def.draw(ctx, f, P, api);
    else drawDefaultBody(ctx, f, P, { white: f.flash > 3 });
    if (f.def.drawExtra) f.def.drawExtra(ctx, f, P, api);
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
          ctx.fillStyle = '#000'; ctx.font = fixFont(s.font); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText(p.text, p.x, p.y + 1);
        }
        break;
      case 'rect':
        ctx.fillStyle = s.color;
        ctx.fillRect(p.x - p.w / 2, p.y - p.h / 2, p.w, p.h);
        if (p.text && p.text !== '?') {
          ctx.shadowBlur = 0; ctx.fillStyle = '#111'; ctx.font = fixFont(s.font); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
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
        ctx.font = fixFont(s.font); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(0,0,0,0.7)';
        ctx.strokeText(p.text, p.x, p.y);
        ctx.fillStyle = s.color; ctx.fillText(p.text, p.x, p.y);
    }
    ctx.restore();
    if (game && game.debug) { const b = p.box(); ctx.strokeStyle = 'rgba(255,60,60,0.9)'; ctx.strokeRect(b.x, b.y, b.w, b.h); }
  }

  // ---------- 배경 (플랫한 캐주얼 강의실) ----------
  function drawStage(ctx, stage, frame) {
    const W = C.WIDTH, H = C.HEIGHT, G = C.GROUND_Y;
    const INK = '#1b1b2f';
    const wall = shade(stage.wallColor, 70);
    const sky = ctx.createLinearGradient(0, 0, 0, G);
    sky.addColorStop(0, shade(wall, 25)); sky.addColorStop(1, wall);
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, G);

    // 둥둥 떠다니는 낙서
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.font = `28px ${FONT}`; ctx.textAlign = 'center';
    const doodles = ['★', '?', '!', '♪', '✎', '1+1'];
    for (let i = 0; i < 8; i++) {
      const x = (i * 131 + frame * 0.15 * (i % 2 ? 1 : -1)) % (W + 80);
      ctx.fillText(doodles[i % doodles.length], x < -40 ? x + W + 80 : x, 40 + (i * 53) % 330 + Math.sin(frame / 40 + i) * 6);
    }

    // 창문
    for (const wx of [30, 850]) {
      ctx.fillStyle = '#cfefff'; ctx.strokeStyle = INK; ctx.lineWidth = 5;
      roundRect(ctx, wx, 80, 80, 130, 12); ctx.fill(); ctx.stroke();
      stroke(ctx, [[wx + 40, 80], [wx + 40, 210]], 4, INK);
      stroke(ctx, [[wx, 145], [wx + 80, 145]], 4, INK);
    }

    // 칠판
    const bx = 150, by = 62, bw = 660, bh = 236;
    ctx.fillStyle = '#c98b4e'; ctx.strokeStyle = INK; ctx.lineWidth = 5;
    roundRect(ctx, bx - 14, by - 14, bw + 28, bh + 28, 18); ctx.fill(); ctx.stroke();
    ctx.fillStyle = stage.boardColor;
    roundRect(ctx, bx, by, bw, bh, 10); ctx.fill(); ctx.stroke();
    ctx.save();
    ctx.beginPath(); ctx.rect(bx, by, bw, bh); ctx.clip();
    ctx.fillStyle = 'rgba(255,255,255,0.88)';
    ctx.font = `27px ${FONT}`;
    ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    (stage.boardText || []).forEach((line, i) => {
      ctx.save();
      ctx.translate(bx + 26 + (i % 2) * 20, by + 22 + i * 42);
      ctx.rotate((i % 2 ? 1 : -1) * 0.012);
      ctx.fillText(line, 0, 0);
      ctx.restore();
    });
    ctx.restore();
    ctx.textBaseline = 'alphabetic';

    // 바닥
    ctx.fillStyle = '#e9b97a'; ctx.fillRect(0, G, W, H - G);
    ctx.fillStyle = '#dca866';
    for (let i = 0; i < 12; i++) ctx.fillRect(i * 90 + ((i % 2) * 30), G + 18 + (i % 3) * 16, 50, 5);
    stroke(ctx, [[0, G + 2], [W, G + 2]], 5, INK);

    // 무대 이름
    ctx.fillStyle = 'rgba(27,27,47,0.45)'; ctx.font = `15px ${FONT}`; ctx.textAlign = 'center';
    ctx.fillText(stage.name, W / 2, H - 12);
  }

  // ---------- HUD ----------
  function drawBar(ctx, x, y, w, h, ratio, ratio2, color, flip, bg) {
    const INK = '#1b1b2f';
    const r = Math.min(h / 2, 8);
    ctx.fillStyle = bg || 'rgba(27,27,47,0.55)';
    roundRect(ctx, x, y, w, h, r); ctx.fill();
    ctx.save();
    roundRect(ctx, x, y, w, h, r); ctx.clip();
    const fillW = (rt, c) => {
      ctx.fillStyle = c;
      const rw = w * Math.max(0, Math.min(1, rt));
      ctx.fillRect(flip ? x + w - rw : x, y, rw, h);
    };
    if (ratio2 != null) fillW(ratio2, '#ffffff');
    fillW(ratio, color);
    ctx.fillStyle = 'rgba(255,255,255,0.3)'; ctx.fillRect(x, y, w, h * 0.35);
    ctx.restore();
    ctx.strokeStyle = INK; ctx.lineWidth = 3;
    roundRect(ctx, x, y, w, h, r); ctx.stroke();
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
      const col = r > 0.5 ? '#5ee07a' : r > 0.25 ? '#ffc93c' : '#ff5a5a';
      drawBar(ctx, x, by, bw, 22, r, f.displayHp / f.maxHp, col, flip);
      // 이름
      ctx.font = `17px ${FONT}`;
      ctx.textAlign = i === 0 ? 'left' : 'right';
      ctx.lineWidth = 4; ctx.strokeStyle = '#1b1b2f';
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
        ctx.font = `11px ${FONT}`; ctx.fillStyle = rr.color;
        ctx.textAlign = i === 0 ? 'left' : 'right';
        ctx.fillText(`${rr.name} ${Math.floor(f.res)}/${f.resMax}`, i === 0 ? gx + 206 : gx - 6, by + 57);
      }
      // 버프 목록
      const labels = f.buffs.filter((bf) => bf.label);
      labels.forEach((bf, k) => {
        ctx.font = `12px ${FONT}`;
        ctx.textAlign = i === 0 ? 'left' : 'right';
        ctx.fillStyle = bf.color;
        const secs = Math.ceil((bf.frames - bf.age) / 60);
        ctx.fillText(`▲ ${bf.label} ${secs}s`, i === 0 ? x : x + bw, by + 76 + k * 15);
      });

      // 초필 게이지 (하단)
      const mw = 240, mx = i === 0 ? 30 : W - 30 - mw, my = C.HEIGHT - 30;
      const full = f.meter >= C.METER_MAX;
      drawBar(ctx, mx, my, mw, 12, f.meter / C.METER_MAX, null, full ? (game.frame % 20 < 10 ? '#ff6bd6' : '#ffd166') : '#4fc3f7', flip);
      ctx.font = `13px ${FONT}`; ctx.textAlign = i === 0 ? 'left' : 'right';
      ctx.fillStyle = full ? '#ffd166' : '#cfe8ff';
      const superName = f.def.super ? f.def.super.name : '초필살기';
      ctx.fillText(full ? `${superName} 준비!` : `필살 ${Math.floor(f.meter)}%`, i === 0 ? mx : mx + mw, my - 6);

      // 콤보 표시 (맞는 쪽 기준 -> 때린 쪽 화면에)
      if (f.comboTaken >= 2) {
        const cx = i === 0 ? W - 150 : 150;
        ctx.textAlign = 'center';
        ctx.font = `40px ${FONT}`;
        ctx.lineWidth = 6; ctx.strokeStyle = '#1b1b2f';
        ctx.strokeText(`${f.comboTaken} HIT`, cx, 190);
        ctx.fillStyle = '#ffd166'; ctx.fillText(`${f.comboTaken} HIT`, cx, 190);
        ctx.font = `16px ${FONT}`; ctx.fillStyle = '#fff';
        ctx.fillText(`${f.comboDamage} 데미지`, cx, 212);
      }
    });

    // 타이머
    const tm = Math.max(0, Math.ceil(game.timer));
    ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#1b1b2f'; ctx.lineWidth = 4;
    roundRect(ctx, W / 2 - 36, 10, 72, 54, 16); ctx.fill(); ctx.stroke();
    ctx.font = `36px ${FONT}`; ctx.textAlign = 'center';
    ctx.fillStyle = tm <= 10 ? '#ff4d4d' : '#1b1b2f';
    ctx.fillText(String(tm), W / 2, 52);
  }

  function drawBubble(ctx, f) {
    if (!f.bubble) return;
    const text = f.bubble.text;
    ctx.font = `15px ${FONT}`;
    const w = Math.min(320, ctx.measureText(text).width + 22);
    const x = Math.max(10, Math.min(C.WIDTH - w - 10, f.x - w / 2));
    const y = f.y - f.height * f.def.stats.height - 70;
    ctx.globalAlpha = Math.min(1, f.bubble.frames / 15);
    ctx.fillStyle = '#fff'; ctx.strokeStyle = '#1b1b2f'; ctx.lineWidth = 3;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(x, y, w, 30, 15); else ctx.rect(x, y, w, 30);
    ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(f.x - 6, y + 30); ctx.lineTo(f.x + 6, y + 30); ctx.lineTo(f.x, y + 42); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#111'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(text, x + w / 2, y + 15, w - 12);
    ctx.textBaseline = 'alphabetic';
    ctx.globalAlpha = 1;
  }

  function bigText(ctx, text, y, color, size) {
    ctx.font = `${size || 72}px ${FONT}`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 10; ctx.strokeStyle = '#1b1b2f';
    ctx.strokeText(text, C.WIDTH / 2, y);
    ctx.fillStyle = color || '#fff';
    ctx.fillText(text, C.WIDTH / 2, y);
    ctx.textBaseline = 'alphabetic';
  }

  IF.Renderer = { fixFont, roundRect, stroke, computePose, drawFighter, drawProjectile, drawStage, drawHUD, drawBubble, bigText, shade, api, FONT };
})(window.IF = window.IF || {});
