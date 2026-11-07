let ctx: AudioContext | null = null;
let unlocked = false;

const getCtx = () => {
  if (!ctx) {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (AudioCtx) {
      ctx = new AudioCtx();
    }
  }
  return ctx;
};

const unlockAudio = () => {
  if (unlocked) return;
  const context = getCtx();
  if (context && context.state === 'suspended') {
    context.resume();
  }
  unlocked = true;
  document.removeEventListener('pointerdown', unlockAudio);
  document.removeEventListener('keydown', unlockAudio);
};

if (typeof document !== 'undefined') {
  document.addEventListener('pointerdown', unlockAudio);
  document.addEventListener('keydown', unlockAudio);
}

export const isSoundEnabled = () => localStorage.getItem('super6_sound') !== 'false';
export const toggleSound = () => {
  const next = !isSoundEnabled();
  localStorage.setItem('super6_sound', String(next));
  return next;
};

// Procedural realistic card sound physics
function playNoise(duration: number, vol = 0.5, filterFreq = 3500) {
  if (!isSoundEnabled()) return;
  const context = getCtx();
  if (!context) return;
  if (context.state === 'suspended') context.resume();
  
  const bufferSize = Math.floor(context.sampleRate * duration);
  const buffer = context.createBuffer(1, bufferSize, context.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  
  const noise = context.createBufferSource();
  noise.buffer = buffer;
  
  const filter = context.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = filterFreq;
  filter.Q.value = 1.2;
  
  const gain = context.createGain();
  gain.gain.setValueAtTime(vol, context.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + duration);
  
  noise.connect(filter);
  filter.connect(gain);
  gain.connect(context.destination);
  noise.start();
}

// Crisp snap when card lands or flips
export const playCardSnap = () => playNoise(0.06, 0.35, 4200);

// Smooth felt friction slide sound
export const playCardSlide = () => playNoise(0.12, 0.22, 2800);

// Multi-phase authentic riffle shuffle
export const playShuffle = () => {
  if (!isSoundEnabled()) return;
  // Sequence of rapid card riffles with slight random variance
  for (let i = 0; i < 24; i++) {
    const delay = i * 35 + (Math.random() * 10 - 5);
    setTimeout(() => {
      playNoise(0.04, 0.12, 3800 + Math.random() * 800);
    }, delay);
  }
  // Culminating cascade "cut" sound at end of riffle
  setTimeout(() => {
    playNoise(0.14, 0.28, 2600);
  }, 900);
};

export const playSuccess = () => {
  playNoise(0.08, 0.2, 5000);
};

export const playError = () => {
  playNoise(0.12, 0.25, 1200);
};
