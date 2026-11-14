import { ipcMain } from 'electron';
import { PostgresDriver } from '../drivers/postgres.driver';
import { BaseDriver } from '../drivers/base.driver';
import { parseConnectionString } from '../services/connection-parser';
import { ConnectionStore } from '../services/connection-store';
import { ConnectionConfig, SavedConnection } from '../../src/types/connection.types';
import { QueryFilterParams } from '../../src/types/query.types';

export function registerConnectionIPC() {
  let activeDriver: BaseDriver | null = null;
  const store = new ConnectionStore();

  ipcMain.handle('db:parse-connection-string', (_, uri: string) => {
    return parseConnectionString(uri);
  });

  ipcMain.handle('db:connect', async (_, configInput: string | ConnectionConfig) => {
    try {
      const config = typeof configInput === 'string' ? parseConnectionString(configInput) : configInput;

      if (activeDriver) {
        await activeDriver.disconnect();
      }

      if (config.type === 'postgresql') {
        activeDriver = new PostgresDriver();
      } else {
        // Fallback for Phase 1
        activeDriver = new PostgresDriver();
      }

      await activeDriver.connect(config);
      const test = await activeDriver.testConnection();

      return {
        success: test.success,
        config,
        version: test.version,
        latencyMs: test.latencyMs,
        error: test.error
      };
    } catch (err: unknown) {
      const errorMsg = err instanceof Error ? err.message : String(err);
      return { success: false, error: errorMsg };
    }
  });

  ipcMain.handle('db:disconnect', async () => {
    if (activeDriver) {
      await activeDriver.disconnect();
      activeDriver = null;
    }
    return { success: true };
  });

  ipcMain.handle('db:test', async (_, configInput: string | ConnectionConfig) => {
    try {
      const config = typeof configInput === 'string' ? parseConnectionString(configInput) : configInput;
      const tempDriver = new PostgresDriver();
      await tempDriver.connect(config);
      const res = await tempDriver.testConnection();
      await tempDriver.disconnect();
      return res;
    } catch (err: unknown) {
      const errorMsg = err instanceof Error ? err.message : String(err);
      return { success: false, latencyMs: 0, error: errorMsg };
    }
  });

  ipcMain.handle('db:query', async (_, sql: string, params: unknown[] = []) => {
    if (!activeDriver) {
      throw new Error('Database is not connected');
    }
    return activeDriver.executeQuery(sql, params);
  });

  ipcMain.handle('db:get-databases', async () => {
    if (!activeDriver) return [];
    return activeDriver.getDatabases();
  });

  ipcMain.handle('db:get-schemas', async () => {
    if (!activeDriver) return [];
    return activeDriver.getSchemas();
  });

  ipcMain.handle('db:get-tables', async (_, schema: string) => {
    if (!activeDriver) return [];
    return activeDriver.getTables(schema);
  });

  ipcMain.handle('db:get-table-data', async (_, params: QueryFilterParams) => {
    if (!activeDriver) throw new Error('Database is not connected');
    return activeDriver.getTableData(params);
  });

  ipcMain.handle('db:get-table-structure', async (_, table: string, schema: string) => {
    if (!activeDriver) return [];
    return activeDriver.getTableStructure(table, schema);
  });

  ipcMain.handle('db:get-indexes', async (_, table: string, schema: string) => {
    if (!activeDriver) return [];
    return activeDriver.getIndexes(table, schema);
  });

  ipcMain.handle('db:get-foreign-keys', async (_, table: string, schema: string) => {
    if (!activeDriver) return [];
    return activeDriver.getForeignKeys(table, schema);
  });

  ipcMain.handle(
    'db:update-row',
    async (
      _,
      table: string,
      schema: string,
      primaryKey: Record<string, unknown>,
      column: string,
      newValue: unknown
    ) => {
      if (!activeDriver) throw new Error('Database is not connected');
      return activeDriver.updateRow(table, schema, primaryKey, column, newValue);
    }
  );

  ipcMain.handle(
    'db:delete-row',
    async (_, table: string, schema: string, primaryKey: Record<string, unknown>) => {
      if (!activeDriver) throw new Error('Database is not connected');
      return activeDriver.deleteRow(table, schema, primaryKey);
    }
  );

  ipcMain.handle(
    'db:insert-row',
    async (_, table: string, schema: string, rowData: Record<string, unknown>) => {
      if (!activeDriver) throw new Error('Database is not connected');
      return activeDriver.insertRow(table, schema, rowData);
    }
  );

  ipcMain.handle(
    'db:insert-rows',
    async (_, table: string, schema: string, rows: Record<string, unknown>[]) => {
      if (!activeDriver) throw new Error('Database is not connected');
      return activeDriver.insertRows(table, schema, rows);
    }
  );

  // Saved Connections
  ipcMain.handle('db:list-saved', () => {
    return store.getConnections();
  });

  ipcMain.handle('db:save-connection', (_, conn: SavedConnection) => {
    return store.saveConnection(conn);
  });

  ipcMain.handle('db:delete-connection', (_, id: string) => {
    return store.deleteConnection(id);
  });
}
