const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
const ws = new WebSocket(protocol + '//' + window.location.host + '/ws');

const joinScreen = document.getElementById('join-screen');
const waitingScreen = document.getElementById('waiting-screen');
const roleScreen = document.getElementById('role-screen');
const guessingScreen = document.getElementById('guessing-screen');

const roleTitle = document.getElementById('role-title');
const roleDesc = document.getElementById('role-desc');
const saboteurWords = document.getElementById('saboteur-words');
const wordList = document.getElementById('word-list');

const playerNameInput = document.getElementById('player-name');
const joinBtn = document.getElementById('join-btn');

const countdownText = document.getElementById('countdown-text');
const guessInput = document.getElementById('guess-input');
const submitGuessBtn = document.getElementById('submit-guess-btn');
const feedbackMessage = document.getElementById('feedback-message');

let playerId = 'player_' + Math.floor(Math.random() * 1000000);
let timerInterval = null;
let myRole = '';

const avatarOpts = document.querySelectorAll('.avatar-opt');
let selectedAvatar = 'https://api.dicebear.com/7.x/bottts/svg?seed=Pindi';

avatarOpts.forEach(opt => {
  opt.addEventListener('click', () => {
    avatarOpts.forEach(o => o.style.borderColor = 'transparent');
    opt.style.borderColor = 'var(--accent)';
    selectedAvatar = opt.dataset.url;
  });
});

ws.onopen = () => {
  console.log("Connected to Game Server!");
};

joinBtn.addEventListener('click', () => {
  const name = playerNameInput.value.trim() || 'Pindi Boy ' + Math.floor(Math.random()*100);
  
  ws.send(JSON.stringify({
    type: 'join',
    id: playerId,
    name: name,
    avatar: selectedAvatar
  }));
  
  joinScreen.classList.add('hidden');
  waitingScreen.classList.remove('hidden');
});

ws.onmessage = (event) => {
  const data = JSON.parse(event.data);
  
  if (data.type === 'roles_assigned' && data.playerId === playerId) {
    waitingScreen.classList.add('hidden');
    roleScreen.classList.remove('hidden');
    
    myRole = data.role;
    if (myRole === 'saboteur') {
      document.body.style.backgroundColor = '#660000';
      roleTitle.innerText = "😈 YOU ARE THE SABOTEUR";
      roleTitle.style.color = "red";
      roleDesc.innerText = "Wait for your secret mission sentence to appear here...";
      saboteurWords.classList.remove('hidden');
      wordList.innerText = "Loading mission...";
    } else {
      document.body.style.backgroundColor = '#000066';
      roleTitle.innerText = "👀 YOU ARE A HUNTER";
      roleTitle.style.color = "#00ffff";
      roleDesc.innerText = "Listen closely to the Host. When the alarm triggers, guess the word fast!";
      saboteurWords.classList.add('hidden');
    }
  } else if (data.type === 'new_mission' && data.playerId === playerId) {
    wordList.innerText = `"${data.mission}"`;
  } else if (data.type === 'round_start') {
    startGuessingRound(data.time);
  } else if (data.type === 'round_end') {
    endGuessingRound();
  } else if (data.type === 'feedback' && data.playerId === playerId) {
    showFeedback(data.delta, data.reason);
  }
};

function startGuessingRound(time) {
  roleScreen.classList.add('hidden');
  guessingScreen.classList.remove('hidden');
  document.body.classList.add('guessing-active');
  
  if (myRole === 'saboteur') {
    document.getElementById('countdown-text').innerText = "🤫";
    document.querySelector('#guessing-screen h2').innerText = "YOU KNOW THE WORD. STAY QUIET!";
    guessInput.classList.add('hidden');
    submitGuessBtn.classList.add('hidden');
  } else {
    document.querySelector('#guessing-screen h2').innerText = "WHAT WAS THE WORD?!";
    guessInput.classList.remove('hidden');
    submitGuessBtn.classList.remove('hidden');
    guessInput.value = '';
    guessInput.disabled = false;
    submitGuessBtn.disabled = false;
  }
  feedbackMessage.innerText = '';
  
  let timeLeft = time;
  countdownText.innerText = timeLeft;
  
  clearInterval(timerInterval);
  timerInterval = setInterval(() => {
    timeLeft--;
    countdownText.innerText = timeLeft;
    if (timeLeft <= 0) {
      clearInterval(timerInterval);
    }
  }, 1000);
  
  setTimeout(() => guessInput.focus(), 100);
}

function endGuessingRound() {
  clearInterval(timerInterval);
  guessingScreen.classList.add('hidden');
  roleScreen.classList.remove('hidden');
  document.body.classList.remove('guessing-active');
}

function submitGuess() {
  const guess = guessInput.value.trim().toLowerCase();
  if (!guess) return;
  
  ws.send(JSON.stringify({
    type: 'guess',
    playerId: playerId,
    guess: guess
  }));
  
  guessInput.value = '';
  guessInput.disabled = true;
  submitGuessBtn.disabled = true;
}

submitGuessBtn.addEventListener('click', submitGuess);
guessInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') submitGuess();
});

function showFeedback(delta, reason) {
  if (delta > 0) {
    feedbackMessage.innerText = "✅ CHEETA! +" + delta;
    feedbackMessage.style.color = "#00ff00";
  } else {
    feedbackMessage.innerText = "❌ GALAT! " + delta;
    feedbackMessage.style.color = "red";
  }
}
