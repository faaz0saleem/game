import '@fontsource/atkinson-hyperlegible/400.css';
import '@fontsource/atkinson-hyperlegible/700.css';
import '@fontsource/atkinson-hyperlegible/400-italic.css';
import '@fontsource-variable/fraunces';
import './styles/app.css';
import { App } from './ui/app';

const root = document.getElementById('app')!;
const app = new App(root);
app.start();

// Offline: register the service worker in production builds served over http(s).
if (import.meta.env.PROD && 'serviceWorker' in navigator && /^https?:$/.test(location.protocol) && import.meta.env.MODE !== 'single') {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => { /* sandboxed or blocked: play online */ });
  });
}
