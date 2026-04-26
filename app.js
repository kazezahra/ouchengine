// OUCH ENGINE - HOST APP LOGIC

// --- Game State ---
const state = {
  players: [], // { id, name, avatar, score, rank, lastGuess }
  roundActive: false,
  timer: 0,
  interval: null,
  lastTriggerTime: 0,
  chaosLevel: 0,
  isBonusRound: false,
  roundMultiplier: 1,
  currentRoundGuessedCorrectly: 0,
  anyoneGuessedCorrectly: false,
  currentTriggerWord: '',
  speechRecognitionInstance: null,
  triggerCountSinceRound: 0,
  micTestPassed: false
};

const MAX_PLAYERS = 4;

const SABOTEUR_MISSIONS = [
  { word: 'hackathon', text: "Man, I haven't slept at all because of this hackathon." },
  { word: 'project', text: "My final year project is driving me absolutely crazy right now." },
  { word: 'and', text: "I went to the store and bought some milk for breakfast." },
  { word: 'systumm', text: "Bro, what is this systumm you keep talking about all the time?" },
  { word: 'bug', text: "There is a massive bug in my code that I cannot fix." },
  { word: 'pizza', text: "We should definitely order some pizza after this judging round." },
  { word: 'lahore', text: "The weather in Lahore is getting surprisingly hot today." }
];

const TRIGGER_ALIASES = {
  'hackathon': ['hackathon', 'hackathons', 'hack a ton', 'hacker ton', 'hecaton', 'heckathon', 'packet on', 'ekat on', 'pack a ton', 'takat on', 'pakistan'],
  'project': ['project', 'projects', 'reject', 'protect', 'logic', 'magic', 'tragic'],
  'and': ['and', 'an', 'end', 'ant', 'aunt', 'hand'],
  'systumm': ['systumm', 'system', 'sistem', 'sustain', 'custom', 'systems'],
  'bug': ['bug', 'bag', 'pug', 'hug', 'mug', 'buck'],
  'pizza': ['pizza', 'piza', 'piece', 'visa', 'pisa'],
  'lahore': ['lahore', 'la whore', 'la hor', 'lahor']
};
const TRIGGER_WORDS = Object.keys(TRIGGER_ALIASES);

const RANKS = [
  { name: 'CS 🖥️', min: 1000 },
  { name: 'AI 🤖', min: 800 },
  { name: 'DS 📊', min: 600 },
  { name: 'CYS 🔒', min: 400 },
  { name: 'CE ⚙️', min: 200 },
  { name: 'SE 💾', min: 100 },
  { name: 'ME 🔧', min: 0 },
  { name: 'EE ⚡', min: -199 },
  { name: 'MGS 📈', min: -Infinity }
];

const MEMES = [
  "LEVEL HAI BHAI KA 🔥",
  "YEH TO HOGA 😭",
  "BHAI KYA KAR RAHA HAI TU? 🐍",
  "SYSTEM PHAAR DENGE 💯",
  "LAHORI VIBES 🍗",
  "GPA MOYE MOYE 💀",
  "ALOO DE PARATHAY 🥔",
  "LAHORE DA PAWA, AKHTAR LAWA 🦁",
  "SYSTUMMMMM 💥"
];

// --- WebSockets ---
const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
const ws = new WebSocket(protocol + '//' + window.location.host + '/ws');

ws.onopen = () => {
  console.log("Host connected to WebSocket");
};

ws.onmessage = (event) => {
  const data = JSON.parse(event.data);

  if (data.type === 'join') {
    if (state.players.length < MAX_PLAYERS) {
      addPlayer(data.id, data.name, data.avatar);
    } else {
      // Could send rejection, but keep it simple
    }
  } else if (data.type === 'guess') {
    if (state.roundActive) {
      handleGuess(data.playerId, data.guess);
    }
  }
};

// --- DOM Elements ---
const lobbyOverlay = document.getElementById('lobby-overlay');
const step1 = document.getElementById('step-1');
const step2 = document.getElementById('step-2');
const step3 = document.getElementById('step-3');
const testMicBtn = document.getElementById('test-mic-btn');
const testMicStatus = document.getElementById('test-mic-status');
const testMicTranscript = document.getElementById('test-mic-transcript');
const startBtn = document.getElementById('start-btn');
const audioUpload = document.getElementById('audio-upload');
const uploadStatus = document.getElementById('upload-status');
const appContainer = document.getElementById('app-container');
const howToPlay = document.getElementById('how-to-play');
const ouchFlash = document.getElementById('ouch-flash');
const bonusFlash = document.getElementById('bonus-flash');
const chaosMeter = document.getElementById('chaos-meter');
const playersList = document.getElementById('players-list');
const lobbyPlayersList = document.getElementById('lobby-players-list');
const guessingOverlay = document.getElementById('guessing-overlay');
const guessingContentBox = document.getElementById('guessing-content-box');
const statusText = document.getElementById('status-text');
const timerDisplay = document.getElementById('timer-display');
const liveTranscript = document.getElementById('live-transcript');
const memeText = document.getElementById('meme-text');
const debugMicInput = document.getElementById('debug-mic-input');
const debugMicBtn = document.getElementById('debug-mic-btn');
const dynamicPlayerLink = document.getElementById('dynamic-player-link');

if (dynamicPlayerLink) {
  let base = window.location.href.split('?')[0].replace(/\/$/, '');
  if (base.endsWith('index.html')) base = base.replace('/index.html', '');
  dynamicPlayerLink.innerText = base + '/player.html';
}

// --- Audio ---
let audioCtx;
let ouchBuffer = null;

audioUpload.addEventListener('change', async function (e) {
  const file = e.target.files[0];
  if (file) {
    uploadStatus.innerText = `File Selected: ${file.name} ✅`;
    uploadStatus.style.color = '#00ff00';
    try {
      await initAudio();
      step2.classList.remove('disabled-step');
      testMicBtn.disabled = false;
    } catch (err) {
      alert("Audio error!");
    }
  }
});

async function initAudio() {
  audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  const file = audioUpload.files[0];
  if (!file) return;
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = function (e) {
      audioCtx.decodeAudioData(e.target.result, buffer => { ouchBuffer = buffer; resolve(); }, reject);
    };
    reader.readAsArrayBuffer(file);
  });
}

function playOuchSound(times = 1) {
  if (!audioCtx || !ouchBuffer) return;
  if (audioCtx.state === 'suspended') audioCtx.resume();
  let delay = 0;
  for (let i = 0; i < times; i++) {
    setTimeout(() => {
      const source = audioCtx.createBufferSource();
      source.buffer = ouchBuffer;
      source.connect(audioCtx.destination);
      source.start();
    }, delay);
    delay += 250;
  }
}

// --- Mic Test ---
testMicBtn.addEventListener('click', () => {
  if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume();
  testMicBtn.disabled = true;
  testMicStatus.innerText = 'Listening for "TEST"... 🎤';
  testMicStatus.style.color = '#fff';
  startSpeechRecognition(true);
});

// --- Start Game ---
function startNewMission() {
  const mission = SABOTEUR_MISSIONS[Math.floor(Math.random() * SABOTEUR_MISSIONS.length)];
  state.currentMission = mission;
  
  const saboteur = state.players.find(p => p.role === 'saboteur');
  if (saboteur) {
    ws.send(JSON.stringify({
      type: 'new_mission',
      playerId: saboteur.id,
      mission: mission.text,
      targetWord: mission.word
    }));
  }
}

startBtn.addEventListener('click', () => {
  if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume();
  lobbyOverlay.classList.add('hidden');
  appContainer.classList.remove('hidden');

  ws.send(JSON.stringify({ type: 'game_started' })); // optional
  startNewMission();

  if (state.speechRecognitionInstance) {
    try { state.speechRecognitionInstance.stop(); } catch (e) { }
    setTimeout(() => { try { state.speechRecognitionInstance.start(); } catch (e) { } }, 500);
  } else {
    startSpeechRecognition(false);
  }
});

// --- Player Management ---
function getRankForScore(score) {
  for (let r of RANKS) { if (score >= r.min) return r.name; }
  return RANKS[RANKS.length - 1].name;
}

function addPlayer(id, name, avatar) {
  const isFirstPlayer = state.players.length === 0;
  const role = isFirstPlayer ? 'saboteur' : 'hunter';

  const newPlayer = { id, name, avatar, score: 0, rank: getRankForScore(0), lastGuess: null, role: role };
  state.players.push(newPlayer);
  renderPlayers();
  renderLobbyPlayers();
  if (state.players.length > 0) startBtn.disabled = false;

  ws.send(JSON.stringify({
    type: 'roles_assigned',
    playerId: id,
    role: role,
    triggers: TRIGGER_WORDS
  }));
}

function renderLobbyPlayers() {
  lobbyPlayersList.innerHTML = '';
  state.players.forEach(p => {
    const li = document.createElement('li');
    li.innerHTML = `<img src="${p.avatar}" width="30" height="30" style="vertical-align:middle; border-radius:50%; margin-right:10px; background:white;"> ${p.name}`;
    lobbyPlayersList.appendChild(li);
  });
}

// Persistent Wall
let allTimeHigh = JSON.parse(localStorage.getItem('allTimeHigh')) || { name: 'Nobody', score: -9999, avatar: '' };
let allTimeLow = JSON.parse(localStorage.getItem('allTimeLow')) || { name: 'Nobody', score: 9999, avatar: '' };

function updateWallOfShame() {
  let updated = false;
  state.players.forEach(p => {
    if (p.score > allTimeHigh.score) {
      allTimeHigh = { name: p.name, score: p.score, avatar: p.avatar };
      localStorage.setItem('allTimeHigh', JSON.stringify(allTimeHigh));
      updated = true;
    }
    if (p.score < allTimeLow.score && p.score !== 0) {
      allTimeLow = { name: p.name, score: p.score, avatar: p.avatar };
      localStorage.setItem('allTimeLow', JSON.stringify(allTimeLow));
      updated = true;
    }
  });

  const fameEl = document.getElementById('fame-player');
  const shameEl = document.getElementById('shame-player');
  if (fameEl && allTimeHigh.avatar) {
    fameEl.innerHTML = `<img src="${allTimeHigh.avatar}" width="50" style="background:white; border-radius:50%; border:2px solid yellow;"><br><span style="color:white; font-size:1.2rem;">${allTimeHigh.name} (${allTimeHigh.score})</span>`;
  }
  if (shameEl && allTimeLow.avatar) {
    shameEl.innerHTML = `<img src="${allTimeLow.avatar}" width="50" style="background:white; border-radius:50%; border:2px solid red;"><br><span style="color:white; font-size:1.2rem;">${allTimeLow.name} (${allTimeLow.score})</span>`;
  }
}

function updateScore(playerId, delta, reason) {
  const player = state.players.find(p => p.id === playerId);
  if (!player) return;
  player.score += delta;
  player.rank = getRankForScore(player.score);
  renderPlayers();

  // WS feedback to phone
  ws.send(JSON.stringify({ type: 'feedback', playerId, delta, reason }));

  const pCard = document.getElementById(`card-${playerId}`);
  if (pCard) {
    const floating = document.createElement('div');
    floating.className = `floating-score ${delta > 0 ? 'score-positive' : 'score-negative'}`;
    let reasonText = delta > 0 ? '💸' : '🤦';
    if (reason === 'same-wrong') reasonText = 'BAAZ AAJA 🐍';
    else if (reason === 'correct') reasonText = 'CHEETA ✅';

    floating.innerText = delta > 0 ? `+${delta} ${reasonText}` : `${delta} ${reasonText}`;
    floating.style.left = `${pCard.getBoundingClientRect().right - 50}px`;
    floating.style.top = `${pCard.getBoundingClientRect().top}px`;
    document.body.appendChild(floating);
    setTimeout(() => floating.remove(), 1500);

    if (delta > 0) {
      pCard.style.animation = 'flash-green 0.5s';
      setTimeout(() => pCard.style.animation = '', 500);
    } else {
      pCard.style.animation = 'flash-red 0.5s';
      setTimeout(() => pCard.style.animation = '', 500);
    }
  }
}

function renderPlayers() {
  const sorted = [...state.players].sort((a, b) => b.score - a.score);
  playersList.innerHTML = '';
  sorted.forEach(p => {
    const li = document.createElement('li');
    li.className = 'player-card';
    li.id = `card-${p.id}`;
    li.innerHTML = `
      <div class="player-header"><img src="${p.avatar}" width="40" height="40" style="border-radius:50%; margin-right:10px; background:white;"><h3>${p.name}</h3></div>
      <div class="player-score">${p.score}</div>
      <div class="player-rank">${p.rank}</div>
      ${p.lastGuess ? `<div style="color:white;font-size:0.8rem;text-align:center;">Last Guess: ${p.lastGuess}</div>` : ''}
    `;
    playersList.appendChild(li);
  });
  updateWallOfShame();
}

// --- Speech Recognition ---
function startSpeechRecognition(isTestMode = false) {
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognition) return;
  if (!state.speechRecognitionInstance) state.speechRecognitionInstance = new SpeechRecognition();
  const recognition = state.speechRecognitionInstance;
  recognition.continuous = true;
  recognition.interimResults = true;
  recognition.lang = 'en-US';
  let lastSpeechTime = Date.now();

  recognition.onresult = (event) => {
    lastSpeechTime = Date.now();
    let interimTranscript = '';
    let finalTranscript = '';
    for (let i = event.resultIndex; i < event.results.length; ++i) {
      if (event.results[i].isFinal) finalTranscript += event.results[i][0].transcript;
      else interimTranscript += event.results[i][0].transcript;
    }
    let displayHtml = interimTranscript || finalTranscript;

    if (isTestMode && !state.micTestPassed) {
      testMicTranscript.innerText = displayHtml;
      const text = displayHtml.toLowerCase().replace(/[.,/#!$%^&*;:{}=\-_`~() ]/g, "");
      if (text.includes("test")) {
        state.micTestPassed = true;
        testMicStatus.innerText = 'Mic Working ✅ "TEST" DETECTED!';
        testMicStatus.style.color = '#00ff00';
        testMicTranscript.innerText = '[CENSORED 🤬]';
        playOuchSound(1);
        step3.classList.remove('disabled-step');
        try { recognition.stop(); } catch (e) { }
      }
      return;
    }

    if (!state.roundActive && state.micTestPassed && lobbyOverlay.classList.contains('hidden')) {
      checkForTriggers(displayHtml);
      let strippedText = displayHtml.toLowerCase();
      for (let baseWord of TRIGGER_WORDS) {
        TRIGGER_ALIASES[baseWord].forEach(alias => {
          const regex = new RegExp(alias, 'gi');
          displayHtml = displayHtml.replace(regex, `<span class="trigger-word">[CENSORED 🤬]</span>`);
        });
      }
      liveTranscript.innerHTML = displayHtml;
    }
  };

  recognition.onerror = (e) => {
    if (isTestMode && !state.micTestPassed) {
      testMicStatus.innerText = 'Error: ' + e.error; testMicStatus.style.color = 'red';
      testMicBtn.disabled = false; testMicBtn.innerText = 'RETRY MIC 🎤';
    }
  };

  recognition.onend = () => {
    if (state.micTestPassed && lobbyOverlay.classList.contains('hidden') && !state.roundActive) {
      try { recognition.start(); } catch (e) { }
    }
  };

  try { recognition.start(); } catch (e) { }

  setInterval(() => {
    if (state.micTestPassed && lobbyOverlay.classList.contains('hidden')) {
      if (Date.now() - lastSpeechTime > 15000 && !state.roundActive) {
        try { recognition.stop(); } catch (e) { }
        lastSpeechTime = Date.now();
      }
    }
  }, 5000);
}

let recentlyTriggered = {};
function simulateSpeech(text) {
  if (!text) return;
  if (!state.micTestPassed && !lobbyOverlay.classList.contains('hidden')) {
    testMicTranscript.innerText = text;
    if (text.toLowerCase().includes("test")) {
      state.micTestPassed = true;
      testMicStatus.innerText = 'Mic Working ✅ "TEST" DETECTED!';
      testMicStatus.style.color = '#00ff00';
      testMicTranscript.innerText = '[CENSORED 🤬]';
      playOuchSound(1);
      step3.classList.remove('disabled-step');
      if (state.speechRecognitionInstance) { try { state.speechRecognitionInstance.stop(); } catch (e) { } }
    }
  } else if (!state.roundActive && lobbyOverlay.classList.contains('hidden')) {
    checkForTriggers(text);
    liveTranscript.innerHTML = `<strong>(Debug Override):</strong> ${text}`;
  }
}

debugMicBtn.addEventListener('click', () => { simulateSpeech(debugMicInput.value); debugMicInput.value = ''; });
debugMicInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') { simulateSpeech(debugMicInput.value); debugMicInput.value = ''; } });

function checkForTriggers(transcript) {
  if (state.roundActive || !state.currentMission) return;
  const text = transcript.toLowerCase().replace(/[.,/#!$%^&*;:{}=\-_`~() ]/g, "");
  
  const baseWord = state.currentMission.word;
  let triggered = false;
  for (let alias of TRIGGER_ALIASES[baseWord]) {
    if (text.includes(alias.replace(/ /g, ""))) { triggered = true; break; }
  }
  
  if (triggered) {
    if (recentlyTriggered[baseWord] && (Date.now() - recentlyTriggered[baseWord] < 2000)) return;
    recentlyTriggered[baseWord] = Date.now();
    handleTrigger(baseWord);
  }
}

function handleTrigger(word) {
  const now = Date.now();
  increaseChaos();
  triggerScreenEffects();
  showRandomMeme();
  playOuchSound(1);
  state.triggerCountSinceRound++;

  state.triggerCountSinceRound = 0;
  state.currentTriggerWord = word;
  state.roundMultiplier = (word === 'and') ? 2 : 1;
  state.isBonusRound = (now - state.lastTriggerTime < 5000);
  if (state.isBonusRound) {
    bonusFlash.classList.remove('flash-anim');
    void bonusFlash.offsetWidth;
    bonusFlash.classList.add('flash-anim');
  }
  if (state.speechRecognitionInstance) { try { state.speechRecognitionInstance.stop(); } catch (e) { } }
  setTimeout(startRound, 1500);
  state.lastTriggerTime = now;
}

function increaseChaos() {
  state.chaosLevel = Math.min(100, state.chaosLevel + 10);
  chaosMeter.innerText = state.chaosLevel + '%';
  document.body.className = '';
  if (state.chaosLevel > 80) document.body.classList.add('chaos-max');
  else if (state.chaosLevel > 50) document.body.classList.add('chaos-3');
  else if (state.chaosLevel > 30) document.body.classList.add('chaos-2');
  else if (state.chaosLevel > 10) document.body.classList.add('chaos-1');
}

function triggerScreenEffects() {
  ouchFlash.classList.remove('flash-anim');
  void ouchFlash.offsetWidth;
  ouchFlash.classList.add('flash-anim');
  document.body.classList.add('shake');
  setTimeout(() => document.body.classList.remove('shake'), 500);
}

function showRandomMeme() {
  memeText.innerText = MEMES[Math.floor(Math.random() * MEMES.length)];
  memeText.style.top = Math.random() * 70 + 10 + '%';
  memeText.style.left = Math.random() * 70 + 10 + '%';
}

// --- Round Logic (Multiplayer, 20s) ---
function startRound() {
  clearInterval(state.interval);
  state.roundActive = true;
  state.timer = 20;
  state.currentRoundGuessedCorrectly = 0;
  state.anyoneGuessedCorrectly = false;

  statusText.innerText = state.isBonusRound ? "🤑 BONUS! KYA WORD THA?!" : "SOUND COUNT KAR OR BATA!";
  statusText.style.color = state.isBonusRound ? "yellow" : "var(--accent-2)";

  // Crazy graphics
  guessingOverlay.classList.remove('hidden');
  guessingOverlay.classList.add('pressure');
  document.body.classList.add('screen-red', 'shake-infinite');

  state.players.forEach(p => p.lastGuess = null);
  renderPlayers(); // clear last guesses visually
  updateTimerDisplay();

  // Broadcast to phones
  ws.send(JSON.stringify({ type: 'round_start', time: 20 }));

  state.interval = setInterval(() => {
    state.timer--;
    updateTimerDisplay();

    // Pulse pressure
    if (state.timer % 2 === 0) {
      guessingContentBox.style.transform = `scale(${1 + (20 - state.timer) * 0.01})`;
    }

    if (state.timer <= 0) {
      endRound();
    }
  }, 1000);
}

function updateTimerDisplay() {
  timerDisplay.innerText = state.timer;
  timerDisplay.style.color = state.timer <= 5 ? 'red' : 'var(--accent-2)';
}

function handleGuess(playerId, guessStr) {
  if (!state.roundActive) return;
  const player = state.players.find(p => p.id === playerId);
  if (!player) return;

  if (guessStr === '') { updateScore(playerId, -75, 'empty'); return; }

  if (player.lastGuess === guessStr && guessStr !== state.currentTriggerWord) {
    updateScore(playerId, -100, 'same-wrong');
    return;
  }

  player.lastGuess = guessStr;

  if (guessStr === state.currentTriggerWord) {
    state.anyoneGuessedCorrectly = true;
    state.currentRoundGuessedCorrectly++;
    let pts = [100, 50, 25][state.currentRoundGuessedCorrectly - 1] || 10;
    pts *= state.roundMultiplier;
    if (state.isBonusRound && state.currentRoundGuessedCorrectly === 1) pts += 200;
    updateScore(playerId, pts, 'correct');
  } else {
    updateScore(playerId, -25, 'wrong');
  }
}

function endRound() {
  clearInterval(state.interval);

  statusText.innerText = `WORD THA: "${state.currentTriggerWord.toUpperCase()}"`;
  statusText.style.color = "#fff";

  // Tell phones it's over
  ws.send(JSON.stringify({ type: 'round_end', word: state.currentTriggerWord }));

  guessingOverlay.classList.remove('pressure');
  document.body.classList.remove('shake-infinite');
  guessingContentBox.style.transform = `scale(1)`;

  if (!state.anyoneGuessedCorrectly && state.players.length > 0) {
    setTimeout(() => {
      state.players.forEach(p => updateScore(p.id, -50, 'global-penalty'));
      let t = document.createElement('div');
      t.className = 'floating-score score-negative';
      t.innerText = 'SAB FAILE (-50) 😭';
      t.style.left = `50%`; t.style.top = `40%`; t.style.transform = `translate(-50%, -50%)`; t.style.fontSize = '5rem';
      document.body.appendChild(t);
      setTimeout(() => t.remove(), 2500);
    }, 500);
  }

  setTimeout(() => {
    state.roundActive = false;
    guessingOverlay.classList.add('hidden');
    state.chaosLevel = Math.max(0, state.chaosLevel - 20);
    chaosMeter.innerText = state.chaosLevel + '%';
    document.body.className = '';
    startNewMission();

    if (state.speechRecognitionInstance) { try { state.speechRecognitionInstance.start(); } catch (e) { } }
  }, 4000);
}
