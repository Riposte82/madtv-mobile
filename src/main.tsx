import { createRoot } from 'react-dom/client';
import App from './ui/App';
import { GameProvider } from './app/GameProvider';
import './ui/styles.css';

const container = document.getElementById('root');
if (!container) throw new Error('missing #root element');

createRoot(container).render(
  <GameProvider>
    <App />
  </GameProvider>,
);

if (import.meta.env.PROD && !document.getElementById('desktop-notices') && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js', { scope: './', updateViaCache: 'none' })
      .catch(() => console.warn('Broadcast Madness offline installation failed'));
  });
}