// Runs before `npm install`: Electron 45 needs Node.js 22.12 or newer.
const [maj, min] = process.versions.node.split('.').map(Number);
if (maj < 22 || (maj === 22 && min < 12)) {
  console.error(`\nScale Studio needs Node.js 22.12 or newer to build (you have ${process.versions.node}).\n` +
    'Install the current LTS from https://nodejs.org (or run: nvm install 22 && nvm use 22), then run npm install again.\n');
  process.exit(1);
}
