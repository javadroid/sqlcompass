import { create } from 'zustand';
import { SavedConnection, ConnectionConfig, ConnectionStatus, EnvironmentTag } from '../types/connection.types';
import { sqlCompass } from '../lib/electron-api';
import { useTabStore } from './tab.store';

interface ConnectionMeta {
  name?: string;
  tag?: EnvironmentTag;
  color?: string;
}

interface ConnectionState {
  status: ConnectionStatus;
  savedConnections: SavedConnection[];
  activeSchema: string;
  activeDatabase: string;
  schemas: string[];
  databases: string[];
  isLoading: boolean;
  
  loadSavedConnections: () => Promise<void>;
  connect: (config: string | ConnectionConfig, meta?: string | ConnectionMeta) => Promise<boolean>;
  disconnect: () => Promise<void>;
  setActiveSchema: (schema: string) => void;
  setActiveDatabase: (database: string) => void;
  saveConnection: (conn: SavedConnection) => Promise<void>;
  deleteConnection: (id: string) => Promise<void>;
}

export const useConnectionStore = create<ConnectionState>((set, get) => ({
  status: { isConnected: false },
  savedConnections: [],
  activeSchema: 'public',
  activeDatabase: 'postgres',
  schemas: ['public'],
  databases: [],
  isLoading: false,

  loadSavedConnections: async () => {
    try {
      const list = await sqlCompass.listSavedConnections();
      set({ savedConnections: list || [] });
    } catch (err) {
      console.error('Failed to load saved connections:', err);
    }
  },

  connect: async (configInput, meta) => {
    set({ isLoading: true });
    try {
      const activeTabId = useTabStore.getState().activeTabId;
      const res = await sqlCompass.connect(configInput, activeTabId);
      if (res.success) {
        const uri = typeof configInput === 'string' ? configInput : configInput.connectionString;
        const normUri = uri.trim().toLowerCase();

        const existing = get().savedConnections.find(
          (c) => c.connectionString && c.connectionString.trim().toLowerCase() === normUri
        );

        const metaObj: ConnectionMeta = typeof meta === 'string' ? { name: meta } : (meta || {});
        const tag: EnvironmentTag = metaObj.tag || existing?.tag || 'development';
        
        // Auto default color based on tag if not specified
        const defaultColor =
          tag === 'production'
            ? '#db3030'
            : tag === 'staging'
            ? '#f59e0b'
            : tag === 'testing'
            ? '#a855f7'
            : '#00ed64';

        const color = metaObj.color || existing?.color || defaultColor;
        const name = metaObj.name || existing?.name || res.config.database || 'Database';
        const connId = existing ? existing.id : crypto.randomUUID();

        const activeConn: SavedConnection = {
          id: connId,
          name,
          connectionString: uri,
          type: res.config.type,
          tag,
          color,
          lastConnectedAt: new Date().toISOString()
        };

        const [schemas, databases] = await Promise.all([
          sqlCompass.getSchemas(activeTabId).catch(() => ['public']),
          sqlCompass.getDatabases(activeTabId).catch(() => [])
        ]);

        set({
          status: {
            isConnected: true,
            activeConnection: activeConn,
            serverVersion: res.version,
            latencyMs: res.latencyMs
          },
          schemas,
          databases,
          activeSchema: schemas.includes('public') ? 'public' : schemas[0] || 'public',
          activeDatabase: res.config.database || 'postgres',
          isLoading: false
        });

        // Also add or update in saved connections (safely deduplicated)
        await get().saveConnection(activeConn);

        // Sync with Tab Store
        useTabStore.getState().syncFromStores();

        return true;
      } else {
        set({
          status: { isConnected: false, error: res.error },
          isLoading: false
        });
        useTabStore.getState().syncFromStores();
        return false;
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      set({
        status: { isConnected: false, error: msg },
        isLoading: false
      });
      useTabStore.getState().syncFromStores();
      return false;
    }
  },

  disconnect: async () => {
    const activeTabId = useTabStore.getState().activeTabId;
    await sqlCompass.disconnect(activeTabId);
    set({
      status: { isConnected: false },
      activeSchema: 'public',
      databases: [],
      schemas: []
    });
    useTabStore.getState().syncFromStores();
  },

  setActiveSchema: (schema) => set({ activeSchema: schema }),
  setActiveDatabase: (database) => set({ activeDatabase: database }),

  saveConnection: async (conn) => {
    const updated = await sqlCompass.saveConnection(conn);
    set({ savedConnections: updated });
  },

  deleteConnection: async (id) => {
    const updated = await sqlCompass.deleteConnection(id);
    set({ savedConnections: updated });
  }
}));
