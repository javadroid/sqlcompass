import { create } from 'zustand';
import { SavedConnection, ConnectionStatus } from '../types/connection.types';
import { TableInfo, ColumnInfo, IndexInfo, ForeignKeyInfo } from '../types/schema.types';
import { QueryResult, QueryFilterParams } from '../types/query.types';
import { WorkspaceTab, ViewMode } from './workspace.store';
import { sqlCompass } from '../lib/electron-api';
import { useConnectionStore } from './connection.store';
import { useWorkspaceStore } from './workspace.store';

export interface TabSession {
  id: string;
  title: string;
  customTitle?: string;
  isConnected: boolean;
  isLoading: boolean;
  activeConnection: SavedConnection | null;
  serverVersion?: string;
  latencyMs?: number;
  connectionError?: string;

  // Database & schema selection
  activeSchema: string;
  activeDatabase: string;
  schemas: string[];
  databases: string[];

  // Workspace
  tables: TableInfo[];
  activeTable: TableInfo | null;
  activeWorkspaceTab: WorkspaceTab;
  viewMode: ViewMode;
  isConsoleOpen: boolean;
  tableData: QueryResult | null;
  structure: ColumnInfo[];
  indexes: IndexInfo[];
  foreignKeys: ForeignKeyInfo[];
  filterParams: QueryFilterParams;
  isLoadingData: boolean;
}

export const createDefaultTab = (id?: string, conn?: SavedConnection): TabSession => {
  const tabId = id || `tab_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
  return {
    id: tabId,
    title: conn?.name || 'New Connection',
    isConnected: false,
    isLoading: false,
    activeConnection: conn || null,
    activeSchema: 'public',
    activeDatabase: 'postgres',
    schemas: ['public'],
    databases: [],
    tables: [],
    activeTable: null,
    activeWorkspaceTab: 'data',
    viewMode: 'table',
    isConsoleOpen: false,
    tableData: null,
    structure: [],
    indexes: [],
    foreignKeys: [],
    filterParams: {
      table: '',
      schema: 'public',
      where: '',
      select: '*',
      orderBy: '',
      limit: 50,
      offset: 0
    },
    isLoadingData: false
  };
};

interface TabState {
  tabs: TabSession[];
  activeTabId: string;

  createTab: (conn?: SavedConnection) => string;
  selectTab: (tabId: string) => Promise<void>;
  closeTab: (tabId: string) => Promise<void>;
  closeOtherTabs: (tabId: string) => Promise<void>;
  duplicateTab: (tabId: string) => Promise<string>;
  openTableInNewTab: (table: TableInfo) => Promise<string>;
  updateTabTitle: (tabId: string, title: string) => void;
  updateActiveTab: (partial: Partial<TabSession>) => void;
  getActiveTab: () => TabSession;
  snapshotActiveTab: () => void;
  syncFromStores: () => void;
}

const initialTab = createDefaultTab('tab_primary');

export const useTabStore = create<TabState>((set, get) => ({
  tabs: [initialTab],
  activeTabId: initialTab.id,

  getActiveTab: () => {
    const { tabs, activeTabId } = get();
    return tabs.find((t) => t.id === activeTabId) || tabs[0] || initialTab;
  },

  snapshotActiveTab: () => {
    const { tabs, activeTabId } = get();
    const currentTab = tabs.find((t) => t.id === activeTabId);
    if (!currentTab) return;

    const conn = useConnectionStore.getState();
    const ws = useWorkspaceStore.getState();

    const updatedTab: TabSession = {
      ...currentTab,
      isConnected: conn.status.isConnected,
      isLoading: conn.isLoading,
      activeConnection: conn.status.activeConnection || null,
      serverVersion: conn.status.serverVersion,
      latencyMs: conn.status.latencyMs,
      connectionError: conn.status.error,
      activeSchema: conn.activeSchema,
      activeDatabase: conn.activeDatabase,
      schemas: conn.schemas,
      databases: conn.databases,

      tables: ws.tables,
      activeTable: ws.activeTable,
      activeWorkspaceTab: ws.activeTab,
      viewMode: ws.viewMode,
      isConsoleOpen: ws.isConsoleOpen,
      tableData: ws.tableData,
      structure: ws.structure,
      indexes: ws.indexes,
      foreignKeys: ws.foreignKeys,
      filterParams: ws.filterParams,
      isLoadingData: ws.isLoadingData
    };

    set({
      tabs: tabs.map((t) => (t.id === activeTabId ? updatedTab : t))
    });
  },

  createTab: (conn?: SavedConnection) => {
    // Snapshot current active tab first
    get().snapshotActiveTab();

    const newTab = createDefaultTab(undefined, conn);
    const updatedTabs = [...get().tabs, newTab];

    set({
      tabs: updatedTabs,
      activeTabId: newTab.id
    });

    // Notify backend about new active tab
    sqlCompass.setActiveTab(newTab.id);

    // Reset active stores for the new tab
    useConnectionStore.setState({
      status: { isConnected: false },
      activeSchema: 'public',
      activeDatabase: 'postgres',
      schemas: ['public'],
      databases: [],
      isLoading: false
    });

    useWorkspaceStore.setState({
      tables: [],
      activeTable: null,
      activeTab: 'data',
      viewMode: 'table',
      isConsoleOpen: false,
      tableData: null,
      structure: [],
      indexes: [],
      foreignKeys: [],
      filterParams: {
        table: '',
        schema: 'public',
        where: '',
        select: '*',
        orderBy: '',
        limit: 50,
        offset: 0
      },
      isLoadingData: false,
      isInsertModalOpen: false,
      insertInitialData: null
    });

    return newTab.id;
  },

  selectTab: async (tabId: string) => {
    const { tabs, activeTabId } = get();
    if (tabId === activeTabId) return;

    const targetTab = tabs.find((t) => t.id === tabId);
    if (!targetTab) return;

    // 1. Snapshot current tab state
    get().snapshotActiveTab();

    // 2. Set active tab
    set({ activeTabId: tabId });

    // 3. Inform backend
    try {
      await sqlCompass.setActiveTab(tabId);
    } catch (err) {
      console.error('Failed to notify backend about tab switch:', err);
    }

    // 4. Restore target tab state into stores
    useConnectionStore.setState({
      status: {
        isConnected: targetTab.isConnected,
        activeConnection: targetTab.activeConnection || undefined,
        serverVersion: targetTab.serverVersion,
        latencyMs: targetTab.latencyMs,
        error: targetTab.connectionError
      },
      activeSchema: targetTab.activeSchema,
      activeDatabase: targetTab.activeDatabase,
      schemas: targetTab.schemas,
      databases: targetTab.databases,
      isLoading: targetTab.isLoading
    });

    useWorkspaceStore.setState({
      tables: targetTab.tables,
      activeTable: targetTab.activeTable,
      activeTab: targetTab.activeWorkspaceTab,
      viewMode: targetTab.viewMode,
      isConsoleOpen: targetTab.isConsoleOpen,
      tableData: targetTab.tableData,
      structure: targetTab.structure,
      indexes: targetTab.indexes,
      foreignKeys: targetTab.foreignKeys,
      filterParams: targetTab.filterParams,
      isLoadingData: targetTab.isLoadingData,
      isInsertModalOpen: false,
      insertInitialData: null
    });
  },

  closeTab: async (tabId: string) => {
    const { tabs, activeTabId } = get();
    const tabToClose = tabs.find((t) => t.id === tabId);

    // Disconnect backend connection for this tab
    if (tabToClose?.isConnected) {
      try {
        await sqlCompass.disconnect(tabId);
      } catch (err) {
        console.error('Failed to disconnect closed tab:', err);
      }
    }

    const remaining = tabs.filter((t) => t.id !== tabId);

    if (remaining.length === 0) {
      // If closing last tab, make a brand new one
      const freshTab = createDefaultTab();
      set({
        tabs: [freshTab],
        activeTabId: freshTab.id
      });
      sqlCompass.setActiveTab(freshTab.id);
      useConnectionStore.setState({
        status: { isConnected: false },
        activeSchema: 'public',
        activeDatabase: 'postgres',
        schemas: ['public'],
        databases: [],
        isLoading: false
      });
      useWorkspaceStore.setState({
        tables: [],
        activeTable: null,
        activeTab: 'data',
        viewMode: 'table',
        isConsoleOpen: false,
        tableData: null,
        structure: [],
        indexes: [],
        foreignKeys: [],
        filterParams: {
          table: '',
          schema: 'public',
          where: '',
          select: '*',
          orderBy: '',
          limit: 50,
          offset: 0
        },
        isLoadingData: false
      });
      return;
    }

    // If active tab was closed, switch to adjacent tab
    if (activeTabId === tabId) {
      const closedIndex = tabs.findIndex((t) => t.id === tabId);
      const nextIndex = Math.min(closedIndex, remaining.length - 1);
      const nextTab = remaining[nextIndex];
      set({ tabs: remaining });
      await get().selectTab(nextTab.id);
    } else {
      set({ tabs: remaining });
    }
  },

  closeOtherTabs: async (keepTabId: string) => {
    const { tabs } = get();
    for (const t of tabs) {
      if (t.id !== keepTabId && t.isConnected) {
        await sqlCompass.disconnect(t.id).catch(() => {});
      }
    }
    const remaining = tabs.filter((t) => t.id === keepTabId);
    set({ tabs: remaining, activeTabId: keepTabId });
    await get().selectTab(keepTabId);
  },

  duplicateTab: async (tabId: string) => {
    const { tabs } = get();
    const sourceTab = tabs.find((t) => t.id === tabId);
    if (!sourceTab) return get().createTab();

    get().snapshotActiveTab();

    const newTab: TabSession = {
      ...sourceTab,
      id: `tab_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      title: `${sourceTab.title} (Copy)`
    };

    set({
      tabs: [...tabs, newTab],
      activeTabId: newTab.id
    });

    await sqlCompass.setActiveTab(newTab.id);

    // If source was connected, connect the duplicate tab to the same DB
    if (sourceTab.isConnected && sourceTab.activeConnection) {
      useConnectionStore.getState().connect(sourceTab.activeConnection.connectionString, {
        name: sourceTab.activeConnection.name,
        tag: sourceTab.activeConnection.tag,
        color: sourceTab.activeConnection.color
      });
    }

    return newTab.id;
  },

  openTableInNewTab: async (table: TableInfo) => {
    const { tabs, activeTabId } = get();
    const currentTab = tabs.find((t) => t.id === activeTabId);
    if (!currentTab || !currentTab.isConnected || !currentTab.activeConnection) {
      return '';
    }

    get().snapshotActiveTab();

    const connName = currentTab.activeConnection.name || 'Database';
    const newTabId = `tab_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;

    const newTab: TabSession = {
      ...currentTab,
      id: newTabId,
      title: `${connName} • ${table.name}`,
      customTitle: undefined,
      activeTable: table,
      activeWorkspaceTab: 'data',
      tableData: null,
      structure: [],
      indexes: [],
      foreignKeys: [],
      filterParams: {
        table: table.name,
        schema: table.schema,
        where: '',
        select: '*',
        orderBy: '',
        limit: 50,
        offset: 0
      },
      isLoadingData: true
    };

    set({
      tabs: [...tabs, newTab],
      activeTabId: newTabId
    });

    try {
      await sqlCompass.connect(currentTab.activeConnection.connectionString, newTabId);
      await sqlCompass.setActiveTab(newTabId);
    } catch (err) {
      console.error('Failed to connect new tab driver:', err);
    }

    useConnectionStore.setState({
      status: {
        isConnected: true,
        activeConnection: currentTab.activeConnection,
        serverVersion: currentTab.serverVersion,
        latencyMs: currentTab.latencyMs
      },
      activeSchema: currentTab.activeSchema,
      activeDatabase: currentTab.activeDatabase,
      schemas: currentTab.schemas,
      databases: currentTab.databases,
      isLoading: false
    });

    useWorkspaceStore.setState({
      tables: currentTab.tables,
      activeTable: table,
      activeTab: 'data',
      viewMode: currentTab.viewMode,
      isConsoleOpen: false,
      tableData: null,
      structure: [],
      indexes: [],
      foreignKeys: [],
      filterParams: {
        table: table.name,
        schema: table.schema,
        where: '',
        select: '*',
        orderBy: '',
        limit: 50,
        offset: 0
      },
      isLoadingData: true
    });

    try {
      const [data, structure, indexes, foreignKeys] = await Promise.all([
        sqlCompass.getTableData(
          {
            table: table.name,
            schema: table.schema,
            limit: 50,
            offset: 0
          },
          newTabId
        ),
        sqlCompass.getTableStructure(table.name, table.schema, newTabId),
        sqlCompass.getIndexes(table.name, table.schema, newTabId),
        sqlCompass.getForeignKeys(table.name, table.schema, newTabId)
      ]);

      useWorkspaceStore.setState({
        tableData: data,
        structure,
        indexes,
        foreignKeys,
        isLoadingData: false
      });

      get().syncFromStores();
    } catch (err) {
      console.error('Failed to load table details for new tab:', err);
      useWorkspaceStore.setState({ isLoadingData: false });
    }

    return newTabId;
  },

  updateTabTitle: (tabId: string, title: string) => {
    set((state) => ({
      tabs: state.tabs.map((t) => (t.id === tabId ? { ...t, title, customTitle: title } : t))
    }));
  },

  updateActiveTab: (partial: Partial<TabSession>) => {
    const { tabs, activeTabId } = get();
    set({
      tabs: tabs.map((t) => (t.id === activeTabId ? { ...t, ...partial } : t))
    });
  },

  syncFromStores: () => {
    const { tabs, activeTabId } = get();
    const conn = useConnectionStore.getState();
    const ws = useWorkspaceStore.getState();

    set({
      tabs: tabs.map((t) => {
        if (t.id !== activeTabId) return t;

        let title = t.customTitle || t.title;
        if (!t.customTitle) {
          if (conn.status.isConnected && conn.status.activeConnection) {
            title = ws.activeTable
              ? `${conn.status.activeConnection.name} • ${ws.activeTable.name}`
              : conn.status.activeConnection.name;
          } else {
            title = 'New Connection';
          }
        }

        return {
          ...t,
          title,
          isConnected: conn.status.isConnected,
          activeConnection: conn.status.activeConnection || null,
          serverVersion: conn.status.serverVersion,
          latencyMs: conn.status.latencyMs,
          connectionError: conn.status.error,
          activeSchema: conn.activeSchema,
          activeDatabase: conn.activeDatabase,
          schemas: conn.schemas,
          databases: conn.databases,
          isLoading: conn.isLoading,

          tables: ws.tables,
          activeTable: ws.activeTable,
          activeWorkspaceTab: ws.activeTab,
          viewMode: ws.viewMode,
          isConsoleOpen: ws.isConsoleOpen,
          tableData: ws.tableData,
          structure: ws.structure,
          indexes: ws.indexes,
          foreignKeys: ws.foreignKeys,
          filterParams: ws.filterParams,
          isLoadingData: ws.isLoadingData
        };
      })
    });
  }
}));
