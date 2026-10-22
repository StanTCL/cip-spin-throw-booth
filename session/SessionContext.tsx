import React, { createContext, useContext, useEffect, useMemo, useReducer } from 'react';
import { initialState, SessionAction, sessionReducer, SessionState, Stage, STAGES } from './session';
import { loadSettings, saveSettings } from './settings';

function boot(): SessionState {
  let state = initialState(loadSettings());
  // Developer shortcut: open e.g. http://localhost:3000/?stage=throw to jump to a stage.
  const params = new URLSearchParams(window.location.search);
  const stage = params.get('stage') as Stage | null;
  if (stage && STAGES.includes(stage)) state = sessionReducer(state, { type: 'goto', stage, darts: Number(params.get('darts')) || undefined });
  if (params.has('stage')) {
    // Use it once: remove it from the address so a reload, a restored tab or the
    // address-bar suggestion doesn't reopen the webcam check (and switch the camera on).
    params.delete('stage');
    params.delete('darts');
    const query = params.toString();
    window.history.replaceState(null, '', window.location.pathname + (query ? `?${query}` : ''));
  }
  return state;
}

interface SessionContextValue {
  state: SessionState;
  dispatch: React.Dispatch<SessionAction>;
}

const SessionContext = createContext<SessionContextValue | null>(null);

export const SessionProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, dispatch] = useReducer(sessionReducer, undefined, boot);

  // The booth settings are the session's config: save them whenever staff change one.
  useEffect(() => saveSettings(state.config), [state.config]);

  const value = useMemo(() => ({ state, dispatch }), [state]);
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
};

export function useSession(): SessionContextValue {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error('useSession must be used inside <SessionProvider>');
  return ctx;
}
