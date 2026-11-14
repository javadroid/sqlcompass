import { contextBridge, ipcRenderer } from 'electron';
import type { ConnectionConfig, SavedConnection } from '../src/types/connection.types';
import type { QueryFilterParams } from '../src/types/query.types';
import type { TransferConfig, TransferProgress } from '../src/types/transfer.types';

console.log('[SQLCompass Preload] Loading preload script in process:', process.type);

const api = {
  parseConnectionString: (uri: string) => ipcRenderer.invoke('db:parse-connection-string', uri),
  connect: (config: string | ConnectionConfig) => ipcRenderer.invoke('db:connect', config),
  disconnect: () => ipcRenderer.invoke('db:disconnect'),
  testConnection: (config: string | ConnectionConfig) => ipcRenderer.invoke('db:test', config),
  query: (sql: string, params?: unknown[]) => ipcRenderer.invoke('db:query', sql, params),
  
  getDatabases: () => ipcRenderer.invoke('db:get-databases'),
  getSchemas: () => ipcRenderer.invoke('db:get-schemas'),
  getTables: (schema: string) => ipcRenderer.invoke('db:get-tables', schema),
  getTableData: (params: QueryFilterParams) => ipcRenderer.invoke('db:get-table-data', params),
  getTableStructure: (table: string, schema: string) => ipcRenderer.invoke('db:get-table-structure', table, schema),
  getIndexes: (table: string, schema: string) => ipcRenderer.invoke('db:get-indexes', table, schema),
  getForeignKeys: (table: string, schema: string) => ipcRenderer.invoke('db:get-foreign-keys', table, schema),
  updateRow: (
    table: string,
    schema: string,
    primaryKey: Record<string, unknown>,
    column: string,
    newValue: unknown
  ) => ipcRenderer.invoke('db:update-row', table, schema, primaryKey, column, newValue),
  deleteRow: (table: string, schema: string, primaryKey: Record<string, unknown>) =>
    ipcRenderer.invoke('db:delete-row', table, schema, primaryKey),
  insertRow: (table: string, schema: string, rowData: Record<string, unknown>) =>
    ipcRenderer.invoke('db:insert-row', table, schema, rowData),
  insertRows: (table: string, schema: string, rows: Record<string, unknown>[]) =>
    ipcRenderer.invoke('db:insert-rows', table, schema, rows),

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
