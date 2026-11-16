import { ipcMain } from 'electron';
import { PostgresDriver } from '../drivers/postgres.driver';
import { BaseDriver } from '../drivers/base.driver';
import { parseConnectionString } from '../services/connection-parser';
import { ConnectionStore } from '../services/connection-store';
import { ConnectionConfig, SavedConnection } from '../../src/types/connection.types';
import { QueryFilterParams } from '../../src/types/query.types';

export function registerConnectionIPC() {
  const drivers = new Map<string, BaseDriver>();
  let activeTabId = 'default';
  const store = new ConnectionStore();

  const getDriver = (tabId?: string): BaseDriver | null => {
    if (tabId && drivers.has(tabId)) {
      return drivers.get(tabId)!;
    }
    return drivers.get(activeTabId) || null;
  };

  ipcMain.handle('db:parse-connection-string', (_, uri: string) => {
    return parseConnectionString(uri);
  });

  ipcMain.handle('db:set-active-tab', (_, tabId: string) => {
    if (tabId) {
      activeTabId = tabId;
    }
    return { success: true, activeTabId };
  });

  ipcMain.handle('db:connect', async (_, configInput: string | ConnectionConfig, tabId?: string) => {
    try {
      const config = typeof configInput === 'string' ? parseConnectionString(configInput) : configInput;
      const targetTabId = tabId || activeTabId || 'default';

      // Disconnect existing driver for this tab if already open
      const existing = drivers.get(targetTabId);
      if (existing) {
        await existing.disconnect().catch(() => {});
        drivers.delete(targetTabId);
      }

      const driver = new PostgresDriver();
      await driver.connect(config);
      const test = await driver.testConnection();

      drivers.set(targetTabId, driver);
      activeTabId = targetTabId;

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

  ipcMain.handle('db:disconnect', async (_, tabId?: string) => {
    const targetTabId = tabId || activeTabId;
    const driver = drivers.get(targetTabId);
    if (driver) {
      await driver.disconnect().catch(() => {});
      drivers.delete(targetTabId);
    }
    return { success: true };
  });

  ipcMain.handle('db:test', async (_, configInput: string | ConnectionConfig) => {
    try {
      const config = typeof configInput === 'string' ? parseConnectionString(configInput) : configInput;
      const tempDriver = new PostgresDriver();
      await tempDriver.connect(config);
      const res = await tempDriver.testConnection();
      await tempDriver.disconnect().catch(() => {});
      return res;
    } catch (err: unknown) {
      const errorMsg = err instanceof Error ? err.message : String(err);
      return { success: false, latencyMs: 0, error: errorMsg };
    }
  });

  ipcMain.handle('db:query', async (_, sql: string, params: unknown[] = [], tabId?: string) => {
    const driver = getDriver(tabId);
    if (!driver) {
      throw new Error('Database is not connected');
    }
    return driver.executeQuery(sql, params);
  });

  ipcMain.handle('db:get-databases', async (_, tabId?: string) => {
    const driver = getDriver(tabId);
    if (!driver) return [];
    return driver.getDatabases();
  });

  ipcMain.handle('db:get-schemas', async (_, tabId?: string) => {
    const driver = getDriver(tabId);
    if (!driver) return [];
    return driver.getSchemas();
  });

  ipcMain.handle('db:get-tables', async (_, schema: string, tabId?: string) => {
    const driver = getDriver(tabId);
    if (!driver) return [];
    return driver.getTables(schema);
  });

  ipcMain.handle('db:get-table-data', async (_, params: QueryFilterParams, tabId?: string) => {
    const driver = getDriver(tabId);
    if (!driver) throw new Error('Database is not connected');
    return driver.getTableData(params);
  });

  ipcMain.handle('db:get-table-structure', async (_, table: string, schema: string, tabId?: string) => {
    const driver = getDriver(tabId);
    if (!driver) return [];
    return driver.getTableStructure(table, schema);
  });

  ipcMain.handle('db:get-indexes', async (_, table: string, schema: string, tabId?: string) => {
    const driver = getDriver(tabId);
    if (!driver) return [];
    return driver.getIndexes(table, schema);
  });

  ipcMain.handle('db:get-foreign-keys', async (_, table: string, schema: string, tabId?: string) => {
    const driver = getDriver(tabId);
    if (!driver) return [];
    return driver.getForeignKeys(table, schema);
  });

  ipcMain.handle(
    'db:update-row',
    async (
      _,
      table: string,
      schema: string,
      primaryKey: Record<string, unknown>,
      column: string,
      newValue: unknown,
      tabId?: string
    ) => {
      const driver = getDriver(tabId);
      if (!driver) throw new Error('Database is not connected');
      return driver.updateRow(table, schema, primaryKey, column, newValue);
    }
  );

  ipcMain.handle(
    'db:delete-row',
    async (_, table: string, schema: string, primaryKey: Record<string, unknown>, tabId?: string) => {
      const driver = getDriver(tabId);
      if (!driver) throw new Error('Database is not connected');
      return driver.deleteRow(table, schema, primaryKey);
    }
  );

  ipcMain.handle(
    'db:insert-row',
    async (_, table: string, schema: string, rowData: Record<string, unknown>, tabId?: string) => {
      const driver = getDriver(tabId);
      if (!driver) throw new Error('Database is not connected');
      return driver.insertRow(table, schema, rowData);
    }
  );

  ipcMain.handle(
    'db:insert-rows',
    async (_, table: string, schema: string, rows: Record<string, unknown>[], tabId?: string) => {
      const driver = getDriver(tabId);
      if (!driver) throw new Error('Database is not connected');
      return driver.insertRows(table, schema, rows);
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
