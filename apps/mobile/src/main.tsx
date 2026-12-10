import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import './styles.css';
import './paper.generated.css';
import './paper-night.generated.css';
// Hand-made touches last, so they win over both generated sheets (day and night).
import './paper.css';
import './today.css';
import './typography.css';
import './desktop.css';
// 两款 App 共用的设计骨架（brand/DESIGN_SYSTEM.md）：字号、圆角、组件、吉凶色、深色底。
import './design.css';
// Page changes (push, back, tabs) last of all.
import './motion.css';
import { PAPER } from './ui/paper';
import { loadCarveFont } from './scene/engrave';
import { preloadShrine } from './scene/Sanqing';
import { watchKeyboard } from './ui/keyboard';
import { templeAudio } from './domain/audio';
import { installStatusTap } from './ui/statusTap';
import { fetchLeaf } from './services/almanac';
import { ymd } from './domain/almanacShared';

// Start loading the carving font early so inscriptions and the plaque use it.
void loadCarveFont();
// The app on paper (ui/paper.ts): no hall, so no altar painting to load.
if (PAPER) document.body.classList.add('paper');
else preloadShrine();
watchKeyboard();
// iPhone: tapping the status bar scrolls the page being read back to the top.
installStatusTap();
// 今日黄历: asked for while the title shows, so 首页 has it when it opens.
void fetchLeaf(ymd(new Date())).catch(() => undefined);
// Build the sound engine in idle time while the title screen shows (see TempleAudio.prepare).
setTimeout(() => templeAudio.prepare(), 1200);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
