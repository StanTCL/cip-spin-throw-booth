import React, { createContext, useContext, useEffect, useMemo, useReducer } from 'react';
import {
  DEFAULT_CONFIG,
  initialState,
  Mode,
  SessionAction,
  sessionReducer,
  SessionConfig,
  SessionState,
  Stage,
  STAGES,
} from './session';

const CONFIG_KEY = 'cipSessionConfig_v1';

function loadConfig(): SessionConfig {
  try {
    const saved = JSON.parse(localStorage.getItem(CONFIG_KEY) || '{}');
    const mode: Mode = saved.mode === 'challenge' ? 'challenge' : 'freeplay';
    const n = Number(saved.questionsPerPlayer);
    return { mode, questionsPerPlayer: Number.isInteger(n) && n > 0 ? n : DEFAULT_CONFIG.questionsPerPlayer };
  } catch {
    return DEFAULT_CONFIG;
  }
}

function boot(): SessionState {
  let state = initialState(loadConfig());
  // Developer shortcut: open e.g. http://localhost:3000/?stage=throw to jump to a stage.
  const params = new URLSearchParams(window.location.search);
  const stage = params.get('stage') as Stage | null;
  if (stage && STAGES.includes(stage)) state = sessionReducer(state, { type: 'goto', stage });
  if (params.has('stage')) {
    // Use it once: remove it from the address so a reload, a restored tab or the
    // address-bar suggestion doesn't reopen the webcam check (and switch the camera on).
    params.delete('stage');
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

  useEffect(() => {
    try {
      localStorage.setItem(CONFIG_KEY, JSON.stringify(state.config));
    } catch {
      /* storage unavailable: the setting just won't persist */
    }
  }, [state.config]);

  const value = useMemo(() => ({ state, dispatch }), [state]);
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
};

export function useSession(): SessionContextValue {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error('useSession must be used inside <SessionProvider>');
  return ctx;
}
