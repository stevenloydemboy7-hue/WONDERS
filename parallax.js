/* Themed parallax backdrop for each "learn more" page.
   Three silhouette layers (far, middle, near) plus a sun / moon glow sit behind the text and
   slide at different speeds as you scroll. script.js adds them with pxHTML() and moves them
   with detailParallax(). Each wonder gets its own scenery. */

(function () {
  const NS = 'http://www.w3.org/2000/svg';

  // small shape helpers (all drawn on a 1440 x 600 canvas, ground at y = 600)
  function tower(x, y) {
    return '<path d="M' + (x - 18) + ' ' + (y + 4) + 'V' + (y - 40) + 'h8v-8h8v8h8v-8h8v8h8V' + (y + 4) + 'Z"/>';
  }
  function pine(x, y, s) {
    return '<path d="M' + x + ' ' + (y - 90 * s) + 'l' + (22 * s) + ' ' + (44 * s) + 'h-' + (10 * s) + 'l' + (26 * s) + ' ' + (46 * s) +
           'h-' + (96 * s) + 'l' + (26 * s) + '-' + (46 * s) + 'h-' + (10 * s) + 'Z"/>';
  }
  function cypress(x, y, s) {
    return '<path d="M' + x + ' ' + (y - 150 * s) + 'Q' + (x + 26 * s) + ' ' + (y - 60 * s) + ' ' + (x + 20 * s) + ' ' + y +
           'H' + (x - 20 * s) + 'Q' + (x - 26 * s) + ' ' + (y - 60 * s) + ' ' + x + ' ' + (y - 150 * s) + 'Z"/>';
  }
  function palm(x, y, s) {
    return '<path d="M' + (x - 5 * s) + ' ' + y + 'Q' + (x + 10 * s) + ' ' + (y - 80 * s) + ' ' + (x + 24 * s) + ' ' + (y - 140 * s) +
           'l-' + (5 * s) + ' 2Q' + (x + 6 * s) + ' ' + (y - 80 * s) + ' ' + (x + 5 * s) + ' ' + y + 'Z"/>' +
           '<path d="M' + (x + 22 * s) + ' ' + (y - 140 * s) + 'q-' + (50 * s) + '-' + (6 * s) + '-' + (74 * s) + ' ' + (26 * s) +
           'q' + (40 * s) + '-' + (22 * s) + ' ' + (74 * s) + ' ' + (-14 * s) + 'q' + (50 * s) + '-' + (30 * s) + ' ' + (78 * s) + ' ' + (10 * s) +
           'q-' + (30 * s) + '-' + (34 * s) + '-' + (78 * s) + ' ' + (-22 * s) + 'Z"/>';
  }
  function cloud(x, y, s) {
    return '<ellipse cx="' + x + '" cy="' + y + '" rx="' + (110 * s) + '" ry="' + (24 * s) + '"/>' +
           '<ellipse cx="' + (x - 50 * s) + '" cy="' + (y - 18 * s) + '" rx="' + (56 * s) + '" ry="' + (26 * s) + '"/>' +
           '<ellipse cx="' + (x + 40 * s) + '" cy="' + (y - 26 * s) + '" rx="' + (62 * s) + '" ry="' + (30 * s) + '"/>';
  }
  // a row of arches cut out of a block (even-odd fill)
  function arcade(y0, h, n, x0, x1) {
    const w = (x1 - x0) / n;
    let d = 'M' + x0 + ' 600V' + y0 + 'H' + x1 + 'V600Z';
    for (let i = 0; i < n; i++) {
      const ax = x0 + i * w + w * 0.2, aw = w * 0.6;
      d += 'M' + ax.toFixed(1) + ' ' + (y0 + h) + 'V' + (y0 + h * 0.4) + 'a' + (aw / 2).toFixed(1) + ' ' + (aw / 2).toFixed(1) + ' 0 0 1 ' + aw.toFixed(1) + ' 0V' + (y0 + h) + 'Z';
    }
    return '<path fill-rule="evenodd" d="' + d + '"/>';
  }
  function steps(cx, base, n, w0, h) {
    let d = 'M' + (cx - w0 / 2) + ' ' + base;
    for (let i = 0; i < n; i++) {
      const inset = (w0 / 2) * (i + 1) / (n + 1) * 0.92;
      d += 'V' + (base - h * (i + 1)) + 'H' + (cx - w0 / 2 + inset);
    }
    d += 'H' + (cx + w0 / 2 - (w0 / 2) * n / (n + 1) * 0.92);
    for (let i = n - 1; i >= 0; i--) {
      const inset = (w0 / 2) * (i + 1) / (n + 1) * 0.92;
      d += 'V' + (base - h * i) + 'H' + (cx + w0 / 2 - (i === 0 ? 0 : (w0 / 2) * i / (n + 1) * 0.92));
    }
    return '<path d="' + d + 'Z"/>';
  }

  const art = {
    'great-wall': {
      sun: 'moon',
      far: '<path d="M0 600V380L140 300L260 360L400 250L560 350L720 270L880 360L1040 260L1200 340L1340 290L1440 330V600Z"/>',
      mid: '<path d="M0 600V430L180 405L360 335L540 385L720 305L900 365L1100 285L1280 345L1440 315V600Z"/>' +
           tower(360, 335) + tower(720, 305) + tower(1100, 285) + tower(1420, 318),
      near: pine(80, 600, 1.2) + pine(230, 600, .9) + pine(1120, 600, 1.1) + pine(1290, 600, 1.4) + pine(1400, 600, .8) +
            '<path d="M0 600V560Q180 520 360 570T720 565T1080 575T1440 555V600Z"/>'
    },
    petra: {
      sun: 'sun',
      far: '<path d="M0 600V200L80 220L120 120L220 180L260 70L340 160L380 600Z"/>' +
           '<path d="M1440 600V180L1350 210L1310 100L1200 170L1150 50L1090 150L1060 600Z"/>',
      mid: '<path fill-rule="evenodd" d="M600 600V210H840V600Z' +
           'M632 600V330H664V600ZM692 600V330H724V600ZM752 600V330H784V600ZM812 600V330H844V600Z"/>' +
           '<path d="M690 210Q720 140 750 210Z"/><path d="M590 210H850V190H590Z"/><path d="M0 600V470L200 440L360 520V600Z"/><path d="M1440 600V460L1260 430L1100 510V600Z"/>',
      near: '<path d="M0 600V545Q60 500 140 540T300 560V600Z"/><path d="M1440 600V540Q1360 495 1280 535T1100 565V600Z"/>' +
            '<path d="M1180 600V500h12V470h-16v-30h10v30h8V440h10v60h12v-30h10v50h8V600Z"/>' +
            '<path d="M260 600V520h10V490h-12v-24h8v24h6V470h8v50h10V600Z"/>'
    },
    taj: {
      sun: 'moon',
      far: '<path d="M0 600V430Q60 380 140 430T300 420T460 440T620 410T780 440T940 415T1100 440T1260 410T1440 430V600Z"/>',
      mid: '<path d="M560 600V400H880V600Z"/>' +
           '<path d="M630 400Q630 270 720 235Q810 270 810 400Z"/><path d="M718 235V185H722V235Z"/><circle cx="720" cy="182" r="5"/>' +
           '<path d="M575 400Q575 350 605 340Q635 350 635 400Z"/><path d="M805 400Q805 350 835 340Q865 350 865 400Z"/>' +
           '<path d="M470 600V300H492V600ZM948 600V300H970V600Z"/>' +
           '<path d="M464 300H498V288H464ZM942 300H976V288H942Z"/>' +
           '<path d="M470 288Q481 250 492 288ZM948 288Q959 250 970 288Z"/>' +
           '<path d="M0 600V560H1440V600Z"/>',
      near: cypress(130, 600, 1.5) + cypress(230, 600, 1.1) + cypress(1210, 600, 1.1) + cypress(1310, 600, 1.5) +
            '<path d="M0 600V575H1440V600Z"/>'
    },
    christ: {
      sun: 'sun',
      far: '<path d="M0 600V420Q300 330 560 365Q720 190 900 340Q1200 380 1440 330V600Z"/>',
      mid: cloud(220, 330, 1.3) + cloud(1160, 270, 1.6) + cloud(720, 450, 1.8) + cloud(1340, 460, 1),
      near: '<path d="M580 322H860V300H580Z"/><path d="M692 300H748L760 520H680Z"/><circle cx="720" cy="280" r="19"/>' +
            '<path d="M660 520H780V600H660Z"/><path d="M0 600V545Q200 500 400 550T800 560T1200 540T1440 560V600Z"/>'
    },
    colosseum: {
      sun: 'sun',
      far: arcade(420, 90, 18, 0, 1440),
      mid: arcade(340, 130, 11, 80, 1360),
      near: '<path d="M70 600V500H110V600Z"/><path d="M60 500H120V488H60Z"/><path d="M1320 600V470H1366V600Z"/><path d="M1310 470H1376V456H1310Z"/>' +
            '<path d="M0 600V565Q200 540 420 570T900 560T1440 570V600Z"/>'
    },
    chichen: {
      sun: 'sun',
      far: '<path d="M0 600V440Q70 390 150 440T300 430T450 450T600 420T760 450T920 420T1080 450T1240 420T1440 440V600Z"/>',
      mid: steps(720, 600, 9, 520, 26) + '<path d="M650 366H790V310H650Z"/><path d="M640 310H800V298H640Z"/>' +
           '<path d="M0 600V540Q150 500 320 560V600Z"/><path d="M1440 600V535Q1290 495 1120 560V600Z"/>',
      near: palm(120, 600, 1.5) + palm(300, 600, 1) + palm(1170, 600, 1.1) + palm(1330, 600, 1.6) +
            '<path d="M0 600V572Q240 548 480 575T960 568T1440 575V600Z"/>'
    },
    machu: {
      sun: 'sun',
      far: '<path d="M0 600V330L120 240L220 310L330 190L440 300L560 250L700 380L860 270L1000 350L1140 220L1280 330L1440 270V600Z"/>',
      mid: '<path d="M880 600L980 300L1040 190L1100 280L1160 330L1260 600Z"/>' +
           '<path d="M0 600V470L200 410L420 470L520 600Z"/>' +
           '<path d="M60 560H340V548H100V536H300V524H140V512H260V500H180V490H230Z"/>',
      near: '<ellipse cx="260" cy="560" rx="360" ry="34"/><ellipse cx="1120" cy="575" rx="420" ry="30"/><ellipse cx="700" cy="590" rx="520" ry="26"/>' +
            '<path d="M0 600V545H280V528H520V510H700V528H980V545H1440V600Z"/>'
    }
  };

  // sun or moon glow (position and look are set in style.css)
  window.pxHTML = function (id) {
    const a = art[id];
    if (!a) return '';
    const layer = function (cls, inner) {
      return '<svg class="pxl ' + cls + '" viewBox="0 0 1440 600" preserveAspectRatio="xMidYMax slice" xmlns="' + NS + '" aria-hidden="true">' + inner + '</svg>';
    };
    return '<div class="pxbg" aria-hidden="true"><div class="pxstage">' +
      '<div class="pxsky"></div>' +
      '<div class="pxorb ' + a.sun + '"></div>' +
      layer('far', a.far) + layer('mid', a.mid) + layer('near', a.near) +
      '</div></div>';
  };

  // move the layers and the photos as the page scrolls
  window.detailParallax = function (detail) {
    const ground = detail.querySelector('.ground');
    if (!ground) return;
    const vh = window.innerHeight;
    const box = ground.getBoundingClientRect();
    const span = Math.max(1, box.height - vh);
    const t = Math.max(0, Math.min(1, -box.top / span));   // 0 at the top of the page text, 1 at the end

    const speeds = { far: [70, 60], mid: [170, -90], near: [330, 130] };   // [rise in px, sideways drift in px]
    Object.keys(speeds).forEach(function (k) {
      const el = ground.querySelector('.pxl.' + k);
      if (!el) return;
      const s = speeds[k];
      el.style.transform = 'translate3d(' + ((t - 0.5) * s[1]).toFixed(1) + 'px,' + ((1 - t) * s[0]).toFixed(1) + 'px,0)';
    });
    const orb = ground.querySelector('.pxorb');
    if (orb) orb.style.transform = 'translate3d(' + (t * 120 - 60).toFixed(1) + 'px,' + (t * 160).toFixed(1) + 'px,0)';

    // other cards and boxes drift a little at their own depth
    detail.querySelectorAll('.glance, .dyk, .model-card, .visit-info, .quiz, .map').forEach(function (el, i) {
      const r = el.getBoundingClientRect();
      if (r.bottom < -80 || r.top > vh + 80) return;
      const p = (r.top + r.height / 2 - vh / 2) / vh;
      el.style.setProperty('--py', (p * (i % 2 ? -14 : 14)).toFixed(1) + 'px');
    });
  };
})();
