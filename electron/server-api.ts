import type { IncomingMessage, ServerResponse } from 'http';
import { PostgresDriver } from './drivers/postgres.driver';
import { BaseDriver } from './drivers/base.driver';
import { parseConnectionString } from './services/connection-parser';
import { ConnectionStore } from './services/connection-store';

let activeDriver: BaseDriver | null = null;
const store = new ConnectionStore();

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

      case 'testConnection': {
        const input = parsedBody[0] as string;
        const config = typeof input === 'string' ? parseConnectionString(input) : input;
        const temp = new PostgresDriver();
        await temp.connect(config);
        const testRes = await temp.testConnection();
        await temp.disconnect();
        res.end(JSON.stringify(testRes));
        return true;
      }

      case 'connect': {
        const input = parsedBody[0] as string;
        const config = typeof input === 'string' ? parseConnectionString(input) : input;
        if (activeDriver) {
          await activeDriver.disconnect();
        }
        activeDriver = new PostgresDriver();
        await activeDriver.connect(config);
        const testRes = await activeDriver.testConnection();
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
        if (activeDriver) {
          await activeDriver.disconnect();
          activeDriver = null;
        }
        res.end(JSON.stringify({ success: true }));
        return true;
      }

      case 'query': {
        if (!activeDriver) throw new Error('Database is not connected');
        const sql = String(parsedBody[0] || '');
        const params = (parsedBody[1] as unknown[]) || [];
        const result = await activeDriver.executeQuery(sql, params);
        res.end(JSON.stringify(result));
        return true;
      }

      case 'getDatabases': {
        if (!activeDriver) {
          res.end(JSON.stringify([]));
          return true;
        }
        const dbs = await activeDriver.getDatabases();
        res.end(JSON.stringify(dbs));
        return true;
      }

      case 'getSchemas': {
        if (!activeDriver) {
          res.end(JSON.stringify([]));
          return true;
        }
        const schemas = await activeDriver.getSchemas();
        res.end(JSON.stringify(schemas));
        return true;
      }

      case 'getTables': {
        if (!activeDriver) {
          res.end(JSON.stringify([]));
          return true;
        }
        const schema = String(parsedBody[0] || 'public');
        const tables = await activeDriver.getTables(schema);
        res.end(JSON.stringify(tables));
        return true;
      }

      case 'getTableData': {
        if (!activeDriver) throw new Error('Database is not connected');
        const params = parsedBody[0] as any;
        const data = await activeDriver.getTableData(params);
        res.end(JSON.stringify(data));
        return true;
      }

      case 'getTableStructure': {
        if (!activeDriver) {
          res.end(JSON.stringify([]));
          return true;
        }
        const table = String(parsedBody[0]);
        const schema = String(parsedBody[1] || 'public');
        const structure = await activeDriver.getTableStructure(table, schema);
        res.end(JSON.stringify(structure));
        return true;
      }

      case 'getIndexes': {
        if (!activeDriver) {
          res.end(JSON.stringify([]));
          return true;
        }
        const table = String(parsedBody[0]);
        const schema = String(parsedBody[1] || 'public');
        const indexes = await activeDriver.getIndexes(table, schema);
        res.end(JSON.stringify(indexes));
        return true;
      }

      case 'getForeignKeys': {
        if (!activeDriver) {
          res.end(JSON.stringify([]));
          return true;
        }
        const table = String(parsedBody[0]);
        const schema = String(parsedBody[1] || 'public');
        const fks = await activeDriver.getForeignKeys(table, schema);
        res.end(JSON.stringify(fks));
        return true;
      }

      case 'updateRow': {
        if (!activeDriver) throw new Error('Database is not connected');
        const table = String(parsedBody[0]);
        const schema = String(parsedBody[1] || 'public');
        const primaryKey = (parsedBody[2] as Record<string, unknown>) || {};
        const column = String(parsedBody[3]);
        const newValue = parsedBody[4];
        const result = await activeDriver.updateRow(table, schema, primaryKey, column, newValue);
        res.end(JSON.stringify(result));
        return true;
      }

      case 'deleteRow': {
        if (!activeDriver) throw new Error('Database is not connected');
        const table = String(parsedBody[0]);
        const schema = String(parsedBody[1] || 'public');
        const primaryKey = (parsedBody[2] as Record<string, unknown>) || {};
        const result = await activeDriver.deleteRow(table, schema, primaryKey);
        res.end(JSON.stringify(result));
        return true;
      }

      case 'insertRow': {
        if (!activeDriver) throw new Error('Database is not connected');
        const table = String(parsedBody[0]);
        const schema = String(parsedBody[1] || 'public');
        const rowData = (parsedBody[2] as Record<string, unknown>) || {};
        const result = await activeDriver.insertRow(table, schema, rowData);
        res.end(JSON.stringify(result));
        return true;
      }

      case 'insertRows': {
        if (!activeDriver) throw new Error('Database is not connected');
        const table = String(parsedBody[0]);
        const schema = String(parsedBody[1] || 'public');
        const rows = (parsedBody[2] as Record<string, unknown>[]) || [];
        const result = await activeDriver.insertRows(table, schema, rows);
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
