// Page-side interface of Arcade Shooter: fitting the playfield to the window,
// the HUD, the title and end screens, and the touch controls.
// It knows nothing about game rules; the game modules tell it what to show.

const MAX_RESOLUTION = 3;
const MAX_BACKING_WIDTH = 2880;

function formatClock(seconds) {
  const total = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

function detectTouch() {
  const query = new URLSearchParams(window.location.search);
  if (query.has('touch')) {
    return query.get('touch') !== '0';
  }
  const coarse = window.matchMedia('(pointer: coarse)').matches;
  const smallTouchScreen = navigator.maxTouchPoints > 0 && Math.min(window.innerWidth, window.innerHeight) < 600;
  return coarse || smallTouchScreen;
}

export function createUi({ landscape, portrait, rules }) {
  const game = document.getElementById('game');
  const stage = document.getElementById('stage');
  const hud = document.getElementById('hud');
  const hudLevel = document.getElementById('hudLevel');
  const hudCaption = document.getElementById('hudCaption');
  const hudTime = document.getElementById('hudTime');
  const hudPips = document.getElementById('hudPips');
  const hudShots = document.getElementById('hudShots');
  const announceEl = document.getElementById('announce');
  const screenTitle = document.getElementById('screenTitle');
  const screenEnd = document.getElementById('screenEnd');
  const btnStart = document.getElementById('btnStart');
  const btnAgain = document.getElementById('btnAgain');
  const screenPause = document.getElementById('screenPause');
  const btnResume = document.getElementById('btnResume');
  const btnPause = document.getElementById('btnPause');
  const btnSound = document.getElementById('btnSound');
  const xrayPanel = document.getElementById('xray');
  const corner = document.getElementById('corner');
  const hudShotsCell = document.querySelector('.hud__shots');
  const pad = document.getElementById('pad');
  const padFire = document.getElementById('padFire');
  const query = new URLSearchParams(window.location.search);
  const embedded = query.has('embed');

  if (embedded) {
    game.dataset.embed = 'true';
    document.documentElement.classList.add('is-embed');
  }

  let touch = detectTouch();
  const field = { width: landscape.width, height: landscape.height, scale: 1, resolution: 1, portrait: false };
  const fieldListeners = [];

  // ----- rules shown on the title screen come from the game's constants -----
  document.getElementById('hudLevelCount').textContent = `/${rules.levels}`;
  document.getElementById('factAsteroids').textContent = rules.asteroids;
  document.getElementById('factBossHp').textContent = rules.bossHp;
  document.getElementById('factTime').textContent = rules.timeSec;
  document.getElementById('factShots').textContent = rules.shots;

  const pips = [];
  for (let i = 0; i < rules.shots; i += 1) {
    const pip = document.createElement('i');
    hudPips.appendChild(pip);
    pips.push(pip);
  }

  // ----- fitting the field to the window -----
  function fit() {
    const viewWidth = window.innerWidth;
    const viewHeight = window.innerHeight;
    const isPortrait = viewWidth / viewHeight < 0.8;
    const size = isPortrait ? portrait : landscape;

    // On a portrait phone the controls get their own bar under the field;
    // in landscape they float over its lower corners.
    let padMode = 'none';
    let padHeight = 0;
    if (touch) {
      padMode = isPortrait ? 'bar' : 'overlay';
      if (isPortrait) {
        padHeight = Math.round(Math.min(170, Math.max(112, viewHeight * 0.19)));
      }
    }

    const scale = Math.min(viewWidth / size.width, (viewHeight - padHeight) / size.height);
    const dpr = window.devicePixelRatio || 1;
    let resolution = Math.min(MAX_RESOLUTION, Math.max(1, dpr * scale));
    resolution = Math.min(resolution, MAX_BACKING_WIDTH / size.width);
    resolution = Math.round(resolution * 100) / 100;

    if (padMode === 'bar') {
      if (corner.parentElement !== pad) {
        pad.insertBefore(corner, padFire);
      }
    } else if (corner.parentElement !== hudShotsCell) {
      hudShotsCell.appendChild(corner);
    }

    game.dataset.orient = isPortrait ? 'portrait' : 'landscape';
    game.dataset.pad = padMode;
    game.dataset.touch = String(touch);
    game.style.setProperty('--pad-h', `${padHeight}px`);
    stage.style.width = `${Math.floor(size.width * scale)}px`;
    stage.style.height = `${Math.floor(size.height * scale)}px`;
    stage.style.setProperty('--u', `${scale}px`);

    const changed = size.width !== field.width || size.height !== field.height || resolution !== field.resolution;
    field.width = size.width;
    field.height = size.height;
    field.scale = scale;
    field.resolution = resolution;
    field.portrait = isPortrait;
    if (changed) {
      fieldListeners.forEach((listener) => listener(field));
    }
  }

  window.addEventListener('resize', fit);
  window.addEventListener('orientationchange', fit);
  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', fit);
  }
  // A mouse-first device that turns out to have a touch screen: show the pad on first touch.
  window.addEventListener('touchstart', () => {
    if (!touch) {
      touch = true;
      fit();
    }
  }, { passive: true });
  fit();

  // ----- HUD -----
  let lastClock = '';
  let lowTime = false;

  function setLevel(level, caption) {
    hudLevel.textContent = level;
    hudCaption.textContent = caption;
  }

  function setTime(seconds) {
    const text = formatClock(seconds);
    if (text !== lastClock) {
      lastClock = text;
      hudTime.textContent = text;
    }
    const low = seconds <= 10;
    if (low !== lowTime) {
      lowTime = low;
      hud.classList.toggle('is-low-time', low);
    }
  }

  function setShots(count) {
    hudShots.textContent = String(count).padStart(2, '0');
    pips.forEach((pip, index) => pip.classList.toggle('is-spent', index >= count));
    hud.classList.toggle('is-empty', count === 0);
  }

  function denyShot() {
    hud.classList.remove('is-denied');
    void hud.offsetWidth;
    hud.classList.add('is-denied');
  }

  function announce(kicker, line) {
    announceEl.querySelector('small').textContent = kicker;
    announceEl.querySelector('span').textContent = line;
    announceEl.classList.remove('is-on');
    void announceEl.offsetWidth;
    announceEl.classList.add('is-on');
  }

  // ----- screens -----
  const END_COPY = {
    win: { kicker: 'Mission complete', title: 'You win', line: 'The gunship is down.' },
    time: { kicker: 'Mission failed', title: 'You lose', line: 'Out of time.' },
    shots: { kicker: 'Mission failed', title: 'You lose', line: 'Out of shots.' },
    hit: { kicker: 'Mission failed', title: 'You lose', line: 'Your ship was destroyed.' },
  };

  let endShownAt = 0;

  function setState(state) {
    game.dataset.state = state;
    notifyParent(state);
  }

  function showTitle() {
    setState('title');
    screenEnd.classList.remove('is-on');
    screenTitle.classList.add('is-on');
    if (!touch) {
      btnStart.focus({ preventScroll: true });
    }
  }

  function showPlaying() {
    setState('playing');
    screenTitle.classList.remove('is-on');
    screenEnd.classList.remove('is-on');
    screenPause.classList.remove('is-on');
    if (document.activeElement && document.activeElement !== document.body) {
      document.activeElement.blur();
    }
  }

  function showEnd({ reason, level, timeLeft, shotsLeft }) {
    const copy = END_COPY[reason];
    setState('ended');
    screenEnd.dataset.result = reason === 'win' ? 'win' : 'lose';
    document.getElementById('endKicker').textContent = copy.kicker;
    document.getElementById('endTitle').textContent = copy.title;
    document.getElementById('endLine').textContent = copy.line;

    const facts = document.getElementById('endFacts');
    facts.textContent = '';
    // the level reads "Level 2/2": its label comes first
    const rows = [
      [`${level}/${rules.levels}`, 'Level', true],
      [formatClock(timeLeft), 'left on the clock'],
      [String(shotsLeft), shotsLeft === 1 ? 'shot left' : 'shots left'],
    ];
    rows.forEach(([value, label, labelFirst]) => {
      const item = document.createElement('li');
      const number = document.createElement('b');
      number.textContent = value;
      if (labelFirst) {
        item.classList.add('facts__label-first');
        item.append(`${label} `, number);
      } else {
        item.append(number, ` ${label}`);
      }
      facts.appendChild(item);
    });

    screenEnd.classList.add('is-on');
    endShownAt = performance.now();
    if (!touch) {
      btnAgain.focus({ preventScroll: true });
    }
  }

  function showPause() {
    setState('paused');
    screenPause.classList.add('is-on');
    if (!touch) {
      btnResume.focus({ preventScroll: true });
    }
  }

  // ----- sound button, x-ray panel, vibration -----
  function setSound(on) {
    btnSound.setAttribute('aria-pressed', String(on));
    btnSound.setAttribute('aria-label', on ? 'Sound on' : 'Sound off');
  }

  function setXray(on) {
    game.dataset.xray = String(on);
  }

  function setXrayText(text) {
    xrayPanel.textContent = text;
  }

  function vibrate(pattern) {
    if (touch && navigator.vibrate) {
      navigator.vibrate(pattern);
    }
  }

  // tell the page around an embedded game what is going on
  function notifyParent(state) {
    if (embedded && window.parent !== window) {
      window.parent.postMessage({ source: 'arcade-shooter', state }, '*');
    }
  }

  // A fresh end screen ignores input for a moment, so a shot fired a split second
  // too late does not skip it.
  function endScreenReady() {
    return screenEnd.classList.contains('is-on') && performance.now() - endShownAt > 450;
  }

  // ----- touch controls -----
  function bindHold(button, onChange) {
    const release = (event) => {
      if (button.classList.contains('is-down')) {
        button.classList.remove('is-down');
        onChange(false);
      }
      if (event && button.hasPointerCapture && button.hasPointerCapture(event.pointerId)) {
        button.releasePointerCapture(event.pointerId);
      }
    };
    button.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      try {
        // keeps the button held while the finger slides off it
        button.setPointerCapture(event.pointerId);
      } catch (error) {
        // no capture for this pointer: the button still works, it just releases on leaving
      }
      button.classList.add('is-down');
      onChange(true);
    });
    button.addEventListener('pointerup', release);
    button.addEventListener('pointercancel', release);
    button.addEventListener('lostpointercapture', release);
    button.addEventListener('contextmenu', (event) => event.preventDefault());
  }

  function bindPad({ onLeft, onRight, onFire }) {
    bindHold(document.getElementById('padLeft'), onLeft);
    bindHold(document.getElementById('padRight'), onRight);
    bindHold(document.getElementById('padFire'), (down) => {
      if (down) {
        onFire();
      }
    });
  }

  return {
    field,
    onFieldChange: (listener) => fieldListeners.push(listener),
    setLevel,
    setTime,
    setShots,
    denyShot,
    announce,
    showTitle,
    showPlaying,
    showEnd,
    endScreenReady,
    onStart: (handler) => btnStart.addEventListener('click', handler),
    onRestart: (handler) => btnAgain.addEventListener('click', handler),
    bindPad,
    showPause,
    setSound,
    setXray,
    setXrayText,
    vibrate,
    notifyParent,
    embedded,
    xrayFromUrl: query.has('xray'),
    onResume: (handler) => btnResume.addEventListener('click', handler),
    onPauseButton: (handler) => btnPause.addEventListener('click', handler),
    onSoundButton: (handler) => btnSound.addEventListener('click', handler),
  };
}
