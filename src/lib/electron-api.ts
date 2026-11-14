import { SqlCompassAPI } from '../../electron/preload';

declare global {
  interface Window {
    sqlCompass?: SqlCompassAPI;
  }
}

// Universal API: Works natively in Electron Desktop IPC OR in standard Web Browser via HTTP
export const sqlCompass: SqlCompassAPI = new Proxy({} as SqlCompassAPI, {
  get(_, prop: string) {
    // 1. If running inside Electron desktop shell:
    if (typeof window !== 'undefined' && window.sqlCompass && typeof (window.sqlCompass as any)[prop] === 'function') {
      return (window.sqlCompass as any)[prop].bind(window.sqlCompass);
    }

    // 2. If running inside regular web browser (e.g. Brave/Chrome at localhost:5173):
    return async (...args: unknown[]) => {
      if (prop === 'onTransferProgress') {
        // Return dummy unsubscribe for browser mode
        return () => {};
      }

      try {
        const response = await fetch(`/api/db/${prop}`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify(args)
        });

        if (!response.ok) {
          const errData = await response.json().catch(() => ({}));
          throw new Error(errData.error || `HTTP ${response.status}: Failed to call ${prop}`);
        }

        return await response.json();
      } catch (err: unknown) {
        console.error(`[SQLCompass Browser API] Error calling ${prop}:`, err);
        throw err;
      }
    };
  }
});
