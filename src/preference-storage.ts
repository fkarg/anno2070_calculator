import { createContext } from 'react';

// Where browser-local view preferences live. The calculator uses
// localStorage; the guide's live examples swap in memory so they never touch
// the calculator's storage.
export const PreferenceStorage = createContext<Pick<Storage, 'getItem' | 'setItem'>>(
  typeof localStorage === 'undefined' ? memoryStorage() : localStorage,
);

export function memoryStorage(): Pick<Storage, 'getItem' | 'setItem'> {
  const values = new Map<string, string>();
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => { values.set(key, value); },
  };
}
