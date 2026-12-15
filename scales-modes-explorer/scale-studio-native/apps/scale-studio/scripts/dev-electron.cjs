// Development: the Vite dev server with hot reload, inside the Electron window.
const { spawn } = require('child_process');
const URL = 'http://localhost:5173/';
const vite = spawn('npx', ['vite'], { stdio: 'inherit', shell: true });
const wait = async () => { for (let i = 0; i < 100; i++) { try { await fetch(URL); return; } catch { await new Promise(r => setTimeout(r, 200)); } } };
wait().then(() => {
  const el = spawn('npx', ['electron', '.'], { stdio: 'inherit', shell: true, env: { ...process.env, SCALE_STUDIO_DEV_URL: URL } });
  el.on('exit', () => { vite.kill(); process.exit(0); });
});
