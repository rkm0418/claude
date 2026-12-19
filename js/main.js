/* 진입점: 고정 60fps 루프 */
(function (IF) {
  'use strict';
  const C = IF.CONFIG;

  const App = {
    difficulty: 1,
    init(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.kb = new IF.Keyboard();
      this.scene = new IF.Scenes.TitleScene(this);
      const unlock = () => IF.Sound.init();
      window.addEventListener('keydown', unlock);
      window.addEventListener('pointerdown', unlock);
      this.fit();
      window.addEventListener('resize', () => this.fit());
      let last = performance.now(), acc = 0;
      const step = 1000 / C.FPS;
      const loop = (now) => {
        acc += Math.min(250, now - last);
        last = now;
        while (acc >= step) {
          this.scene.update();
          this.kb.endFrame();
          acc -= step;
        }
        this.scene.draw(this.ctx);
        requestAnimationFrame(loop);
      };
      requestAnimationFrame(loop);
    },
    setScene(s) { this.scene = s; },
    fit() {
      const s = Math.min(window.innerWidth / C.WIDTH, window.innerHeight / C.HEIGHT);
      this.canvas.style.width = Math.floor(C.WIDTH * s) + 'px';
      this.canvas.style.height = Math.floor(C.HEIGHT * s) + 'px';
    },
  };

  IF.App = App;
  // 폰트를 먼저 불러온 뒤 시작 (캔버스는 폰트가 늦게 오면 기본 폰트로 그려버림)
  window.addEventListener('load', () => {
    const start = () => App.init(document.getElementById('game'));
    const timeout = new Promise((r) => setTimeout(r, 2500));
    const font = document.fonts ? document.fonts.load('24px "Jua"', '가나다ABC') : Promise.resolve();
    Promise.race([font, timeout]).catch(() => {}).then(start);
  });
})(window.IF = window.IF || {});
