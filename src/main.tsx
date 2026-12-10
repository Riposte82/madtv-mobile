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

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => undefined);
  });
}