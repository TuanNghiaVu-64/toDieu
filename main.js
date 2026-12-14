import { SpaceBackdrop } from './backdrop.js';

const spaceCanvas = document.getElementById('space-canvas');
const envelopeStage = document.getElementById('envelope-stage');
const envelopeCard = document.getElementById('envelope-card');
const envelopeFront = envelopeCard.querySelector('.envelope-front');
const envelopeBack = envelopeCard.querySelector('.envelope-back');
const envelopeBackCanvas = document.getElementById('envelope-back-canvas');
const waxOpenBtn = document.getElementById('wax-open-btn');

const cutsceneStage = document.getElementById('cutscene-stage');
const bloomVideo = document.getElementById('bloom-video');
const skipCutsceneBtn = document.getElementById('skip-cutscene-btn');

const messageStage = document.getElementById('message-stage');
const replayBtn = document.getElementById('replay-btn');
const backLetterBtn = document.getElementById('back-letter-btn');

const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
let reducedMotion = motionQuery.matches;

const backdrop = new SpaceBackdrop(spaceCanvas, { reducedMotion });

let isFlipped = false;
let stageState = 'envelope'; // 'envelope' | 'cutscene' | 'message'
let transitionTimer = 0;

/**
 * Draws crisp ASCII diagonal envelope flap seams on the back of the letter,
 * adapting to the exact card dimensions on both desktop and mobile.
 */
function renderEnvelopeBackAscii() {
  const w = Math.floor(envelopeCard.clientWidth);
  const h = Math.floor(envelopeCard.clientHeight);
  if (w < 40 || h < 40) return;

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  envelopeBackCanvas.width = Math.floor(w * dpr);
  envelopeBackCanvas.height = Math.floor(h * dpr);

  const ctx = envelopeBackCanvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);

  const fontSize = Math.max(10, Math.min(13, Math.round(w / 42)));
  const cellW = fontSize * 0.62;
  const cellH = fontSize * 1.22;
  const cols = Math.floor(w / cellW);
  const rows = Math.floor(h / cellH);

  ctx.font = `400 ${fontSize}px "JetBrains Mono", ui-monospace, monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const offsetX = (w - cols * cellW) * 0.5 + cellW * 0.5;
  const offsetY = (h - rows * cellH) * 0.5 + cellH * 0.5;

  const apexX = (cols - 1) * 0.5;
  const apexRow = Math.round(rows * 0.56);

  for (let r = 1; r <= apexRow; r++) {
    const t = (r - 1) / Math.max(1, apexRow - 1);
    const leftCol = Math.round(1 + t * (apexX - 1));
    const rightCol = Math.round(cols - 2 - t * (cols - 2 - apexX));

    ctx.fillStyle = t > 0.75 ? 'rgba(216, 150, 176, 0.52)' : 'rgba(255, 255, 255, 0.34)';
    if (leftCol < rightCol) {
      ctx.fillText('\\', offsetX + leftCol * cellW, offsetY + r * cellH);
      ctx.fillText('/', offsetX + rightCol * cellW, offsetY + r * cellH);
    } else if (leftCol === rightCol) {
      ctx.fillText('v', offsetX + leftCol * cellW, offsetY + r * cellH);
    }
  }

  const bottomStartRow = Math.round(rows * 0.62);
  const bottomEndRow = rows - 2;
  for (let r = bottomStartRow; r <= bottomEndRow; r++) {
    const t = (r - bottomStartRow) / Math.max(1, bottomEndRow - bottomStartRow);
    const leftCol = Math.round(apexX - 2 - t * (apexX - 3));
    const rightCol = Math.round(apexX + 2 + t * (cols - 3 - (apexX + 2)));

    ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
    if (leftCol >= 1) {
      ctx.fillText('/', offsetX + leftCol * cellW, offsetY + r * cellH);
    }
    if (rightCol <= cols - 2) {
      ctx.fillText('\\', offsetX + rightCol * cellW, offsetY + r * cellH);
    }
  }
}

// Pointer & touch tracking for gentle backdrop petal repulsion
function updateBackdropPointer(e) {
  if (e.touches && e.touches.length > 0) {
    backdrop.setPointer(e.touches[0].clientX, e.touches[0].clientY, true);
  } else if (typeof e.clientX === 'number') {
    backdrop.setPointer(e.clientX, e.clientY, true);
  }
}

window.addEventListener('pointermove', updateBackdropPointer, { passive: true });
window.addEventListener('pointerdown', updateBackdropPointer, { passive: true });
window.addEventListener('touchstart', updateBackdropPointer, { passive: true });
window.addEventListener('touchmove', updateBackdropPointer, { passive: true });
window.addEventListener('pointerleave', () => backdrop.clearPointer());
window.addEventListener('touchend', () => backdrop.clearPointer());

// Flip state helper
function setFlipped(nextFlipped) {
  isFlipped = nextFlipped;
  envelopeCard.style.transform = '';
  envelopeCard.classList.toggle('is-flipped', isFlipped);
  envelopeFront.setAttribute('aria-hidden', String(isFlipped));
  envelopeBack.setAttribute('aria-hidden', String(!isFlipped));
  waxOpenBtn.tabIndex = isFlipped ? 0 : -1;
}

setFlipped(false);

// Horizontal swipe / drag gesture on the ASCII letter to flip front <-> back
let dragStartX = 0;
let dragStartY = 0;
let isDragging = false;
let dragCommitted = false;

function onPointerDown(e) {
  if (stageState !== 'envelope') return;
  if (e.target.closest('button')) return;

  dragStartX = e.clientX;
  dragStartY = e.clientY;
  isDragging = true;
  dragCommitted = false;
  envelopeCard.setPointerCapture?.(e.pointerId);
}

function onPointerMove(e) {
  if (!isDragging || stageState !== 'envelope') return;

  const dx = e.clientX - dragStartX;
  const dy = e.clientY - dragStartY;

  if (!dragCommitted) {
    if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
    if (Math.abs(dy) > Math.abs(dx)) {
      isDragging = false;
      return;
    }
    dragCommitted = true;
    envelopeCard.classList.add('is-dragging');
  }

  const baseDeg = isFlipped ? 180 : 0;
  const deltaDeg = Math.max(-180, Math.min(180, dx * 0.52));
  envelopeCard.style.transform = `rotateY(${baseDeg + deltaDeg}deg)`;
}

function onPointerUp(e) {
  if (!isDragging) return;
  const dx = e.clientX - dragStartX;
  isDragging = false;
  envelopeCard.classList.remove('is-dragging');

  if (dragCommitted) {
    if (Math.abs(dx) >= 48) {
      setFlipped(!isFlipped);
    } else {
      envelopeCard.style.transform = '';
    }
  }
  dragCommitted = false;
}

envelopeCard.addEventListener('pointerdown', onPointerDown);
envelopeCard.addEventListener('pointermove', onPointerMove);
envelopeCard.addEventListener('pointerup', onPointerUp);
envelopeCard.addEventListener('pointercancel', onPointerUp);

// Keyboard fallback for flipping
envelopeCard.addEventListener('keydown', (e) => {
  if (e.target !== envelopeCard || stageState !== 'envelope') return;
  if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
    e.preventDefault();
    setFlipped(!isFlipped);
  }
});

// Stage 2 -> Stage 3 transitions: Full-screen cutscene once, then message page
function showMessagePage() {
  if (stageState === 'message') return;
  if (transitionTimer) {
    clearTimeout(transitionTimer);
    transitionTimer = 0;
  }

  bloomVideo.pause();
  cutsceneStage.classList.add('is-fading-out');

  const finalize = () => {
    stageState = 'message';
    cutsceneStage.hidden = true;
    cutsceneStage.classList.remove('is-fading-out');
    envelopeStage.hidden = true;
    messageStage.hidden = false;
    replayBtn.focus();
  };

  if (reducedMotion) {
    finalize();
  } else {
    transitionTimer = window.setTimeout(finalize, 360);
  }
}

function startCutscene() {
  if (stageState === 'cutscene') return;
  if (transitionTimer) {
    clearTimeout(transitionTimer);
    transitionTimer = 0;
  }

  stageState = 'cutscene';
  envelopeStage.hidden = true;
  messageStage.hidden = true;
  cutsceneStage.classList.remove('is-fading-out');
  cutsceneStage.hidden = false;

  bloomVideo.loop = false;
  bloomVideo.controls = false;
  bloomVideo.currentTime = 0;
  bloomVideo.muted = false;

  const playPromise = bloomVideo.play();
  if (playPromise && typeof playPromise.catch === 'function') {
    playPromise.catch(() => {
      bloomVideo.muted = true;
      bloomVideo.play().catch(() => {
        bloomVideo.controls = true;
      });
    });
  }

  skipCutsceneBtn.focus();
}

function backToLetter() {
  if (transitionTimer) {
    clearTimeout(transitionTimer);
    transitionTimer = 0;
  }

  bloomVideo.pause();
  stageState = 'envelope';
  cutsceneStage.hidden = true;
  cutsceneStage.classList.remove('is-fading-out');
  messageStage.hidden = true;
  envelopeStage.hidden = false;
  renderEnvelopeBackAscii();

  if (isFlipped) {
    waxOpenBtn.focus();
  } else {
    envelopeCard.focus();
  }
}

waxOpenBtn.addEventListener('click', startCutscene);
skipCutsceneBtn.addEventListener('click', showMessagePage);
bloomVideo.addEventListener('ended', showMessagePage);
bloomVideo.addEventListener('error', showMessagePage);
replayBtn.addEventListener('click', startCutscene);
backLetterBtn.addEventListener('click', backToLetter);

window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (stageState === 'cutscene') {
      showMessagePage();
    } else if (stageState === 'message') {
      backToLetter();
    }
  }
});

// Resize & reduced-motion handling
let resizeRaf = 0;
window.addEventListener('resize', () => {
  if (resizeRaf) cancelAnimationFrame(resizeRaf);
  resizeRaf = requestAnimationFrame(() => {
    backdrop.resize();
    renderEnvelopeBackAscii();
    if (reducedMotion) backdrop.render(0);
  });
});

motionQuery.addEventListener('change', (e) => {
  reducedMotion = e.matches;
  backdrop.setReducedMotion(reducedMotion);
  if (reducedMotion) backdrop.render(0);
});

// Initial render
backdrop.render(0);
renderEnvelopeBackAscii();

let lastTime = performance.now();
let elapsed = 0;
let rafId = 0;

function tick(now) {
  const dt = Math.min((now - lastTime) / 1000, 0.05);
  lastTime = now;

  if (!document.hidden && !reducedMotion) {
    elapsed += dt;
    backdrop.update(dt, elapsed);
    backdrop.render(elapsed);
  }

  if (!reducedMotion) {
    rafId = requestAnimationFrame(tick);
  }
}

if (!reducedMotion) {
  rafId = requestAnimationFrame(tick);
}

document.addEventListener('visibilitychange', () => {
  if (!document.hidden) {
    lastTime = performance.now();
    if (reducedMotion) {
      backdrop.render(0);
    } else if (!rafId) {
      rafId = requestAnimationFrame(tick);
    }
  }
});
