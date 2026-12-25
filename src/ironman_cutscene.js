/* =========================================================
   IRON MAN CUTSCENE 1 HOST
   The supplied HD cutscene runs in the game modal. This host
   keeps the game flow and keyboard controls connected to it.
   ========================================================= */
window.PIXEL_IRONMAN_CUTSCENE = (function () {
  const modal = document.getElementById('modal-ironman-cutscene');
  const frame = document.getElementById('ironman-cutscene-frame');
  const nextButton = document.getElementById('btn-ironman-next');
  let active = false;
  let ended = false;
  let scene = 1;
  let callback = null;
  let heroKey = 'ironman';
  const heroNames = {
    ironman: 'IRON MAN',
    thor: 'THOR',
    cap: 'CAPTAIN AMERICA',
    widow: 'BLACK WIDOW',
    hawkeye: 'HAWKEYE',
    hulk: 'HULK',
  };

  function setSceneFrame(sceneNumber) {
    scene = sceneNumber;
    frame.src = `cutscene${sceneNumber}_${heroKey}.html`;
    modal.querySelector('.pixel-badge').textContent = `CUTSCENE ${sceneNumber} · ${heroNames[heroKey] || heroNames.ironman}`;
    frame.title = `Cutscene ${sceneNumber} · ${heroNames[heroKey] || heroNames.ironman}`;
  }

  frame.addEventListener('load', () => {
    if (active) {
      ended = false;
      nextButton.textContent = (scene === 2 || scene === 4 || scene === 6 || scene === 8) ? 'NEXT LINE' : 'NEXT BEAT';
      frame.contentWindow?.postMessage({ type: 'ironman-replay' }, '*');
    }
  });

  window.addEventListener('message', (event) => {
    if (event.source !== frame.contentWindow || !event.data) return;
    if (event.data.type === 'ironman-cutscene-ended') {
      ended = true;
      nextButton.textContent = scene === 1
        ? 'CONTINUE TO LOKI'
        : scene === 2 ? 'ENTER ACT 1 · LOKI'
          : scene === 3 ? 'CONTINUE TO ACT 2'
            : scene === 4 ? 'ENTER ACT 2 · ULTRON'
                : scene === 5 ? 'CONTINUE TO ACT 3'
                : scene === 6 ? 'ENTER ACT 3 · THANOS'
                  : scene === 7 ? 'CONTINUE TO DOOM'
                    : scene === 8 ? 'ENTER ACT 4 · DOOM'
                      : 'VIEW RESULTS';
    }
    if (event.data.type === 'ironman-cutscene-complete') {
      if (scene === 1) startLokiConversation();
      else finish();
    }
  });

  function start(onComplete, heroId = 'ironman') {
    active = true;
    ended = false;
    scene = 1;
    heroKey = heroNames[heroId] ? heroId : 'ironman';
    callback = onComplete;
    nextButton.textContent = 'NEXT BEAT';
    modal.classList.remove('hidden');
    setSceneFrame(1);
    frame.contentWindow?.postMessage({ type: 'ironman-replay' }, '*');
  }

  function update() {
    // The supplied cutscene owns its HD animation loop.
  }

  function advance() {
    if (!active) return;
    if (ended && scene === 1) startLokiConversation();
    else if (ended) finish();
    else frame.contentWindow?.postMessage({ type: 'ironman-next-beat' }, '*');
  }

  function startLokiConversation() {
    ended = false;
    nextButton.textContent = 'NEXT LINE';
    setSceneFrame(2);
  }

  function startAct2Transition(onComplete) {
    active = true;
    ended = false;
    callback = onComplete;
    nextButton.textContent = 'NEXT BEAT';
    modal.classList.remove('hidden');
    setSceneFrame(3);
  }

  function startUltronConversation(onComplete) {
    active = true;
    ended = false;
    callback = onComplete;
    nextButton.textContent = 'NEXT LINE';
    modal.classList.remove('hidden');
    setSceneFrame(4);
  }

  function startAct3Transition(onComplete) {
    active = true;
    ended = false;
    callback = onComplete;
    nextButton.textContent = 'NEXT BEAT';
    modal.classList.remove('hidden');
    setSceneFrame(5);
  }

  function startThanosConversation(onComplete) {
    active = true;
    ended = false;
    callback = onComplete;
    nextButton.textContent = 'NEXT LINE';
    modal.classList.remove('hidden');
    setSceneFrame(6);
  }

  function startAct4Transition(onComplete) {
    active = true;
    ended = false;
    callback = onComplete;
    nextButton.textContent = 'NEXT BEAT';
    modal.classList.remove('hidden');
    setSceneFrame(7);
  }

  function startDoomConversation(onComplete) {
    active = true;
    ended = false;
    callback = onComplete;
    nextButton.textContent = 'NEXT LINE';
    modal.classList.remove('hidden');
    setSceneFrame(8);
  }

  function startVictoryFinale(onComplete) {
    active = true;
    ended = false;
    callback = onComplete;
    nextButton.textContent = 'NEXT BEAT';
    modal.classList.remove('hidden');
    setSceneFrame(9);
  }

  function finish() {
    if (!active) return;
    active = false;
    frame.contentWindow?.postMessage({ type: 'ironman-stop' }, '*');
    modal.classList.add('hidden');
    const done = callback;
    callback = null;
    if (done) done();
  }

  return {
    start,
    update,
    advance,
    startAct2Transition,
    startUltronConversation,
    startAct3Transition,
    startThanosConversation,
    startAct4Transition,
    startDoomConversation,
    startVictoryFinale,
    skip: finish,
    isActive: () => active,
  };
})();
