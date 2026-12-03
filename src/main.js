import '@fontsource/barlow-condensed/latin-600.css';
import '@fontsource/barlow-condensed/latin-700.css';
import '@fontsource/barlow-condensed/latin-800.css';
import '@fontsource/inter/latin-400.css';
import '@fontsource/inter/latin-600.css';
import './ui/styles.css';
import { App } from './App.js';

function webglOk() { try { const c = document.createElement('canvas'); return !!c.getContext('webgl2'); } catch { return false; } }

const msg = document.getElementById('boot-msg');
if (!webglOk()) { msg.textContent = 'Seu navegador não suporta WebGL2. Atualize o navegador ou ative a aceleração de hardware.'; }
else {
  const app = new App();
  app.boot().then(() => {
    msg.textContent = 'Clique para começar';
    const start = async () => {
      document.getElementById('clickstart').remove();
      await app.audio.unlock();
      app.menus.main();
    };
    document.getElementById('clickstart').addEventListener('click', start, { once: true });
    if (new URLSearchParams(location.search).has('autostart')) start();
  }).catch(e => { console.error(e); msg.textContent = 'Erro ao iniciar: ' + e.message; });
}
