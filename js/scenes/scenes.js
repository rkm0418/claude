/* 화면(씬): 타이틀 / 캐릭터 선택 / 대전 */
(function (IF) {
  'use strict';
  const C = IF.CONFIG;
  const R = IF.Renderer;
  const FONT = R.FONT;
  const K1 = IF.KEYMAPS.p1, K2 = IF.KEYMAPS.p2;

  const ARROWS = { 1: '↙', 2: '↓', 3: '↘', 4: '←', 5: '·', 6: '→', 7: '↖', 8: '↑', 9: '↗' };
  const BTN = { L: '약', H: '강', S: '특', '*': '공격' };
  function commandText(parsed) {
    return parsed.motion.split('').map((d) => ARROWS[d]).join('') + ' + ' + BTN[parsed.button];
  }
  IF.commandText = commandText;

  const DIFFICULTY = [{ name: '쉬움', level: 0.25 }, { name: '보통', level: 0.6 }, { name: '어려움', level: 0.95 }];

  function menuKeys(kb) {
    return {
      up: kb.justPressed([K1.up, K2.up]),
      down: kb.justPressed([K1.down, K2.down]),
      left: kb.justPressed([K1.left, K2.left]),
      right: kb.justPressed([K1.right, K2.right]),
      ok: kb.justPressed([].concat(K1.L, K1.start, K2.L)),
      back: kb.justPressed(['Escape', 'Backspace']),
    };
  }

  function bg(ctx, t) {
    const g = ctx.createLinearGradient(0, 0, 0, C.HEIGHT);
    g.addColorStop(0, '#7cc7ff'); g.addColorStop(1, '#4a6fe3');
    ctx.fillStyle = g; ctx.fillRect(0, 0, C.WIDTH, C.HEIGHT);
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.font = `22px ${FONT}`; ctx.textAlign = 'left';
    const sym = ['∫', 'Σ', 'π', 'H₂O', 'E=mc²', 'ㄱㄴㄷ', 'ABC', '√x', 'f(x)', '수능', '1등급'];
    for (let i = 0; i < 30; i++) {
      const x = (i * 137 + t * 0.3) % (C.WIDTH + 100) - 50;
      const y = (i * 71) % C.HEIGHT;
      ctx.fillText(sym[i % sym.length], x, y);
    }
  }

  // ---------------- 타이틀 ----------------
  class TitleScene {
    constructor(app) {
      this.app = app;
      this.t = 0;
      this.sel = 0;
      this.showHelp = false;
      this.items = [
        { label: '1P vs CPU', mode: 'cpu' },
        { label: '1P vs 2P', mode: 'versus' },
        { label: 'CPU vs CPU 관전', mode: 'watch' },
        { label: () => `CPU 난이도: ${DIFFICULTY[app.difficulty].name}`, action: 'diff' },
        { label: '조작법', action: 'help' },
      ];
    }
    update() {
      this.t++;
      const k = menuKeys(this.app.kb);
      if (this.showHelp) { if (k.ok || k.back) this.showHelp = false; return; }
      if (k.up) { this.sel = (this.sel + this.items.length - 1) % this.items.length; IF.Sound.play('select'); }
      if (k.down) { this.sel = (this.sel + 1) % this.items.length; IF.Sound.play('select'); }
      const it = this.items[this.sel];
      if (it.action === 'diff' && (k.left || k.right || k.ok)) {
        this.app.difficulty = (this.app.difficulty + (k.left ? DIFFICULTY.length - 1 : 1)) % DIFFICULTY.length;
        IF.Sound.play('select');
        return;
      }
      if (k.ok) {
        IF.Sound.play('confirm');
        if (it.action === 'help') this.showHelp = true;
        else if (it.mode) this.app.setScene(new SelectScene(this.app, it.mode));
      }
    }
    draw(ctx) {
      bg(ctx, this.t);
      R.bigText(ctx, '일타 파이터', 140, '#ffd166', 84);
      ctx.font = `20px ${FONT}`; ctx.textAlign = 'center'; ctx.fillStyle = '#ffffff';
      ctx.fillText('— 인강 강사 대난투 —', C.WIDTH / 2, 200);
      this.items.forEach((it, i) => {
        const y = 270 + i * 46;
        const label = typeof it.label === 'function' ? it.label() : it.label;
        ctx.font = `26px ${FONT}`;
        ctx.fillStyle = i === this.sel ? '#ffd166' : '#ffffff';
        ctx.lineWidth = 6; ctx.strokeStyle = '#1b1b2f'; ctx.lineJoin = 'round';
        ctx.strokeText((i === this.sel ? '▶ ' : '') + label, C.WIDTH / 2, y);
        ctx.fillText((i === this.sel ? '▶ ' : '') + label, C.WIDTH / 2, y);
      });
      ctx.font = `14px ${FONT}`; ctx.fillStyle = '#e8f1ff';
      ctx.fillText(`등록된 강사 ${IF.Characters.list.length}명  ·  W/S 또는 ↑/↓ 이동, J 또는 Enter 선택`, C.WIDTH / 2, C.HEIGHT - 24);
      if (IF.Characters.errors.length) {
        ctx.fillStyle = '#ff7b7b'; ctx.font = `13px ${FONT}`;
        ctx.fillText(`⚠ 등록 실패한 캐릭터 ${IF.Characters.errors.length}개 (브라우저 콘솔 확인)`, C.WIDTH / 2, C.HEIGHT - 46);
      }
      if (this.showHelp) drawHelp(ctx);
    }
  }

  function drawHelp(ctx) {
    ctx.fillStyle = 'rgba(0,0,0,0.88)'; ctx.fillRect(60, 40, C.WIDTH - 120, C.HEIGHT - 80);
    ctx.textAlign = 'left'; ctx.fillStyle = '#fff';
    const lines = [
      ['조작법', '#ffd166', 28],
      ['1P  이동: W A S D   약: J   강: K   특수: L', '#fff', 18],
      ['2P  이동: 방향키     약: 넘패드1 또는 ,   강: 넘패드2 또는 .   특수: 넘패드3 또는 /', '#fff', 18],
      ['', '#fff', 10],
      ['· 뒤로 누르기 = 가드 (하단기는 앉아서, 중단/점프 공격은 서서 가드)', '#cfe8ff', 16],
      ['· 앞앞 / 뒤뒤 = 대시 / 백스텝(잠깐 무적)', '#cfe8ff', 16],
      ['· 앉아 강공격 = 띄우기, 앉아 특수 = 다리걸기(다운)', '#cfe8ff', 16],
      ['· 필살기는 커맨드 입력 (예: ↓↘→ + 약). 약/강 공격 맞힌 후 필살기로 캔슬 가능', '#cfe8ff', 16],
      ['· 필살 게이지 100% 에서 초필살기 사용', '#cfe8ff', 16],
      ['· 대전 중 ESC: 일시정지 + 기술표    F1: 판정 박스 보기', '#cfe8ff', 16],
      ['', '#fff', 10],
      ['아무 키나 눌러 닫기', '#9fb3d9', 14],
    ];
    let y = 90;
    for (const [t, c, s] of lines) {
      ctx.font = `${s}px ${FONT}`; ctx.fillStyle = c;
      ctx.fillText(t, 100, y); y += s + 16;
    }
  }

  // ---------------- 캐릭터 선택 ----------------
  class SelectScene {
    constructor(app, mode) {
      this.app = app;
      this.mode = mode;   // cpu | versus | watch
      this.t = 0;
      this.cursor = [0, Math.min(1, IF.Characters.list.length - 1)];
      this.locked = [false, false];
      this.active = 0;    // cpu/watch 모드에서 지금 누구를 고르는 중인지
      this.previews = {};
      this.cols = 4;
    }
    preview(def) {
      if (!this.previews[def.id]) {
        const f = new IF.Fighter(def, 0, new IF.PlayerInput(null, null));
        this.previews[def.id] = f;
      }
      return this.previews[def.id];
    }
    moveCursor(i, dx, dy) {
      const n = IF.Characters.list.length;
      let c = this.cursor[i] + dx + dy * this.cols;
      c = (c % n + n) % n;
      this.cursor[i] = c;
      IF.Sound.play('select');
    }
    update() {
      this.t++;
      const kb = this.app.kb;
      const list = IF.Characters.list;
      if (!list.length) { if (kb.justPressed(['Escape', 'Backspace'])) this.app.setScene(new TitleScene(this.app)); return; }
      const handle = (i, km) => {
        if (this.locked[i]) {
          if (kb.justPressed([].concat(km.S, 'Backspace'))) { this.locked[i] = false; if (this.mode !== 'versus') this.active = i; }
          return;
        }
        if (kb.justPressed(km.left)) this.moveCursor(i, -1, 0);
        if (kb.justPressed(km.right)) this.moveCursor(i, 1, 0);
        if (kb.justPressed(km.up)) this.moveCursor(i, 0, -1);
        if (kb.justPressed(km.down)) this.moveCursor(i, 0, 1);
        if (kb.justPressed([].concat(km.L, km.start))) {
          this.locked[i] = true;
          IF.Sound.play('confirm');
          if (this.mode !== 'versus' && i === 0) { this.active = 1; this.cursor[1] = this.cursor[0]; }
        }
      };
      if (this.mode === 'versus') { handle(0, K1); handle(1, K2); }
      else {
        // 1P 가 두 명 다 고름 (키는 1P/2P 아무 쪽이나)
        const both = {
          left: [K1.left, K2.left], right: [K1.right, K2.right], up: [K1.up, K2.up], down: [K1.down, K2.down],
          L: [].concat(K1.L, K2.L), S: [].concat(K1.S, K2.S), start: [].concat(K1.start),
        };
        if (this.locked[0] && !this.locked[1] && kb.justPressed([].concat(both.S, 'Backspace'))) {
          this.locked[0] = false; this.active = 0; return;
        }
        handle(this.active, both);
      }
      if (kb.justPressed('Escape') && !this.locked[0]) { this.app.setScene(new TitleScene(this.app)); return; }

      if (this.locked[0] && this.locked[1]) {
        if (!this.readyAt) this.readyAt = this.t;
        if (this.t - this.readyAt > 30) {
          const a = list[this.cursor[0]], b = list[this.cursor[1]];
          const cpu = this.mode === 'cpu' ? [false, true] : this.mode === 'watch' ? [true, true] : [false, false];
          this.app.setScene(new FightScene(this.app, a, b, cpu, this.mode));
        }
      } else this.readyAt = null;
    }
    draw(ctx) {
      bg(ctx, this.t);
      const list = IF.Characters.list;
      R.bigText(ctx, '강사 선택', 42, '#ffd166', 34);
      if (!list.length) {
        R.bigText(ctx, '등록된 캐릭터가 없습니다', 270, '#ff7b7b', 30);
        return;
      }
      const cw = 150, ch = 170, gap = 14;
      const cols = Math.min(this.cols, list.length);
      const gx = (C.WIDTH - (cols * cw + (cols - 1) * gap)) / 2, gy = 70;
      list.forEach((def, i) => {
        const x = gx + (i % this.cols) * (cw + gap), y = gy + Math.floor(i / this.cols) * (ch + gap);
        ctx.save();
        R.roundRect(ctx, x, y, cw, ch, 14); ctx.clip();
        ctx.fillStyle = '#f3e3c8'; ctx.fillRect(x, y, cw, ch);
        ctx.fillStyle = def.stage.boardColor; ctx.fillRect(x, y, cw, ch * 0.62);
        const f = this.preview(def);
        f.x = x + cw / 2; f.y = y + ch - 26; f.stateFrame = this.t; f.state = 'idle'; f.facing = 1;
        ctx.save(); ctx.translate(f.x, f.y); ctx.scale(0.72, 0.72); ctx.translate(-f.x, -f.y);
        R.drawFighter(ctx, f, null);
        ctx.restore();
        ctx.fillStyle = 'rgba(27,27,47,0.85)'; ctx.fillRect(x, y + ch - 26, cw, 26);
        ctx.restore();
        ctx.strokeStyle = '#1b1b2f'; ctx.lineWidth = 4; R.roundRect(ctx, x, y, cw, ch, 14); ctx.stroke();
        ctx.font = `15px ${FONT}`; ctx.textAlign = 'center'; ctx.fillStyle = '#fff';
        ctx.fillText(def.name, x + cw / 2, y + ch - 8);
        if (def.subject) {
          ctx.font = `11px ${FONT}`; ctx.fillStyle = '#ffd166'; ctx.textAlign = 'left';
          ctx.fillText(def.subject, x + 6, y + 16);
        }
        // 커서
        [0, 1].forEach((p) => {
          if (this.cursor[p] !== i) return;
          if (this.mode !== 'versus' && p === 1 && this.active === 0 && !this.locked[1]) return;
          const col = p === 0 ? '#ff5d5d' : '#4fa3ff';
          ctx.strokeStyle = col; ctx.lineWidth = this.locked[p] ? 6 : 3 + (this.t % 30 < 15 ? 1 : 0);
          const o = p * 5;
          ctx.strokeRect(x + o, y + o, cw - o * 2, ch - o * 2);
          ctx.fillStyle = col; ctx.font = `13px ${FONT}`; ctx.textAlign = p === 0 ? 'left' : 'right';
          const tag = (this.mode === 'cpu' && p === 1) || this.mode === 'watch' ? (p === 0 ? '1P' : 'CPU') : p === 0 ? '1P' : '2P';
          ctx.fillText(this.locked[p] ? tag + ' ✔' : tag, p === 0 ? x + 6 : x + cw - 6, y + 32);
        });
      });

      // 정보 패널
      const focus = this.mode === 'versus' ? [0, 1] : [this.active];
      focus.forEach((p, k) => {
        const def = list[this.cursor[p]];
        const w = focus.length === 2 ? 440 : 900;
        const x = focus.length === 2 ? (k === 0 ? 30 : C.WIDTH - 30 - w) : 30;
        const y = gy + Math.ceil(list.length / this.cols) * (ch + gap) + 4;
        drawInfo(ctx, def, x, y, w, C.HEIGHT - y - 34, focus.length === 1);
      });
      ctx.font = `13px ${FONT}`; ctx.fillStyle = '#e8f1ff'; ctx.textAlign = 'center';
      const who = this.mode === 'versus' ? '' : this.active === 0 ? (this.mode === 'watch' ? '왼쪽 CPU 선택 중 · ' : '내 캐릭터 선택 중 · ') : '상대 CPU 선택 중 · ';
      ctx.fillText(`${who}이동: 방향 / 결정: 약공격(J) 또는 Enter / 취소: 특수(L) / 타이틀: ESC`, C.WIDTH / 2, C.HEIGHT - 12);
    }
  }

  function drawInfo(ctx, def, x, y, w, h, wide) {
    ctx.fillStyle = 'rgba(27,27,47,0.82)'; ctx.strokeStyle = '#1b1b2f'; ctx.lineWidth = 4;
    R.roundRect(ctx, x, y, w, h, 16); ctx.fill(); ctx.stroke();
    ctx.textAlign = 'left';
    ctx.font = `20px ${FONT}`; ctx.fillStyle = '#fff';
    ctx.fillText(`${def.name}`, x + 14, y + 26);
    const nw = ctx.measureText(def.name).width;
    ctx.font = `14px ${FONT}`; ctx.fillStyle = '#ffd166';
    ctx.fillText(`${def.subject ? '[' + def.subject + '] ' : ''}${def.title}`, x + 22 + nw, y + 26);
    ctx.font = `13px ${FONT}`; ctx.fillStyle = '#cfd8e8';
    ctx.fillText(def.description || '', x + 14, y + 47, w - 28);
    let ty = y + 70;
    if (def.passive && def.passive.name) {
      ctx.fillStyle = '#9ad0ff'; ctx.font = `13px ${FONT}`;
      ctx.fillText(`패시브 「${def.passive.name}」 ${def.passive.description || ''}`, x + 14, ty, w - 28);
      ty += 20;
    }
    const items = def.specials.map((s) => [s.name, commandText(s.parsed) + (s.air ? ' (공중)' : '') + (s.resourceCost ? ` [${def.resource ? def.resource.name : '게이지'} ${s.resourceCost}]` : '')]);
    if (def.super) items.push([`★ ${def.super.name}`, commandText(def.super.parsed) + ' (필살 100%)']);
    ctx.font = `13px ${FONT}`;
    const colW = wide ? (w - 28) / 2 : w - 28;
    items.forEach((it, i) => {
      const col = wide ? i % 2 : 0, row = wide ? Math.floor(i / 2) : i;
      const ix = x + 14 + col * colW, iy = ty + row * 18;
      if (iy > y + h - 4) return;
      ctx.fillStyle = it[0].startsWith('★') ? '#ff9ff3' : '#fff';
      ctx.fillText(it[0], ix, iy);
      ctx.fillStyle = '#ffd166';
      ctx.fillText(it[1], ix + 150, iy);
    });
  }

  // ---------------- 대전 ----------------
  class FightScene {
    constructor(app, a, b, cpu, mode) {
      this.app = app;
      this.args = [a, b, cpu, mode];
      this.mode = mode;
      this.match = new IF.Match(a, b, { keyboard: app.kb, cpu, cpuLevel: DIFFICULTY[app.difficulty].level });
      this.paused = false;
    }
    update() {
      const kb = this.app.kb, m = this.match;
      if (kb.justPressed('F1')) m.debug = !m.debug;
      if (m.phase === 'matchEnd') {
        if (m.phaseFrame > 90) {
          if (kb.justPressed([].concat(K1.L, K1.start, K2.L))) { this.app.setScene(new FightScene(this.app, ...this.args)); return; }
          if (kb.justPressed(['Escape', 'Backspace', K1.S])) { this.app.setScene(new SelectScene(this.app, this.mode)); return; }
        }
        m.update();
        return;
      }
      if (kb.justPressed(['Escape', 'KeyP'])) { this.paused = !this.paused; return; }
      if (this.paused) {
        if (kb.justPressed('Backspace')) this.app.setScene(new SelectScene(this.app, this.mode));
        if (kb.justPressed('KeyT')) this.app.setScene(new TitleScene(this.app));
        return;
      }
      m.update();
    }
    draw(ctx) {
      const m = this.match;
      const off = m.fx.offset();
      ctx.save();
      ctx.translate(off.x, off.y);
      R.drawStage(ctx, m.stage, m.frame);
      // 맞는 중인 캐릭터를 뒤에
      const order = m.fighters.slice().sort((a, b) => (a.state === 'attack' ? 1 : 0) - (b.state === 'attack' ? 1 : 0));
      for (const f of order) R.drawFighter(ctx, f, m);
      for (const p of m.projectiles) R.drawProjectile(ctx, p, m);
      m.fx.draw(ctx);
      for (const f of m.fighters) R.drawBubble(ctx, f);
      ctx.restore();

      if (m.fx.flashFrames > 0) {
        ctx.globalAlpha = m.fx.flashFrames / 12; ctx.fillStyle = m.fx.flashColor;
        ctx.fillRect(0, 0, C.WIDTH, C.HEIGHT); ctx.globalAlpha = 1;
      }
      if (m.superFreeze > 0 && m.superInfo) this.drawCutIn(ctx, m);
      R.drawHUD(ctx, m);

      // 상태 글자
      if (m.phase === 'intro') {
        const t = m.phaseFrame, end = m.round === 1 ? 150 : 90;
        if (t < end - 35) R.bigText(ctx, m.round === 1 ? `ROUND ${m.round}` : `ROUND ${m.round}`, 230, '#fff', 64);
        else R.bigText(ctx, '수업 시작!', 230, '#ffd166', 72);
      } else if (m.phase === 'fight' && m.phaseFrame < 30) {
        ctx.globalAlpha = 1 - m.phaseFrame / 30;
        R.bigText(ctx, '수업 시작!', 230, '#ffd166', 72);
        ctx.globalAlpha = 1;
      } else if (m.phase === 'ko') {
        if (m.timeUp) R.bigText(ctx, '종 쳤습니다! (TIME UP)', 220, '#ff9f43', 52);
        else R.bigText(ctx, 'K.O.', 220, '#ff4757', 110);
        if (m.phaseFrame > 90) {
          const w = m.roundWinner;
          R.bigText(ctx, w ? `${w.def.name} 승리` : '무승부', 310, '#fff', 36);
        }
      } else if (m.phase === 'matchEnd') {
        const w = m.winner;
        ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fillRect(0, 160, C.WIDTH, 190);
        R.bigText(ctx, `${w.def.name} 최종 승리!`, 215, '#ffd166', 54);
        ctx.font = `20px ${FONT}`; ctx.fillStyle = '#fff'; ctx.textAlign = 'center';
        ctx.fillText(`"${w.bubble ? w.bubble.text : IF.Util.pick(w.def.quotes.win)}"`, C.WIDTH / 2, 275);
        if (m.phaseFrame > 90) {
          ctx.font = `16px ${FONT}`; ctx.fillStyle = '#cfe8ff';
          ctx.fillText('J / Enter: 재대결     L / ESC: 캐릭터 선택', C.WIDTH / 2, 325);
        }
      }
      if (this.paused) this.drawPause(ctx);
    }
    drawCutIn(ctx, m) {
      const s = m.superInfo, f = s.f;
      const t = C.SUPER_FREEZE - m.superFreeze;
      ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(0, 0, C.WIDTH, C.HEIGHT);
      const slide = Math.min(1, t / 8);
      const y = 170;
      ctx.save();
      ctx.fillStyle = f.def.visual.aura || '#ffd166';
      ctx.globalAlpha = 0.85;
      ctx.beginPath();
      const dir = f.side === 0 ? 1 : -1;
      const x0 = dir > 0 ? -C.WIDTH + C.WIDTH * slide : C.WIDTH - C.WIDTH * slide;
      ctx.moveTo(x0, y); ctx.lineTo(x0 + C.WIDTH, y - 30); ctx.lineTo(x0 + C.WIDTH, y + 110); ctx.lineTo(x0, y + 140); ctx.closePath(); ctx.fill();
      ctx.restore();
      R.bigText(ctx, s.name, y + 55, '#fff', 54);
      ctx.font = `18px ${FONT}`; ctx.textAlign = 'center'; ctx.fillStyle = '#111';
      ctx.fillText(`${f.def.name} — "${s.quote}"`, C.WIDTH / 2, y + 100);
    }
    drawPause(ctx) {
      ctx.fillStyle = 'rgba(0,0,0,0.93)'; ctx.fillRect(0, 0, C.WIDTH, C.HEIGHT);
      R.bigText(ctx, '일시정지 · 기술표', 40, '#ffd166', 30);
      this.match.fighters.forEach((f, i) => {
        const def = f.def;
        const x = i === 0 ? 30 : C.WIDTH / 2 + 10, w = C.WIDTH / 2 - 40;
        let y = 80;
        ctx.textAlign = 'left';
        ctx.font = `18px ${FONT}`; ctx.fillStyle = i === 0 ? '#ff7b7b' : '#7fb8ff';
        ctx.fillText(`${i === 0 ? '1P' : '2P'} ${def.name} (${def.title})`, x, y); y += 24;
        if (def.passive && def.passive.name) {
          ctx.font = `13px ${FONT}`; ctx.fillStyle = '#9ad0ff';
          ctx.fillText(`패시브 「${def.passive.name}」`, x, y); y += 17;
          ctx.fillStyle = '#cfd8e8';
          ctx.fillText(def.passive.description || '', x, y, w); y += 22;
        }
        const rows = def.specials.map((s) => [s.name, commandText(s.parsed), s.description]);
        if (def.super) rows.push(['★ ' + def.super.name, commandText(def.super.parsed), def.super.description]);
        for (const r of rows) {
          ctx.font = `14px ${FONT}`; ctx.fillStyle = r[0].startsWith('★') ? '#ff9ff3' : '#fff';
          ctx.fillText(r[0], x, y);
          ctx.fillStyle = '#ffd166'; ctx.fillText(r[1], x + 170, y); y += 17;
          if (r[2]) { ctx.font = `12px ${FONT}`; ctx.fillStyle = '#a9b7cf'; ctx.fillText(r[2], x + 10, y, w - 10); y += 18; }
        }
        y += 6;
        ctx.font = `12px ${FONT}`; ctx.fillStyle = '#8fa3c4';
        const n = def.moves;
        ctx.fillText(`노멀기: 약 ${n.L.name} / 강 ${n.H.name} / 특 ${n.S.name}`, x, y, w); y += 16;
        ctx.fillText(`앉아: ${n.cL.name} / ${n.cH.name} / ${n.cS.name}`, x, y, w); y += 16;
        ctx.fillText(`점프: ${n.jL.name} / ${n.jH.name} / ${n.jS.name}`, x, y, w);
      });
      ctx.font = `14px ${FONT}`; ctx.fillStyle = '#cfe8ff'; ctx.textAlign = 'center';
      ctx.fillText('ESC: 계속   Backspace: 캐릭터 선택   T: 타이틀   F1: 판정 박스', C.WIDTH / 2, C.HEIGHT - 18);
    }
  }

  IF.Scenes = { TitleScene, SelectScene, FightScene, DIFFICULTY };
})(window.IF = window.IF || {});
