/**
 * Paint one Pacific Crossing scene in 1440 × 900 coordinates. Only the sky,
 * mountains and road texture are cached. Keep canvases local to the component.
 */
export function createPainter(context: CanvasRenderingContext2D, truck: HTMLImageElement, login: boolean) {
  type Paint = string | CanvasGradient;
  const { sin, cos, abs, min, max } = Math;
  const PI = Math.PI,
    TAU = 2 * PI;
  const wrap = (x: number, m: number) => ((x % m) + m) % m;
  const rng = (seed: number) => () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  let c = context,
    t = 0,
    loginWide = false,
    smallDash = false,
    sunRatio = 1;
  const cache = new Map<string, HTMLCanvasElement>();
  const axles = [
    [127, 318, 44],
    [223, 320, 45],
    [781, 335, 52],
    [893, 337, 53],
    [1372, 346, 58],
  ];
  const matte = (w: number, h: number) => {
    const a = document.createElement("canvas");
    a.width = w;
    a.height = h;
    return a;
  };
  function baked(key: string, w: number, h: number, paint: () => void) {
    if (!cache.has(key)) {
      const prev = c,
        a = matte(w, h);
      c = a.getContext("2d")!;
      paint();
      c = prev;
      cache.set(key, a);
    }
    return cache.get(key)!;
  }
  function place(x: number, y: number, s: number, angle: number, draw: () => void) {
    c.save();
    c.translate(x, y);
    if (angle) c.rotate(angle);
    c.scale(s, s);
    draw();
    c.restore();
  }
  function box(x: number, y: number, w: number, h: number, color: Paint, r = 0) {
    c.fillStyle = color;
    if (!r) c.fillRect(x, y, w, h);
    else {
      c.beginPath();
      c.roundRect(x, y, w, h, r);
      c.fill();
    }
  }
  function oval(x: number, y: number, rx: number, ry: number, col: Paint) {
    c.fillStyle = col;
    c.beginPath();
    c.ellipse(x, y, rx, ry, 0, 0, TAU);
    c.fill();
  }
  const disk = (x: number, y: number, r: number, col: Paint) => oval(x, y, r, r, col);
  function path(a: number[]) {
    c.beginPath();
    c.moveTo(a[0], a[1]);
    for (let i = 2; i < a.length; i += 2) c.lineTo(a[i], a[i + 1]);
  }
  function poly(a: number[], color: Paint) {
    path(a);
    c.closePath();
    c.fillStyle = color;
    c.fill();
  }
  function line(a: number[], color: Paint, w = 1) {
    path(a);
    c.strokeStyle = color;
    c.lineWidth = w;
    c.stroke();
  }
  function grad(g: CanvasGradient, colors: string[]) {
    colors.forEach((v, i) => g.addColorStop(i / (colors.length - 1), v));
    return g;
  }
  const vgrad = (a: number, b: number, ...colors: string[]) => grad(c.createLinearGradient(0, a, 0, b), colors);
  const hgrad = (a: number, b: number, ...colors: string[]) => grad(c.createLinearGradient(a, 0, b, 0), colors);
  const sky = (...colors: string[]) => box(0, 0, 1440, 900, vgrad(0, 840, ...colors));
  function glow(x: number, y: number, r: number, color: string, ratio = 1) {
    c.save();
    c.translate(x, y);
    c.scale(1, ratio);
    const g = c.createRadialGradient(0, 0, 0, 0, 0, r);
    g.addColorStop(0, color);
    g.addColorStop(1, color.slice(0, 7) + "00");
    box(-r, -r, r * 2, r * 2, g);
    c.restore();
  }
  function repeatLayer(img: HTMLCanvasElement, offset: number, y = 0) {
    const x = -wrap(offset, img.width);
    c.drawImage(img, x, y);
    if (x + img.width < 1440) c.drawImage(img, x + img.width, y);
  }
  function ridge(seed: number, y: number, amp: number, color: Paint, rough = 4) {
    const p: number[] = [0, 900],
      rand = rng(seed);
    let noise = 0;
    for (let i = 0; i <= 1440; i += 3) {
      const a = (i * TAU) / 1440;
      noise = 0.82 * noise + rough * (rand() - 0.5);
      p.push(
        i,
        y +
          amp * (0.63 * sin(a * 3 + seed) + 0.28 * sin(a * 7 + seed * 2) + 0.14 * sin(a * 14 + seed)) +
          noise * sin(a * 0.5),
      );
    }
    poly(p.concat([1440, 900]), color);
  }
  function clouds(seed: number, col: Paint, top = 80) {
    const rand = rng(seed);
    for (let i = 0; i < 32; i++) {
      const x = rand() * 1440,
        y = top + rand() * 295,
        w = 30 + rand() * 220;
      for (let j = 0; j < 7; j++) {
        let cx = x + rand() * w * 0.58,
          cy = y + rand() * 8;
        poly(
          [
            cx,
            cy,
            cx + w * 0.31,
            cy - 2,
            cx + w * 0.39,
            cy - 4,
            cx + w * 0.46,
            cy - 2,
            cx + w,
            cy,
            cx + w * 0.48,
            cy + 1.5,
          ],
          col,
        );
      }
    }
  }
  function skyBird(x: number, y: number, z: number, p: number) {
    const wing = sin(p) * 6;
    place(x, y, z, -0.12, () => {
      line([-15, wing, -7, wing * 0.7, 0, 3, 6, wing * 0.7, 15, wing], "#14293b", 2);
    });
  }
  function road(y: number, distance: number, tone: string, hi: string) {
    box(0, y, 1440, 900 - y, vgrad(y, 900, tone, "#141825", "#080b15"));
    box(0, y + 4, 1440, 3, hi);
    const grain = baked("gravel", 1440, 250, () => {
      const r = rng(64);
      for (let j = 0; j < 1450; j++)
        box(r() * 1440, r() * 245, r() * 100, r() * 1.8, r() > 0.6 ? "#fff1" : "#0002");
    });
    repeatLayer(grain, distance, y);
    for (let i = -1; i < 5; i++) {
      const x = i * 420 - wrap(distance, 420);
      poly([x, y + 102, x + 221, y + 102, x + 198, y + 109, x - 18, y + 109], hi);
    }
  }
  function tire(r: number) {
    disk(0, 0, r * 0.54, "#262837");
    for (let j = 0; j < 10; j++) {
      c.rotate(TAU / 10);
      oval(0, -r * 0.427, r * 0.078, r * 0.066, "#080b12");
      disk(0, -r * 0.289, r * 0.046, "#e7d7b3");
    }
    disk(0, 0, r * 0.203, hgrad(-r * 0.22, r * 0.22, "#151727", "#e8d6b8", "#584d48", "#fff2da"));
    disk(0, 0, r * 0.101, "#191c24");
    box(-r * 0.014, -r * 0.51, r * 0.03, r * 0.14, "#f6dfbf");
  }
  function rig(x: number, ground: number, w: number, travel: number, pitch = 0) {
    const scale = w / 1640;
    place(x, ground, scale, pitch, () => {
      c.translate(0, -404);
      poly([-85, 366, 786, 379, 1590, 383, 1560, 414, 861, 402, 20, 375], "#08071095");
      c.drawImage(truck, 0, 1.5 * sin(travel / 90));
      axles.forEach(([a, b, r]) => place(a, b, 1, travel / r, () => tire(r)));
      glow(1588, 289, 120, "#fff1b051");
      glow(18, 212, 67, "#ff330988");
      poly([1588, 277, 2000, 250, 2000, 403, 1588, 299], hgrad(1588, 1990, "#fff9be7a", "#ffd18600"));
    });
  }
  function pacific() {
    const skyLayer = baked("bay", 1440, 900, () => {
      sky("#192f51", "#525c81", "#f68e68", "#ffd28a", "#ba6964", "#2e284b");
      glow(loginWide ? 753 : 1080, 300, 257, "#ffb76f");
      oval(
        loginWide ? 772 : 1080,
        300,
        111 / max(1, sunRatio),
        111 * min(1, sunRatio),
        vgrad(189, 404, "#ffffdb", "#ffcf7e"),
      );
      clouds(58, "#fff2b415", 118);
      ridge(12, 455, 42, "#98566b", 2);
      ridge(32, 507, 38, "#664860", 1.5);
      box(0, 533, 1440, 165, vgrad(533, 670, "#ed926f", "#5a617a", "#262f4e"));
      const random = rng(54);
      for (let j = 0; j < 670; j++) {
        const x = random() * 1440,
          y = 533 + random() * 137;
        box(
          x,
          y,
          3 + random() * 67,
          1.5,
          abs(x - (loginWide ? 753 : 1050)) < random() * 155 ? "#ffe59dba" : "#3c34432e",
        );
      }
      for (let j = 0; j < 3; j++) {
        let x = 680 + j * 270,
          y = 558 + j * 23;
        poly([x - 20, y, x + 19, y, x + 10, y + 5, x - 11, y + 5], "#22283d");
        poly([x, y - 4, x, y - 47, x - 15, y - 4], "#fff4ce");
        poly([x + 3, y - 32, x + 3, y - 4, x + 16, y - 4], "#feaa73");
      }
    });
    c.drawImage(skyLayer, 0, 0);
    const span = 1550;
    const tower = wrap((loginWide ? 865 : 1210) - t * 43 + 370, span) - 370;
    const cable = "#702f39";
    for (let a = tower - span; a < 1450; a += span) {
      const height = (dx: number) => 140 + 330 * (1 - ((2 * dx) / span - 1) ** 2);
      for (let i = 0; i < span; i += 31) {
        line([a + i, height(i), a + i, 552], "#5a2a3594", 2.5);
        line([a + i + 37, height(i) + 22, a + i + 37, 553], "#9c3f3a95", 1.4);
      }
      c.beginPath();
      c.moveTo(a, 140);
      c.quadraticCurveTo(a + span * 0.5, 800, a + span, 140);
      c.strokeStyle = cable;
      c.lineWidth = 8;
      c.stroke();
      c.beginPath();
      c.moveTo(a + 37, 162);
      c.quadraticCurveTo(a + 37 + span * 0.5, 822, a + 37 + span, 162);
      c.strokeStyle = "#bd4a35";
      c.lineWidth = 5;
      c.stroke();
    }
    for (const x of [tower, tower + span]) {
      for (let i = 0; i < 2; i++) {
        const xx = x + i * 98;
        poly([xx - 20, 96, xx + 14, 96, xx + 27, 672, xx - 31, 672], "#7c2830");
        poly([xx - 20, 96, xx - 8, 108, xx - 11, 672, xx - 31, 672], "#e45832");
        box(xx - 22, 110, 37, 14, "#9e3928");
        box(xx - 9, 81, 7, 18, "#813134");
        disk(xx - 6, 80, 3, "#fffade");
        glow(xx - 5, 81, 19, "#ff8c35");
      }
      for (let y of [149, 235, 333, 439, 516]) {
        box(x - 2, y, 94, 19, "#9e382b");
        box(x - 1, y, 102, 4, "#ff9050");
        poly([x + 14, y + 19, x + 38, y + 19, x + 14, y + 36], "#682837");
        poly([x + 74, y + 19, x + 92, y + 19, x + 74, y + 36], "#682837");
      }
    }
    box(0, 542, 1440, 18, "#6e2e38");
    for (let j = -1; j < 40; j++) {
      const x = j * 46 - wrap(t * 62, 46);
      line([x, 560, x + 23, 583, x + 46, 560], "#612534", 4);
    }
    box(0, 582, 1440, 7, "#642838");
    c.save();
    c.globalAlpha = 0.08 + 0.29 * 0.73;
    box(0, 350, 1440, 323, vgrad(350, 670, "#fee2c100", "#ffe1c0", "#f7e2d5", "#d78a7800"));
    for (let i = 0; i < 5; i++)
      glow(wrap(100 + i * 336 - t * 28, 1840) - 200, 560 + 24 * sin(i), 422, "#fee1c2a0", 0.13);
    c.restore();
    for (let j = 0; j < 7; j++)
      skyBird(
        wrap(810 + j * 55 + t * 19, 1550),
        204 + 29 * sin(j * 4.3 + t * 0.58) + j * 7,
        0.47 + 0.13 * (j % 3),
        4 * t + j,
      );
    const d = 865 * t;
    for (let j = 0; j < 34; j++) box(j * 51 - wrap(d * 0.73, 51), 635, 6, 57, "#392738");
    box(0, 633, 1440, 7, "#ee7440");
    box(0, 640, 1440, 4, "#5a3435");
    road(679, d, "#463349", "#de9a6d");
    placeRig(d);
  }

  function placeRig(d: number) {
    const sx = c.getTransform().a,
      sy = c.getTransform().d;
    const wide = (sx / sy) * 1.6;
    const width = smallDash
      ? min(1190, 1440 / wide)
      : loginWide
        ? min(803, 2570 / wide)
        : login
          ? min(1190, 1450 / wide)
          : min(776, 2580 / wide);
    const x =
      (loginWide ? 68 : login || smallDash ? 720 - width / 2 : 1370 - width) + sin(t * 0.53) * 14;
    c.save();
    c.translate(x, smallDash ? 685 : 722);
    c.scale(1, sx / sy);
    rig(0, 0, width, (d * 1640) / width);
    c.restore();
  }

  return (seconds: number, viewport: number) => {
    const { width, height } = context.canvas;
    const wide = login && viewport > 900;
    const ratio = width / height / 1.6;
    if (wide !== loginWide || ratio !== sunRatio) cache.clear();
    loginWide = wide;
    smallDash = !login && viewport <= 700;
    sunRatio = ratio;
    t = seconds;
    c.setTransform(width / 1440, 0, 0, height / 900, 0, 0);
    pacific();
  };
}
