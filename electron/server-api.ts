import type { IncomingMessage, ServerResponse } from 'http';
import { PostgresDriver } from './drivers/postgres.driver';
import { BaseDriver } from './drivers/base.driver';
import { parseConnectionString } from './services/connection-parser';
import { ConnectionStore } from './services/connection-store';

const drivers = new Map<string, BaseDriver>();
let activeTabId = 'default';
const store = new ConnectionStore();

function getDriver(tabId?: string): BaseDriver | null {
  if (tabId && drivers.has(tabId)) {
    return drivers.get(tabId)!;
  }
  return drivers.get(activeTabId) || null;
}

export async function handleHttpApi(req: IncomingMessage, res: ServerResponse): Promise<boolean> {
  const url = req.url || '';
  if (!url.startsWith('/api/db/')) {
    return false;
  }

  const action = url.replace('/api/db/', '').split('?')[0];

  let body = '';
  req.on('data', (chunk) => {
    body += chunk;
  });

  await new Promise((resolve) => req.on('end', resolve));

  let parsedBody: unknown[] = [];
  try {
    if (body) {
      parsedBody = JSON.parse(body);
    }
  } catch {
    parsedBody = [];
  }

  res.setHeader('Content-Type', 'application/json');

  try {
    switch (action) {
      case 'parseConnectionString': {
        const uri = String(parsedBody[0] || '');
        const config = parseConnectionString(uri);
        res.end(JSON.stringify(config));
        return true;
      }

      case 'setActiveTab': {
        const tabId = String(parsedBody[0] || 'default');
        activeTabId = tabId;
        res.end(JSON.stringify({ success: true, activeTabId }));
        return true;
      }

      case 'testConnection': {
        const input = parsedBody[0] as string;
        const config = typeof input === 'string' ? parseConnectionString(input) : input;
        const temp = new PostgresDriver();
        await temp.connect(config);
        const testRes = await temp.testConnection();
        await temp.disconnect().catch(() => {});
        res.end(JSON.stringify(testRes));
        return true;
      }

      case 'connect': {
        const input = parsedBody[0] as string;
        const config = typeof input === 'string' ? parseConnectionString(input) : input;
        const tabId = (parsedBody[1] as string) || activeTabId || 'default';

        const existing = drivers.get(tabId);
        if (existing) {
          await existing.disconnect().catch(() => {});
          drivers.delete(tabId);
        }

        const newDriver = new PostgresDriver();
        await newDriver.connect(config);
        const testRes = await newDriver.testConnection();

        drivers.set(tabId, newDriver);
        activeTabId = tabId;

        res.end(
          JSON.stringify({
            success: testRes.success,
            config,
            version: testRes.version,
            latencyMs: testRes.latencyMs,
            error: testRes.error
          })
        );
        return true;
      }

      case 'disconnect': {
        const tabId = (parsedBody[0] as string) || activeTabId;
        const driver = drivers.get(tabId);
        if (driver) {
          await driver.disconnect().catch(() => {});
          drivers.delete(tabId);
        }
        res.end(JSON.stringify({ success: true }));
        return true;
      }

      case 'query': {
        const tabId = (parsedBody[2] as string) || undefined;
        const driver = getDriver(tabId);
        if (!driver) throw new Error('Database is not connected');
        const sql = String(parsedBody[0] || '');
        const params = (parsedBody[1] as unknown[]) || [];
        const result = await driver.executeQuery(sql, params);
        res.end(JSON.stringify(result));
        return true;
      }

      case 'getDatabases': {
        const tabId = (parsedBody[0] as string) || undefined;
        const driver = getDriver(tabId);
        if (!driver) {
          res.end(JSON.stringify([]));
          return true;
        }
        const dbs = await driver.getDatabases();
        res.end(JSON.stringify(dbs));
        return true;
      }

      case 'getSchemas': {
        const tabId = (parsedBody[0] as string) || undefined;
        const driver = getDriver(tabId);
        if (!driver) {
          res.end(JSON.stringify([]));
          return true;
        }
        const schemas = await driver.getSchemas();
        res.end(JSON.stringify(schemas));
        return true;
      }

      case 'getTables': {
        const schema = String(parsedBody[0] || 'public');
        const tabId = (parsedBody[1] as string) || undefined;
        const driver = getDriver(tabId);
        if (!driver) {
          res.end(JSON.stringify([]));
          return true;
        }
        const tables = await driver.getTables(schema);
        res.end(JSON.stringify(tables));
        return true;
      }

      case 'getTableData': {
        const params = parsedBody[0] as any;
        const tabId = (parsedBody[1] as string) || undefined;
        const driver = getDriver(tabId);
        if (!driver) throw new Error('Database is not connected');
        const data = await driver.getTableData(params);
        res.end(JSON.stringify(data));
        return true;
      }

      case 'getTableStructure': {
        const table = String(parsedBody[0]);
        const schema = String(parsedBody[1] || 'public');
        const tabId = (parsedBody[2] as string) || undefined;
        const driver = getDriver(tabId);
        if (!driver) {
          res.end(JSON.stringify([]));
          return true;
        }
        const structure = await driver.getTableStructure(table, schema);
        res.end(JSON.stringify(structure));
        return true;
      }

      case 'getIndexes': {
        const table = String(parsedBody[0]);
        const schema = String(parsedBody[1] || 'public');
        const tabId = (parsedBody[2] as string) || undefined;
        const driver = getDriver(tabId);
        if (!driver) {
          res.end(JSON.stringify([]));
          return true;
        }
        const indexes = await driver.getIndexes(table, schema);
        res.end(JSON.stringify(indexes));
        return true;
      }

      case 'getForeignKeys': {
        const table = String(parsedBody[0]);
        const schema = String(parsedBody[1] || 'public');
        const tabId = (parsedBody[2] as string) || undefined;
        const driver = getDriver(tabId);
        if (!driver) {
          res.end(JSON.stringify([]));
          return true;
        }
        const fks = await driver.getForeignKeys(table, schema);
        res.end(JSON.stringify(fks));
        return true;
      }

      case 'updateRow': {
        const table = String(parsedBody[0]);
        const schema = String(parsedBody[1] || 'public');
        const primaryKey = (parsedBody[2] as Record<string, unknown>) || {};
        const column = String(parsedBody[3]);
        const newValue = parsedBody[4];
        const tabId = (parsedBody[5] as string) || undefined;
        const driver = getDriver(tabId);
        if (!driver) throw new Error('Database is not connected');
        const result = await driver.updateRow(table, schema, primaryKey, column, newValue);
        res.end(JSON.stringify(result));
        return true;
      }

      case 'deleteRow': {
        const table = String(parsedBody[0]);
        const schema = String(parsedBody[1] || 'public');
        const primaryKey = (parsedBody[2] as Record<string, unknown>) || {};
        const tabId = (parsedBody[3] as string) || undefined;
        const driver = getDriver(tabId);
        if (!driver) throw new Error('Database is not connected');
        const result = await driver.deleteRow(table, schema, primaryKey);
        res.end(JSON.stringify(result));
        return true;
      }

      case 'insertRow': {
        const table = String(parsedBody[0]);
        const schema = String(parsedBody[1] || 'public');
        const rowData = (parsedBody[2] as Record<string, unknown>) || {};
        const tabId = (parsedBody[3] as string) || undefined;
        const driver = getDriver(tabId);
        if (!driver) throw new Error('Database is not connected');
        const result = await driver.insertRow(table, schema, rowData);
        res.end(JSON.stringify(result));
        return true;
      }

      case 'insertRows': {
        const table = String(parsedBody[0]);
        const schema = String(parsedBody[1] || 'public');
        const rows = (parsedBody[2] as Record<string, unknown>[]) || [];
        const tabId = (parsedBody[3] as string) || undefined;
        const driver = getDriver(tabId);
        if (!driver) throw new Error('Database is not connected');
        const result = await driver.insertRows(table, schema, rows);
        res.end(JSON.stringify(result));
        return true;
      }

      case 'listSavedConnections': {
        const list = store.getConnections();
        res.end(JSON.stringify(list));
        return true;
      }

      case 'saveConnection': {
        const conn = parsedBody[0] as any;
        const updated = store.saveConnection(conn);
        res.end(JSON.stringify(updated));
        return true;
      }

      case 'deleteConnection': {
        const id = String(parsedBody[0]);
        const updated = store.deleteConnection(id);
        res.end(JSON.stringify(updated));
        return true;
      }

      default:
        res.statusCode = 404;
        res.end(JSON.stringify({ error: `Unknown action: ${action}` }));
        return true;
    }
  } catch (err: unknown) {
    res.statusCode = 500;
    const msg = err instanceof Error ? err.message : String(err);
    res.end(JSON.stringify({ error: msg }));
    return true;
  }
}
