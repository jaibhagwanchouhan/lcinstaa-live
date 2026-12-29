import { AntiRepetitionDirector } from './melodies.js';
import { FeltPianoSynth } from './audio.js';

const WIDTH = 1080;
const HEIGHT = 1920;
const TOP_LANE_Y = 212;
const WOOD_TOP_Y = 1592;
const HIT_Y = 1512;

// Symmetric sub-columns inside LEFT EYE (0..540) and RIGHT EYE (540..1080)
const TILE_WIDTH = 196;
const SUBCOL_X = [
  [64, 300],   // Left lane outer, inner
  [584, 820],  // Right lane inner, outer
];
const EYE_CENTERS_X = [270, 810];

// Subtle Warm Classic Color Themes (Rotate every ~45–60s so every minute feels fresh)
const THEMES = [
  {
    name: 'cream-sage',
    bgCenter: '#FFF9EB',
    bg: '#FCF5E5',
    bgEdge: '#F6EAD2',
    track: '#EFE1C4',
    trackBorder: '#9FA88A',
    primary: '#5F7347',
    primarySoft: '#738655',
    primaryTop: '#7E9061',
    darkTileTop: '#363A38',
    darkTile: '#2C302E',
    darkTileBottom: '#232725',
    darkLip: '#181B19',
    charcoalSub: '#474B48',
    secondaryTop: '#DF6846',
    secondary: '#D65E3D',
    secondaryBottom: '#C55131',
    secondaryDeep: '#B54729',
    secondaryLip: '#9B3A20',
    primaryRgb: '95, 115, 71',
    secondaryRgb: '214, 94, 61',
    eyeLeftStroke: '#293920',
    eyeLeftIris: '#2F4126',
    eyeLeftPupil: '#151F11',
    eyeRightStroke: '#B44325',
    eyeRightIris: '#9C391F',
    eyeRightPupil: '#561D0E',
    cardBg: 'rgba(252, 245, 229, 0.94)',
    cardBorder: '#D4C5A7',
    guideLine: 'rgba(212, 190, 150, 0.36)',
    woodStops: ['#8A532B', '#7B4F2E', '#66381A', '#4E2911'],
    leafDark: '#5D7342',
    leafMid: '#6D844D',
    leafLight: '#829A61',
    leafVein: '#8BA468',
    leafVeinLight: '#A4C17C',
    leafStem: '#5E7342',
    leafStemDeep: '#4D6632',
  },
  {
    name: 'ivory-olive',
    bgCenter: '#FFFDF7',
    bg: '#FAF3E8',
    bgEdge: '#EFE2CE',
    track: '#ECE0CA',
    trackBorder: '#A3AC94',
    primary: '#6B7A58',
    primarySoft: '#7D8D69',
    primaryTop: '#889873',
    darkTileTop: '#453C35',
    darkTile: '#3A322C',
    darkTileBottom: '#2F2823',
    darkLip: '#211B18',
    charcoalSub: '#554B43',
    secondaryTop: '#D47553',
    secondary: '#C96846',
    secondaryBottom: '#B85A3A',
    secondaryDeep: '#A94F30',
    secondaryLip: '#913E23',
    primaryRgb: '107, 122, 88',
    secondaryRgb: '201, 104, 70',
    eyeLeftStroke: '#38432D',
    eyeLeftIris: '#48563A',
    eyeLeftPupil: '#22291B',
    eyeRightStroke: '#A94F30',
    eyeRightIris: '#944328',
    eyeRightPupil: '#4F2112',
    cardBg: 'rgba(250, 243, 232, 0.94)',
    cardBorder: '#D2C5AF',
    guideLine: 'rgba(204, 186, 154, 0.36)',
    woodStops: ['#815230', '#734A2D', '#5F3A20', '#482914'],
    leafDark: '#596845',
    leafMid: '#6B7A58',
    leafLight: '#82916D',
    leafVein: '#8F9E7A',
    leafVeinLight: '#A8B792',
    leafStem: '#5A6946',
    leafStemDeep: '#485636',
  },
  {
    name: 'beige-slate',
    bgCenter: '#FCF6E9',
    bg: '#F7EEDB',
    bgEdge: '#EADCC0',
    track: '#E9DCC0',
    trackBorder: '#8EA29E',
    primary: '#4F6D6A',
    primarySoft: '#60807D',
    primaryTop: '#6C8C89',
    darkTileTop: '#685A4D',
    darkTile: '#5A4D41',
    darkTileBottom: '#4C4036',
    darkLip: '#3A3028',
    charcoalSub: '#5A4D41',
    secondaryTop: '#DB8464',
    secondary: '#D27858',
    secondaryBottom: '#C0694A',
    secondaryDeep: '#AC593C',
    secondaryLip: '#93482E',
    primaryRgb: '79, 109, 106',
    secondaryRgb: '210, 120, 88',
    eyeLeftStroke: '#324846',
    eyeLeftIris: '#43605D',
    eyeLeftPupil: '#1F2F2E',
    eyeRightStroke: '#AC593C',
    eyeRightIris: '#984B30',
    eyeRightPupil: '#542616',
    cardBg: 'rgba(247, 238, 219, 0.94)',
    cardBorder: '#CCBFA3',
    guideLine: 'rgba(196, 179, 146, 0.36)',
    woodStops: ['#855937', '#764E31', '#623E24', '#4A2D18'],
    leafDark: '#476360',
    leafMid: '#567572',
    leafLight: '#6B8B87',
    leafVein: '#7E9D99',
    leafVeinLight: '#97B4AF',
    leafStem: '#496562',
    leafStemDeep: '#39524F',
  },
];

// Mode icon SVGs
const MODE_ICONS = {
  blink: `
    <svg width="68" height="44" viewBox="0 0 68 44" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M8 14 C20 30, 48 30, 60 14" stroke="#FCF7EB" stroke-width="5.5" stroke-linecap="round"/>
      <path d="M16 21 L10 31" stroke="#FCF7EB" stroke-width="4.5" stroke-linecap="round"/>
      <path d="M27 25 L23 36" stroke="#FCF7EB" stroke-width="4.5" stroke-linecap="round"/>
      <path d="M41 25 L45 36" stroke="#FCF7EB" stroke-width="4.5" stroke-linecap="round"/>
      <path d="M52 21 L58 31" stroke="#FCF7EB" stroke-width="4.5" stroke-linecap="round"/>
    </svg>`,
  tap: `
    <svg width="60" height="50" viewBox="0 0 60 50" fill="none" xmlns="http://www.w3.org/2000/svg">
      <circle cx="30" cy="18" r="11" stroke="#FCF7EB" stroke-width="4" stroke-opacity="0.7"/>
      <circle cx="30" cy="18" r="5" fill="#FCF7EB"/>
      <path d="M25 22 V41 C25 43.2 26.8 45 29 45 H37 C40.5 45 43 42.5 43 39 V29 C43 27 41.2 25.5 39.2 25.8 L35 26.6 V18 C35 15.2 32.8 13 30 13 C27.2 13 25 15.2 25 18 Z" fill="#FCF7EB" fill-opacity="0.92"/>
    </svg>`,
  rest: `
    <svg width="60" height="48" viewBox="0 0 60 48" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M36 9 C25 11, 18 20, 20 31 C22 40, 31 45, 42 41 C35 40, 29 34, 29 25 C29 17, 32 12, 36 9 Z" fill="#FCF7EB"/>
      <circle cx="44" cy="15" r="3" fill="#FCF7EB"/>
      <circle cx="50" cy="24" r="2.2" fill="#FCF7EB" fill-opacity="0.85"/>
    </svg>`,
};

function formatTime(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

function createWalnutTextureCanvas(woodStops) {
  const w = WIDTH;
  const h = HEIGHT - WOOD_TOP_Y;
  const off = document.createElement('canvas');
  off.width = w;
  off.height = h;
  const c = off.getContext('2d');

  // Rich base walnut tone gradient
  const baseGrad = c.createLinearGradient(0, 0, 0, h);
  baseGrad.addColorStop(0, woodStops[0]);
  baseGrad.addColorStop(0.08, woodStops[1]);
  baseGrad.addColorStop(0.56, woodStops[2]);
  baseGrad.addColorStop(1, woodStops[3]);
  c.fillStyle = baseGrad;
  c.fillRect(0, 0, w, h);

  // Subtle top bevel sheen
  const bevel = c.createLinearGradient(0, 0, 0, 12);
  bevel.addColorStop(0, 'rgba(232, 175, 118, 0.52)');
  bevel.addColorStop(0.45, 'rgba(170, 108, 60, 0.25)');
  bevel.addColorStop(1, 'rgba(60, 28, 10, 0)');
  c.fillStyle = bevel;
  c.fillRect(0, 0, w, 12);

  // Organic woodgrain fibers (deterministic seeded curves)
  let seed = 44711;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  for (let i = 0; i < 150; i++) {
    const y0 = 8 + rand() * (h - 14);
    const amp = 2 + rand() * 7;
    const freq = 0.004 + rand() * 0.007;
    const phase = rand() * Math.PI * 2;
    const dark = rand() > 0.35;
    c.strokeStyle = dark
      ? `rgba(48, 22, 8, ${(0.08 + rand() * 0.16).toFixed(3)})`
      : `rgba(172, 108, 56, ${(0.05 + rand() * 0.11).toFixed(3)})`;
    c.lineWidth = 1 + rand() * 3.2;
    c.beginPath();
    for (let x = 0; x <= w; x += 24) {
      const yy = y0 + Math.sin(x * freq + phase) * amp + Math.cos(x * freq * 0.43) * (amp * 0.5);
      if (x === 0) c.moveTo(x, yy);
      else c.lineTo(x, yy);
    }
    c.stroke();
  }

  // Plank join subtle seams
  [92, 198].forEach((py) => {
    c.fillStyle = 'rgba(40, 18, 6, 0.32)';
    c.fillRect(0, py, w, 2);
    c.fillStyle = 'rgba(184, 120, 68, 0.14)';
    c.fillRect(0, py + 2, w, 1.5);
  });

  // Gentle side vignette darkening to balance botanical corners
  const sideVig = c.createRadialGradient(w * 0.5, h * 0.45, 220, w * 0.5, h * 0.5, 680);
  sideVig.addColorStop(0, 'rgba(0,0,0,0)');
  sideVig.addColorStop(1, 'rgba(28, 12, 4, 0.28)');
  c.fillStyle = sideVig;
  c.fillRect(0, 0, w, h);

  return off;
}

class BlinkGameApp {
  constructor() {
    this.canvas = document.getElementById('game-canvas');
    this.ctx = this.canvas.getContext('2d');
    this.walnutCanvases = THEMES.map((th) => createWalnutTextureCanvas(th.woodStops));
    this.currentThemeIndex = 0;

    // DOM HUD elements
    this.elTitle = document.getElementById('song-title');
    this.elSubtitle = document.getElementById('song-subtitle');
    this.elModeBadge = document.getElementById('mode-badge');
    this.elModeIcon = document.getElementById('mode-icon');
    this.elModeTop = document.getElementById('mode-label-top');
    this.elModeBottom = document.getElementById('mode-label-bottom');
    this.elProgressFill = document.getElementById('progress-fill');
    this.elTimer = document.getElementById('round-timer');
    this.elHint = document.getElementById('mode-hint');
    this.elRestOverlay = document.getElementById('rest-overlay');
    this.elRestCountdown = document.getElementById('rest-countdown');
    this.elRestBlinks = document.getElementById('rest-stat-blinks');
    this.elRestCombo = document.getElementById('rest-stat-combo');

    const params = new URLSearchParams(window.location.search);
    const seedParam = params.get('seed');
    this.seed = seedParam
      ? parseInt(seedParam, 10)
      : (Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0;
    this.manualRender = params.get('manualRender') === '1';

    this.director = new AntiRepetitionDirector(this.seed);
    this.director.ensureScheduledThrough(120);

    // Visual state tracked per lane
    this.manualTapTime = [-10, -10];
    this.lastRenderedRoundIndex = -1;
    this.currentTimeSec = 0;

    // Live Web Audio state
    this.audioCtx = null;
    this.synth = null;
    this.audioStartWallCtxTime = 0;
    this.scheduledAudioRoundIdx = 0;
    this.scheduledAudioEventIdx = 0;

    // Ambient floating cream dust motes (deterministic base phases)
    this.motes = Array.from({ length: 18 }, (_, i) => ({
      x: ((i * 197) % 940) + 70,
      yPhase: (i * 0.173) % 1,
      speed: 0.018 + (i % 5) * 0.005,
      r: 3 + (i % 4) * 1.4,
      alpha: 0.22 + (i % 3) * 0.1,
    }));

    this._bindInteractiveInputs();

    if (!this.manualRender) {
      this._initLiveAudio();
      this._startLiveLoop();
    } else {
      document.body.classList.add('manual-render');
      this.seek(0);
    }
  }

  _bindInteractiveInputs() {
    const triggerLane = (lane) => {
      this.manualTapTime[lane] = this.currentTimeSec;
      this._ensureAudioUnlocked();
    };
    window.addEventListener('pointerdown', (e) => {
      if (this.manualRender) return;
      const lane = e.clientX < WIDTH / 2 ? 0 : 1;
      triggerLane(lane);
    });
    window.addEventListener('keydown', (e) => {
      if (this.manualRender) return;
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') triggerLane(0);
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') triggerLane(1);
    });
  }

  _ensureAudioUnlocked() {
    if (!this.audioCtx) return;
    if (this.audioCtx.state === 'suspended') {
      this.audioCtx.resume().catch(() => {});
    }
  }

  _initLiveAudio() {
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      this.audioCtx = new Ctx({ sampleRate: 44100 });
      this.synth = new FeltPianoSynth(this.audioCtx);
      this.audioStartWallCtxTime = this.audioCtx.currentTime;
      this._ensureAudioUnlocked();
    } catch (err) {
      console.warn('Web Audio initialization failed:', err);
    }
  }

  _pumpLiveAudio(streamTimeSec) {
    if (!this.audioCtx || !this.synth) return;
    if (this.audioCtx.state === 'suspended') {
      this.audioCtx.resume().catch(() => {});
    }
    const lookaheadSec = 0.25;
    const horizon = streamTimeSec + lookaheadSec;
    this.director.ensureScheduledThrough(horizon + 45);

    while (this.scheduledAudioRoundIdx < this.director.rounds.length) {
      const round = this.director.rounds[this.scheduledAudioRoundIdx];
      while (this.scheduledAudioEventIdx < round.audioEvents.length) {
        const ev = round.audioEvents[this.scheduledAudioEventIdx];
        if (ev.time > horizon) return;
        const whenCtx = this.audioStartWallCtxTime + ev.time;
        if (whenCtx >= this.audioCtx.currentTime - 0.05) {
          this.synth.scheduleEvent(ev, whenCtx);
        }
        this.scheduledAudioEventIdx++;
      }
      this.scheduledAudioRoundIdx++;
      this.scheduledAudioEventIdx = 0;
    }
  }

  _startLiveLoop() {
    const startPerf = performance.now();
    const tick = (now) => {
      const elapsedSec = (now - startPerf) / 1000;
      this.currentTimeSec = elapsedSec;
      this._pumpLiveAudio(elapsedSec);
      this.renderFrame(elapsedSec);
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  seek(timeSec) {
    this.currentTimeSec = Math.max(0, timeSec);
    this.renderFrame(this.currentTimeSec);
  }

  _applyTheme(themeIdx) {
    const idx = ((themeIdx % THEMES.length) + THEMES.length) % THEMES.length;
    this.currentThemeIndex = idx;
    const th = THEMES[idx];
    const r = document.documentElement.style;
    r.setProperty('--bg-center', th.bgCenter);
    r.setProperty('--cream-bg', th.bg);
    r.setProperty('--bg-edge', th.bgEdge);
    r.setProperty('--cream-track', th.track);
    r.setProperty('--track-border', th.trackBorder);
    r.setProperty('--sage', th.primary);
    r.setProperty('--sage-soft', th.primarySoft);
    r.setProperty('--sage-top', th.primaryTop);
    r.setProperty('--charcoal', th.darkTile);
    r.setProperty('--charcoal-sub', th.charcoalSub);
    r.setProperty('--terracotta', th.secondary);
    r.setProperty('--terracotta-top', th.secondaryTop);
    r.setProperty('--terracotta-deep', th.secondaryDeep);
    r.setProperty('--card-bg', th.cardBg);
    r.setProperty('--card-border', th.cardBorder);
    r.setProperty('--leaf-dark', th.leafDark);
    r.setProperty('--leaf-mid', th.leafMid);
    r.setProperty('--leaf-light', th.leafLight);
    r.setProperty('--leaf-vein', th.leafVein);
    r.setProperty('--leaf-vein-light', th.leafVeinLight);
    r.setProperty('--leaf-stem', th.leafStem);
    r.setProperty('--leaf-stem-deep', th.leafStemDeep);
  }

  _updateHudDom(round, t) {
    const elapsed = Math.max(0, t - round.startSec);
    const pct = Math.max(0, Math.min(100, (elapsed / round.durationSec) * 100));

    if (this.lastRenderedRoundIndex !== round.index) {
      this.lastRenderedRoundIndex = round.index;
      this._applyTheme(round.themeIndex ?? round.index);
      this.elTitle.textContent = round.title;
      this.elSubtitle.textContent = round.subtitle;

      this.elModeBadge.classList.remove('mode-blink', 'mode-tap', 'mode-rest');
      this.elModeBadge.classList.add(`mode-${round.mode}`);
      this.elModeIcon.innerHTML = MODE_ICONS[round.mode] || MODE_ICONS.blink;
      this.elModeTop.textContent = round.labelTop;
      this.elModeBottom.textContent = round.labelBottom;
    }

    this.elProgressFill.style.width = `${pct.toFixed(2)}%`;
    this.elTimer.textContent = `${formatTime(elapsed)} / ${formatTime(round.durationSec)}`;

    // Subtle helpful prompt in TAP MODE or first few seconds of round
    if (round.mode === 'tap') {
      this.elHint.textContent = round.hint;
      this.elHint.classList.add('visible');
    } else {
      this.elHint.classList.remove('visible');
    }

    if (round.mode === 'rest') {
      const remaining = Math.max(1, Math.ceil(round.endSec - t));
      this.elRestCountdown.textContent = `Next song in ${remaining}s`;
      this.elRestBlinks.textContent = String(round.statsSnapshot.totalBlinks);
      this.elRestCombo.textContent = `${round.statsSnapshot.combo}x`;
      this.elRestOverlay.classList.add('visible');
    } else {
      this.elRestOverlay.classList.remove('visible');
    }
  }

  renderFrame(t) {
    const round = this.director.getRoundAt(t);
    this._updateHudDom(round, t);

    const ctx = this.ctx;
    ctx.clearRect(0, 0, WIDTH, HEIGHT);

    // 1. Subtle Cream Lane Architecture & Center Sage Divider
    this._drawLaneArchitecture(ctx, t, round);

    // 2. Collect visible falling tiles across active/neighbor rounds cleanly clipped to track
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, TOP_LANE_Y, WIDTH, WOOD_TOP_Y - TOP_LANE_Y);
    ctx.clip();

    const activeTiles = this._collectVisibleTiles(t);
    const recentHitsByLane = [[], []];

    for (const tile of activeTiles) {
      const dtSinceHit = t - tile.hitTime;
      const speedPxPerSec = (HIT_Y - 220) / tile.travelSec;
      const tileBottomY = HIT_Y + dtSinceHit * speedPxPerSec;
      const tileTopY = tileBottomY - tile.height;

      if (dtSinceHit >= 0 && dtSinceHit <= 0.6) {
        recentHitsByLane[tile.lane].push({ dt: dtSinceHit, colorVariant: tile.colorVariant });
      }

      if (tileBottomY < TOP_LANE_Y - 20 || tileTopY > WOOD_TOP_Y + 20) continue;

      let alpha = 1;
      if (dtSinceHit > 0.04) {
        alpha = Math.max(0, 1 - (dtSinceHit - 0.04) / 0.16);
      }
      if (alpha <= 0.01) continue;

      const x = SUBCOL_X[tile.lane][tile.subCol];
      const hitGlow = dtSinceHit >= -0.02 && dtSinceHit <= 0.16
        ? Math.sin(Math.min(1, (dtSinceHit + 0.02) / 0.18) * Math.PI)
        : 0;

      this._drawTile(ctx, x, tileTopY, TILE_WIDTH, tile.height, tile.colorVariant, alpha, hitGlow);
    }

    // Also include manual pointer/key taps
    for (let lane = 0; lane < 2; lane++) {
      const mdt = t - this.manualTapTime[lane];
      if (mdt >= 0 && mdt <= 0.55) {
        recentHitsByLane[lane].push({ dt: mdt, colorVariant: lane === 0 ? 'charcoal' : 'terracotta' });
      }
    }

    // Gentle floating calm dust motes during REST & LISTEN
    if (round.mode === 'rest') {
      this._drawCalmMotes(ctx, t);
    }

    ctx.restore();

    // 3. Bottom Walnut Wood Plank + Top Spill Glow
    const walnutBuf = this.walnutCanvases[this.currentThemeIndex] || this.walnutCanvases[0];
    ctx.drawImage(walnutBuf, 0, WOOD_TOP_Y);
    this._drawWoodRimGlow(ctx, recentHitsByLane, round);

    // 4. Glowing Hit Bar + Hit Ripples + Animated Left/Right Eye Icons
    this._drawHitBar(ctx, recentHitsByLane);
    for (let lane = 0; lane < 2; lane++) {
      this._drawEyeRipples(ctx, EYE_CENTERS_X[lane], HIT_Y, lane, recentHitsByLane[lane]);
      this._drawEyeIcon(ctx, EYE_CENTERS_X[lane], HIT_Y, lane, recentHitsByLane[lane], round.mode === 'rest', t);
    }
  }

  _collectVisibleTiles(t) {
    const curRound = this.director.getRoundAt(t);
    if (curRound.mode === 'rest') return [];
    const out = [];
    for (const r of this.director.rounds) {
      if (r.endSec < t - 1.5 || r.startSec > t + 4.5) continue;
      for (const tile of r.tiles) {
        if (t >= tile.hitTime - tile.travelSec - 0.1 && t <= tile.hitTime + 0.65) {
          out.push(tile);
        }
      }
    }
    return out;
  }

  _drawLaneArchitecture(ctx, t, round) {
    const th = THEMES[this.currentThemeIndex];
    // Faint vertical guide hairlines matching theme tone
    ctx.save();
    ctx.strokeStyle = th.guideLine;
    ctx.lineWidth = 1.6;
    const guideXs = [64, 156, 260, 300, 444, 496, 584, 650, 780, 820, 916, 1016];
    for (const gx of guideXs) {
      ctx.beginPath();
      ctx.moveTo(gx, TOP_LANE_Y);
      ctx.lineTo(gx, WOOD_TOP_Y);
      ctx.stroke();
    }

    // Crisp Theme Primary Center Divider
    ctx.strokeStyle = th.primarySoft;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(WIDTH / 2, TOP_LANE_Y - 4);
    ctx.lineTo(WIDTH / 2, WOOD_TOP_Y + 2);
    ctx.stroke();

    // Very faint ambient breathing tint during rest mode
    if (round.mode === 'rest') {
      const pulse = 0.5 + 0.5 * Math.sin(t * 1.15);
      ctx.fillStyle = `rgba(${th.primaryRgb}, ${(0.02 + pulse * 0.03).toFixed(3)})`;
      ctx.fillRect(0, TOP_LANE_Y, WIDTH, WOOD_TOP_Y - TOP_LANE_Y);
    }
    ctx.restore();
  }

  _drawRoundedRectPath(ctx, x, y, w, h, r) {
    const rad = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.arcTo(x + w, y, x + w, y + h, rad);
    ctx.arcTo(x + w, y + h, x, y + h, rad);
    ctx.arcTo(x, y + h, x, y, rad);
    ctx.arcTo(x, y, x + w, y, rad);
    ctx.closePath();
  }

  _drawTile(ctx, x, y, w, h, variant, alpha, hitGlow) {
    const th = THEMES[this.currentThemeIndex];
    const isCharcoal = variant === 'charcoal';
    ctx.save();
    ctx.globalAlpha = alpha;

    // 1. Soft drop shadow beneath tile
    ctx.shadowColor = isCharcoal ? 'rgba(44, 48, 46, 0.20)' : 'rgba(138, 52, 26, 0.24)';
    ctx.shadowBlur = 18;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 9;

    // Base darker 3D extrusion bevel silhouette (extends slightly downward)
    this._drawRoundedRectPath(ctx, x, y + 6, w, h - 2, 24);
    ctx.fillStyle = isCharcoal ? th.darkLip : th.secondaryLip;
    ctx.fill();

    // Clear shadow before main matte face
    ctx.shadowColor = 'transparent';
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;

    // 2. Main Matte 3D Front Face
    const faceGrad = ctx.createLinearGradient(x, y, x, y + h - 10);
    if (isCharcoal) {
      faceGrad.addColorStop(0, th.darkTileTop);
      faceGrad.addColorStop(0.55, th.darkTile);
      faceGrad.addColorStop(1, th.darkTileBottom);
    } else {
      faceGrad.addColorStop(0, th.secondaryTop);
      faceGrad.addColorStop(0.55, th.secondary);
      faceGrad.addColorStop(1, th.secondaryBottom);
    }
    this._drawRoundedRectPath(ctx, x, y, w, h - 10, 24);
    ctx.fillStyle = faceGrad;
    ctx.fill();

    // Subtle crisp top inner sheen
    ctx.strokeStyle = isCharcoal
      ? 'rgba(255, 255, 255, 0.08)'
      : 'rgba(255, 240, 224, 0.24)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Warm golden rim pulse at exact hit moment
    if (hitGlow > 0.01) {
      ctx.fillStyle = `rgba(255, 246, 214, ${(hitGlow * 0.22).toFixed(3)})`;
      ctx.fill();
      ctx.strokeStyle = `rgba(255, 236, 178, ${(hitGlow * 0.72).toFixed(3)})`;
      ctx.lineWidth = 3.5;
      ctx.stroke();
    }

    ctx.restore();
  }

  _drawCalmMotes(ctx, t) {
    ctx.save();
    for (const m of this.motes) {
      const progress = (m.yPhase + t * m.speed) % 1;
      const y = WOOD_TOP_Y - 60 - progress * (WOOD_TOP_Y - TOP_LANE_Y - 120);
      const driftX = m.x + Math.sin(t * 0.8 + m.yPhase * 14) * 18;
      const fade = Math.sin(progress * Math.PI);
      ctx.fillStyle = `rgba(218, 178, 114, ${(m.alpha * fade).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(driftX, y, m.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  _drawWoodRimGlow(ctx, recentHitsByLane, round) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, WOOD_TOP_Y, WIDTH, 90);
    ctx.clip();

    for (let lane = 0; lane < 2; lane++) {
      let flash = 0;
      for (const h of recentHitsByLane[lane]) {
        if (h.dt < 0.35) {
          flash = Math.max(flash, 1 - h.dt / 0.35);
        }
      }
      const boost = round.mode === 'rest' ? 0.35 : 0.28 + flash * 0.55;
      const cx = EYE_CENTERS_X[lane];
      const grad = ctx.createRadialGradient(cx, WOOD_TOP_Y - 18, 10, cx, WOOD_TOP_Y + 6, 165);
      grad.addColorStop(0, `rgba(255, 240, 198, ${(0.52 * boost).toFixed(3)})`);
      grad.addColorStop(0.55, `rgba(245, 212, 148, ${(0.22 * boost).toFixed(3)})`);
      grad.addColorStop(1, 'rgba(245, 212, 148, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(cx - 180, WOOD_TOP_Y, 360, 90);
    }
    ctx.restore();
  }

  _drawHitBar(ctx, recentHitsByLane) {
    ctx.save();
    // Ambient cream-gold halo around the horizontal hit line
    const halo = ctx.createLinearGradient(0, HIT_Y - 38, 0, HIT_Y + 42);
    halo.addColorStop(0, 'rgba(255, 244, 210, 0)');
    halo.addColorStop(0.5, 'rgba(255, 245, 212, 0.78)');
    halo.addColorStop(1, 'rgba(255, 244, 210, 0)');
    ctx.fillStyle = halo;
    ctx.fillRect(0, HIT_Y - 38, WIDTH, 80);

    // Core luminous bar
    ctx.shadowColor = 'rgba(246, 221, 152, 0.92)';
    ctx.shadowBlur = 20;
    ctx.fillStyle = 'rgba(255, 253, 246, 0.96)';
    ctx.fillRect(0, HIT_Y - 4, WIDTH, 8);
    ctx.shadowBlur = 0;

    // Bright localized flare beneath either hitting eye
    for (let lane = 0; lane < 2; lane++) {
      let intensity = 0;
      for (const h of recentHitsByLane[lane]) {
        if (h.dt < 0.28) intensity = Math.max(intensity, 1 - h.dt / 0.28);
      }
      if (intensity > 0.01) {
        const cx = EYE_CENTERS_X[lane];
        const barGlow = ctx.createRadialGradient(cx, HIT_Y, 8, cx, HIT_Y, 175);
        barGlow.addColorStop(0, `rgba(255, 255, 255, ${(0.95 * intensity).toFixed(3)})`);
        barGlow.addColorStop(0.45, `rgba(255, 232, 168, ${(0.55 * intensity).toFixed(3)})`);
        barGlow.addColorStop(1, 'rgba(255, 232, 168, 0)');
        ctx.fillStyle = barGlow;
        ctx.fillRect(cx - 180, HIT_Y - 56, 360, 112);
      }
    }
    ctx.restore();
  }

  _drawEyeRipples(ctx, cx, cy, lane, hits) {
    const th = THEMES[this.currentThemeIndex];
    ctx.save();
    const accent = lane === 0 ? th.primaryRgb : th.secondaryRgb;
    for (const h of hits) {
      const p = h.dt / 0.55;
      if (p < 0 || p > 1) continue;
      const easeOut = 1 - Math.pow(1 - p, 2.4);
      const radius = 58 + easeOut * 88;
      const alpha = (1 - p) * 0.62;

      ctx.strokeStyle = `rgba(${accent}, ${alpha.toFixed(3)})`;
      ctx.lineWidth = 5 * (1 - p * 0.7);
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.stroke();

      // Secondary warm gold inner ripple ring
      if (p < 0.75) {
        const p2 = p / 0.75;
        ctx.strokeStyle = `rgba(246, 224, 166, ${((1 - p2) * 0.58).toFixed(3)})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(cx, cy, 42 + p2 * 64, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  _drawEyeIcon(ctx, cx, cy, lane, hits, isRestMode, t) {
    const th = THEMES[this.currentThemeIndex];
    const isLeft = lane === 0;
    const strokeCol = isLeft ? th.eyeLeftStroke : th.eyeRightStroke;
    const irisCol = isLeft ? th.eyeLeftIris : th.eyeRightIris;
    const pupilCol = isLeft ? th.eyeLeftPupil : th.eyeRightPupil;

    // Determine blink aperture & subtle squash-bounce on hit
    let hitBlinkProgress = 0;
    let bounceScaleX = 1;
    let bounceScaleY = 1;

    for (const h of hits) {
      if (h.dt >= 0 && h.dt <= 0.26) {
        const u = h.dt / 0.26;
        const pulse = Math.sin(u * Math.PI);
        hitBlinkProgress = Math.max(hitBlinkProgress, pulse);
        bounceScaleX = 1 + pulse * 0.09;
        bounceScaleY = 1 - pulse * 0.12;
      }
    }

    const restOpen = isRestMode ? 0.14 + 0.04 * Math.sin(t * 1.4) : 1.0;
    const openness = Math.max(0.08, restOpen * (1 - hitBlinkProgress * 0.90));

    const eyeHalfW = 86;
    const fullHalfH = 44;
    const curHalfH = fullHalfH * openness;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(bounceScaleX, bounceScaleY);

    // Warm halo directly behind eye so it stands out cleanly on glowing line
    const halo = ctx.createRadialGradient(0, 0, 20, 0, 0, 128);
    halo.addColorStop(0, 'rgba(255, 248, 224, 0.92)');
    halo.addColorStop(0.65, 'rgba(252, 242, 208, 0.45)');
    halo.addColorStop(1, 'rgba(252, 242, 208, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, 0, 128, 0, Math.PI * 2);
    ctx.fill();

    if (isRestMode) {
      // Serene sleeping closed eyelid U-curve with downward lashes + gentle breathing pulse
      const breathe = 2 * Math.sin(t * 1.4);
      ctx.strokeStyle = strokeCol;
      ctx.lineWidth = 8.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-76, -8 + breathe);
      ctx.bezierCurveTo(-36, 28 + breathe, 36, 28 + breathe, 76, -8 + breathe);
      ctx.stroke();

      const lashes = [
        [-48, 12, -58, 30],
        [-18, 20, -23, 41],
        [18, 20, 23, 41],
        [48, 12, 58, 30],
      ];
      ctx.lineWidth = 7;
      for (const [x1, y1, x2, y2] of lashes) {
        ctx.beginPath();
        ctx.moveTo(x1, y1 + breathe);
        ctx.lineTo(x2, y2 + breathe);
        ctx.stroke();
      }
      ctx.restore();
      return;
    }

    // Helper trace for symmetric almond outline parameterized by openness
    const traceAlmond = () => {
      ctx.beginPath();
      ctx.moveTo(-eyeHalfW, 0);
      ctx.bezierCurveTo(
        -eyeHalfW * 0.48, -curHalfH * 1.32,
        eyeHalfW * 0.48, -curHalfH * 1.32,
        eyeHalfW, 0
      );
      ctx.bezierCurveTo(
        eyeHalfW * 0.48, curHalfH * 1.32,
        -eyeHalfW * 0.48, curHalfH * 1.32,
        -eyeHalfW, 0
      );
      ctx.closePath();
    };

    // 1. Sclera fill
    traceAlmond();
    ctx.fillStyle = '#FCF5E5';
    ctx.fill();

    // 2. Iris & Pupil clipped cleanly inside moving eyelids
    if (openness > 0.12) {
      ctx.save();
      traceAlmond();
      ctx.clip();

      ctx.fillStyle = irisCol;
      ctx.beginPath();
      ctx.arc(0, 0, 31, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = pupilCol;
      ctx.beginPath();
      ctx.arc(0, 0, 13.5, 0, Math.PI * 2);
      ctx.fill();

      // White specular catchlight
      ctx.fillStyle = '#FCF7EB';
      ctx.beginPath();
      ctx.arc(-9.5, -9, 5.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }

    // 3. Thick minimalist eyelid border
    traceAlmond();
    ctx.strokeStyle = strokeCol;
    ctx.lineWidth = 8.5;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.stroke();

    // 4. Three top rays above eyelid (flare slightly outward on hit!)
    const raySpread = hitBlinkProgress * 8;
    const baseY = -curHalfH * 1.05 - 20 - raySpread * 0.5;
    const rays = [
      { x0: -32, y0: baseY + 6, dx: -14, dy: -22 },
      { x0: 0,   y0: baseY - 2, dx: 0,   dy: -25 },
      { x0: 32,  y0: baseY + 6, dx: 14,  dy: -22 },
    ];
    ctx.strokeStyle = strokeCol;
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    for (const r of rays) {
      ctx.beginPath();
      ctx.moveTo(r.x0, r.y0);
      ctx.lineTo(r.x0 + r.dx, r.y0 + r.dy - raySpread);
      ctx.stroke();
    }

    ctx.restore();
  }

  // Called by Playwright headless test runner to capture sample-accurate Chromium Web Audio WAV
  async renderOfflineAudioWav(durationSec, sampleRate = 44100) {
    const OfflineCtx = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    const totalSamples = Math.ceil(durationSec * sampleRate);
    const offlineCtx = new OfflineCtx(2, totalSamples, sampleRate);
    const offlineSynth = new FeltPianoSynth(offlineCtx, offlineCtx.destination);

    this.director.ensureScheduledThrough(durationSec + 5);
    for (const round of this.director.rounds) {
      if (round.startSec > durationSec) break;
      for (const ev of round.audioEvents) {
        if (ev.time >= 0 && ev.time < durationSec - 0.05) {
          offlineSynth.scheduleEvent(ev, ev.time);
        }
      }
    }

    const rendered = await offlineCtx.startRendering();
    const numCh = rendered.numberOfChannels;
    const ch0 = rendered.getChannelData(0);
    const ch1 = numCh > 1 ? rendered.getChannelData(1) : ch0;

    // Gentle peak safety normalize to -1.5 dBFS (no boost clipping, warm acoustic headroom)
    let peak = 0;
    for (let i = 0; i < totalSamples; i++) {
      const a0 = Math.abs(ch0[i]);
      const a1 = Math.abs(ch1[i]);
      if (a0 > peak) peak = a0;
      if (a1 > peak) peak = a1;
    }
    const targetPeak = Math.pow(10, -1.5 / 20); // ~0.841
    const gain = peak > 0.05 ? Math.min(2.2, targetPeak / peak) : 1.0;

    // Encode standard 44-byte RIFF PCM 16-bit stereo WAV
    const dataBytes = totalSamples * 4;
    const buffer = new ArrayBuffer(44 + dataBytes);
    const view = new DataView(buffer);

    const writeStr = (offset, str) => {
      for (let i = 0; i < str.length; i++) {
        view.setUint8(offset + i, str.charCodeAt(i));
      }
    };
    writeStr(0, 'RIFF');
    view.setUint32(4, 36 + dataBytes, true);
    writeStr(8, 'WAVE');
    writeStr(12, 'fmt ');
    view.setUint32(16, 16, true);       // PCM subchunk size
    view.setUint16(20, 1, true);        // Linear PCM
    view.setUint16(22, 2, true);        // Stereo
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * 4, true);
    view.setUint16(32, 4, true);        // Block align
    view.setUint16(34, 16, true);       // Bits per sample
    writeStr(36, 'data');
    view.setUint32(40, dataBytes, true);

    let offset = 44;
    for (let i = 0; i < totalSamples; i++) {
      const sL = Math.max(-1, Math.min(1, ch0[i] * gain));
      const sR = Math.max(-1, Math.min(1, ch1[i] * gain));
      view.setInt16(offset, sL < 0 ? sL * 0x8000 : sL * 0x7fff, true);
      view.setInt16(offset + 2, sR < 0 ? sR * 0x8000 : sR * 0x7fff, true);
      offset += 4;
    }

    // Convert to Base64 in safe chunks
    const bytes = new Uint8Array(buffer);
    const chunkSize = 0x4000;
    let binary = '';
    for (let i = 0; i < bytes.length; i += chunkSize) {
      binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunkSize));
    }
    return btoa(binary);
  }
}

window.BLINK_ENGINE = new BlinkGameApp();
