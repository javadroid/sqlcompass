import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import { SavedConnection } from '../../src/types/connection.types';

export class ConnectionStore {
  private filePath: string;

  constructor() {
    let userData = '';
    try {
      // Safe fallback when running in Vite or Electron
      const electron = typeof process !== 'undefined' && process.versions?.['electron'] ? require('electron') : null;
      userData = electron?.app?.getPath ? electron.app.getPath('userData') : '';
    } catch {
      userData = '';
    }

    if (!userData) {
      userData = path.join(os.homedir(), '.sqlcompass');
    }

    if (!fs.existsSync(userData)) {
      try {
        fs.mkdirSync(userData, { recursive: true });
      } catch {
        // ignore
      }
    }

    this.filePath = path.join(userData, 'sqlcompass_connections.json');
  }

  getConnections(): SavedConnection[] {
    try {
      if (!fs.existsSync(this.filePath)) {
        return [];
      }
      const data = fs.readFileSync(this.filePath, 'utf-8');
      const list: SavedConnection[] = JSON.parse(data);

      // Deduplicate by normalized connection string
      const seen = new Set<string>();
      const deduped: SavedConnection[] = [];

      for (const item of list) {
        if (!item || !item.connectionString) continue;
        const norm = item.connectionString.trim().toLowerCase();
        if (!seen.has(norm)) {
          seen.add(norm);
          deduped.push(item);
        }
      }

      // If duplicates were purged from disk, persist the clean list back
      if (deduped.length !== list.length) {
        try {
          fs.writeFileSync(this.filePath, JSON.stringify(deduped, null, 2), 'utf-8');
        } catch {
          // ignore
        }
      }

      return deduped;
    } catch {
      return [];
    }
  }

  saveConnection(conn: SavedConnection): SavedConnection[] {
    let list = this.getConnections();
    const normTarget = (conn.connectionString || '').trim().toLowerCase();

    // Check if entry exists by ID or by matching connectionString
    const existingIndex = list.findIndex(
      (c) => c.id === conn.id || (c.connectionString && c.connectionString.trim().toLowerCase() === normTarget)
    );

    if (existingIndex >= 0) {
      const existing = list[existingIndex];
      const updated: SavedConnection = {
        ...existing,
        ...conn,
        id: existing.id, // keep durable ID
        name: conn.name || existing.name,
        connectionString: conn.connectionString || existing.connectionString,
        tag: conn.tag || existing.tag,
        color: conn.color || existing.color,
        lastConnectedAt: conn.lastConnectedAt || new Date().toISOString()
      };

      // Remove from old position and place at top
      list = list.filter((_, idx) => idx !== existingIndex);
      list.unshift(updated);
    } else {
      list.unshift(conn);
    }

    try {
      fs.writeFileSync(this.filePath, JSON.stringify(list, null, 2), 'utf-8');
    } catch (err) {
      console.error('Failed to save connection to disk:', err);
    }

    return list;
  }

  deleteConnection(id: string): SavedConnection[] {
    let list = this.getConnections();
    list = list.filter((c) => c.id !== id);

    try {
      fs.writeFileSync(this.filePath, JSON.stringify(list, null, 2), 'utf-8');
    } catch (err) {
      console.error('Failed to delete connection:', err);
    }

    return list;
  }
}
