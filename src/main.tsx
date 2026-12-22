import { createRoot } from 'react-dom/client';
import { App } from './App';
import { ligarCliques } from './ui/som';
ligarCliques();
import './ui/jogo.css';

createRoot(document.getElementById('root')!).render(<App />);

// Modo offline: só onde o navegador permite (site hospedado em HTTPS ou localhost).
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => { /* indisponível aqui: o jogo funciona online */ });
  });
}
