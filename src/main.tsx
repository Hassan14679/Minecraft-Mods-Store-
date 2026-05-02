import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

// Initialize Telegram WebApp
if ((window as any).Telegram?.WebApp) {
  const tg = (window as any).Telegram.WebApp;
  tg.ready();
  if (tg.isVersionAtLeast('6.2')) {
    tg.expand();
    tg.enableClosingConfirmation();
  } else {
    tg.expand();
  }
  console.log("Telegram WebApp initialized:", tg.version);
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
