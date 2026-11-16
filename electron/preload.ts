import { contextBridge, ipcRenderer } from 'electron';
import type { ConnectionConfig, SavedConnection } from '../src/types/connection.types';
import type { QueryFilterParams } from '../src/types/query.types';
import type { TransferConfig, TransferProgress } from '../src/types/transfer.types';

console.log('[SQLCompass Preload] Loading preload script in process:', process.type);

const api = {
  parseConnectionString: (uri: string) => ipcRenderer.invoke('db:parse-connection-string', uri),
  setActiveTab: (tabId: string) => ipcRenderer.invoke('db:set-active-tab', tabId),
  connect: (config: string | ConnectionConfig, tabId?: string) => ipcRenderer.invoke('db:connect', config, tabId),
  disconnect: (tabId?: string) => ipcRenderer.invoke('db:disconnect', tabId),
  testConnection: (config: string | ConnectionConfig) => ipcRenderer.invoke('db:test', config),
  query: (sql: string, params?: unknown[], tabId?: string) => ipcRenderer.invoke('db:query', sql, params, tabId),
  
  getDatabases: (tabId?: string) => ipcRenderer.invoke('db:get-databases', tabId),
  getSchemas: (tabId?: string) => ipcRenderer.invoke('db:get-schemas', tabId),
  getTables: (schema: string, tabId?: string) => ipcRenderer.invoke('db:get-tables', schema, tabId),
  getTableData: (params: QueryFilterParams, tabId?: string) => ipcRenderer.invoke('db:get-table-data', params, tabId),
  getTableStructure: (table: string, schema: string, tabId?: string) => ipcRenderer.invoke('db:get-table-structure', table, schema, tabId),
  getIndexes: (table: string, schema: string, tabId?: string) => ipcRenderer.invoke('db:get-indexes', table, schema, tabId),
  getForeignKeys: (table: string, schema: string, tabId?: string) => ipcRenderer.invoke('db:get-foreign-keys', table, schema, tabId),
  updateRow: (
    table: string,
    schema: string,
    primaryKey: Record<string, unknown>,
    column: string,
    newValue: unknown,
    tabId?: string
  ) => ipcRenderer.invoke('db:update-row', table, schema, primaryKey, column, newValue, tabId),
  deleteRow: (table: string, schema: string, primaryKey: Record<string, unknown>, tabId?: string) =>
    ipcRenderer.invoke('db:delete-row', table, schema, primaryKey, tabId),
  insertRow: (table: string, schema: string, rowData: Record<string, unknown>, tabId?: string) =>
    ipcRenderer.invoke('db:insert-row', table, schema, rowData, tabId),
  insertRows: (table: string, schema: string, rows: Record<string, unknown>[], tabId?: string) =>
    ipcRenderer.invoke('db:insert-rows', table, schema, rows, tabId),

  listSavedConnections: () => ipcRenderer.invoke('db:list-saved'),
  saveConnection: (conn: SavedConnection) => ipcRenderer.invoke('db:save-connection', conn),
  deleteConnection: (id: string) => ipcRenderer.invoke('db:delete-connection', id),

  executeTransfer: (config: TransferConfig) => ipcRenderer.invoke('transfer:execute', config),
  onTransferProgress: (callback: (progress: TransferProgress) => void) => {
    const subscription = (_: unknown, progress: TransferProgress) => callback(progress);
    ipcRenderer.on('transfer:progress', subscription);
    return () => {
      ipcRenderer.removeListener('transfer:progress', subscription);
    };
  }
};

contextBridge.exposeInMainWorld('sqlCompass', api);

export type SqlCompassAPI = typeof api;
