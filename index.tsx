import React from 'react';
import ReactDOM from 'react-dom/client';
// Inter, bundled locally (it used to load from Google Fonts). Same weights as before.
import '@fontsource/inter/400.css';
import '@fontsource/inter/600.css';
import '@fontsource/inter/700.css';
import '@fontsource/inter/800.css';
import './styles.css';
document.body.classList.add('no-scroll'); // the booth screen never scrolls
import { STORAGE_KEY } from './constants';
import { restoreMissing } from './session/stationBackup';

// http://localhost:3000/?reset=1 forgets the content saved in this browser and
// starts again from the project files in content/.
const params = new URLSearchParams(window.location.search);
const resetting = params.has('reset');
if (resetting) {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* ignore */
  }
  params.delete('reset');
  const query = params.toString();
  window.history.replaceState(null, '', window.location.pathname + (query ? `?${query}` : ''));
}

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error("Could not find root element to mount to");
}

// Before the game reads its saved setup: put back anything this browser has lost (cleared data,
// another browser, a new address) from this laptop's backup file (session/stationBackup.ts).
// The game loads after that, so it sees the restored wheel layout, settings and lock.
(async () => {
  await restoreMissing(resetting ? [STORAGE_KEY] : []);
  const [{ default: Root }, { SessionProvider }] = await Promise.all([import('./Root'), import('./session/SessionContext')]);
  ReactDOM.createRoot(rootElement).render(
    <React.StrictMode>
      <SessionProvider>
        <Root />
      </SessionProvider>
    </React.StrictMode>
  );
})();
