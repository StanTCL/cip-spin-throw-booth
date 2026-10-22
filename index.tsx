import React from 'react';
import ReactDOM from 'react-dom/client';
// Inter, bundled locally (it used to load from Google Fonts). Same weights as before.
import '@fontsource/inter/400.css';
import '@fontsource/inter/600.css';
import '@fontsource/inter/700.css';
import '@fontsource/inter/800.css';
import './styles.css';
import Root from './Root';
import { SessionProvider } from './session/SessionContext';
import { STORAGE_KEY } from './constants';

// http://localhost:3000/?reset=1 forgets the content saved in this browser and
// starts again from the project files in content/.
const params = new URLSearchParams(window.location.search);
if (params.has('reset')) {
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

const root = ReactDOM.createRoot(rootElement);
root.render(
  <React.StrictMode>
    <SessionProvider>
      <Root />
    </SessionProvider>
  </React.StrictMode>
);
