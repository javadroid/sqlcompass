import { create } from 'zustand';
import { TableInfo, ColumnInfo, IndexInfo, ForeignKeyInfo } from '../types/schema.types';
import { QueryResult, QueryFilterParams } from '../types/query.types';
import { sqlCompass } from '../lib/electron-api';
import { useTabStore } from './tab.store';

export type WorkspaceTab = 'data' | 'query' | 'structure' | 'indexes' | 'foreign-keys';
export type ViewMode = 'table' | 'json' | 'card';

interface WorkspaceState {
  tables: TableInfo[];
  activeTable: TableInfo | null;
  activeTab: WorkspaceTab;
  viewMode: ViewMode;
  isConsoleOpen: boolean;

  tableData: QueryResult | null;
  structure: ColumnInfo[];
  indexes: IndexInfo[];
  foreignKeys: ForeignKeyInfo[];

  filterParams: QueryFilterParams;
  isLoadingData: boolean;

  loadTables: (schema: string) => Promise<void>;
  selectTab: (tab: WorkspaceTab) => void;
  setViewMode: (mode: ViewMode) => void;
  toggleConsole: () => void;
  selectTable: (table: TableInfo) => Promise<void>;
  updateFilter: (params: Partial<QueryFilterParams>) => void;
  runFilterQuery: () => Promise<void>;
  runRawQuery: (sql: string) => Promise<QueryResult>;
  updateCell: (
    primaryKey: Record<string, unknown>,
    column: string,
    newValue: unknown
  ) => Promise<{ success: boolean; error?: string }>;
  deleteRow: (primaryKey: Record<string, unknown>) => Promise<{ success: boolean; error?: string }>;
  deleteRows: (primaryKeys: Record<string, unknown>[]) => Promise<{ success: boolean; error?: string }>;
  batchUpdateCell: (
    primaryKeys: Record<string, unknown>[],
    column: string,
    newValue: unknown
  ) => Promise<{ success: boolean; error?: string }>;
  insertRow: (rowData: Record<string, unknown>) => Promise<{ success: boolean; inserted?: Record<string, unknown>; error?: string }>;
  insertRows: (rows: Record<string, unknown>[]) => Promise<{ success: boolean; count: number; error?: string }>;

  isInsertModalOpen: boolean;
  insertInitialData: Record<string, unknown> | null;
  openInsertModal: (initialData?: Record<string, unknown>) => void;
  closeInsertModal: () => void;
}

export const useWorkspaceStore = create<WorkspaceState>((set, get) => ({
  tables: [],
  activeTable: null,
  activeTab: 'data',
  viewMode: 'table',
  isConsoleOpen: false,

  isInsertModalOpen: false,
  insertInitialData: null,
  openInsertModal: (initialData) => set({ isInsertModalOpen: true, insertInitialData: initialData || null }),
  closeInsertModal: () => set({ isInsertModalOpen: false, insertInitialData: null }),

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

  loadTables: async (schema) => {
    try {
      const tables = await sqlCompass.getTables(schema);
      set({ tables });
      if (tables.length > 0 && !get().activeTable) {
        get().selectTable(tables[0]);
      }
    } catch (err) {
      console.error('Failed to load tables:', err);
    }
  },

  selectTab: (activeTab) => set({ activeTab }),
  setViewMode: (viewMode) => set({ viewMode }),
  toggleConsole: () => set((state) => ({ isConsoleOpen: !state.isConsoleOpen })),

  selectTable: async (table) => {
    set({
      activeTable: table,
      isLoadingData: true,
      filterParams: {
        table: table.name,
        schema: table.schema,
        where: '',
        select: '*',
        orderBy: '',
        limit: 50,
        offset: 0
      }
    });

    try {
      const [data, structure, indexes, foreignKeys] = await Promise.all([
        sqlCompass.getTableData({
          table: table.name,
          schema: table.schema,
          limit: 50,
          offset: 0
        }),
        sqlCompass.getTableStructure(table.name, table.schema),
        sqlCompass.getIndexes(table.name, table.schema),
        sqlCompass.getForeignKeys(table.name, table.schema)
      ]);

      set({
        tableData: data,
        structure,
        indexes,
        foreignKeys,
        isLoadingData: false
      });
      useTabStore.getState().syncFromStores();
    } catch (err) {
      console.error('Failed to load table details:', err);
      set({ isLoadingData: false });
    }
  },

  updateFilter: (params) => {
    set((state) => ({
      filterParams: { ...state.filterParams, ...params }
    }));
  },

  runFilterQuery: async () => {
    const { activeTable, filterParams } = get();
    if (!activeTable) return;

    set({ isLoadingData: true });
    try {
      const data = await sqlCompass.getTableData({
        ...filterParams,
        table: activeTable.name,
        schema: activeTable.schema
      });
      set({ tableData: data, isLoadingData: false });
    } catch (err) {
      console.error('Failed to run query:', err);
      set({ isLoadingData: false });
    }
  },

  runRawQuery: async (sql: string) => {
    return sqlCompass.query(sql);
  },

  updateCell: async (primaryKey, column, newValue) => {
    const { activeTable } = get();
    if (!activeTable) return { success: false, error: 'No active table' };

    try {
      const res = await sqlCompass.updateRow(
        activeTable.name,
        activeTable.schema,
        primaryKey,
        column,
        newValue
      );
      if (res.success) {
        // Refresh table data
        get().runFilterQuery();
      }
      return res;
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      return { success: false, error: msg };
    }
  },

  deleteRow: async (primaryKey) => {
    const { activeTable } = get();
    if (!activeTable) return { success: false, error: 'No active table' };

    try {
      const res = await sqlCompass.deleteRow(
        activeTable.name,
        activeTable.schema,
        primaryKey
      );
      if (res.success) {
        // Refresh table data
        get().runFilterQuery();
      }
      return res;
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      return { success: false, error: msg };
    }
  },

  deleteRows: async (primaryKeys) => {
    const { activeTable } = get();
    if (!activeTable) return { success: false, error: 'No active table' };

    try {
      for (const pk of primaryKeys) {
        const res = await sqlCompass.deleteRow(
          activeTable.name,
          activeTable.schema,
          pk
        );
        if (!res.success) {
          return res;
        }
      }
      get().runFilterQuery();
      return { success: true };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      return { success: false, error: msg };
    }
  },

  batchUpdateCell: async (primaryKeys, column, newValue) => {
    const { activeTable } = get();
    if (!activeTable) return { success: false, error: 'No active table' };

    try {
      for (const pk of primaryKeys) {
        const res = await sqlCompass.updateRow(
          activeTable.name,
          activeTable.schema,
          pk,
          column,
          newValue
        );
        if (!res.success) {
          return res;
        }
      }
      get().runFilterQuery();
      return { success: true };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      return { success: false, error: msg };
    }
  },

  insertRow: async (rowData) => {
    const { activeTable } = get();
    if (!activeTable) return { success: false, error: 'No active table' };

    try {
      const res = await sqlCompass.insertRow(
        activeTable.name,
        activeTable.schema,
        rowData
      );
      if (res.success) {
        get().runFilterQuery();
      }
      return res;
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      return { success: false, error: msg };
    }
  },

  insertRows: async (rows) => {
    const { activeTable } = get();
    if (!activeTable) return { success: false, count: 0, error: 'No active table' };

    try {
      const res = await sqlCompass.insertRows(
        activeTable.name,
        activeTable.schema,
        rows
      );
      if (res.success) {
        get().runFilterQuery();
      }
      return res;
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      return { success: false, count: 0, error: msg };
    }
  }
}));
