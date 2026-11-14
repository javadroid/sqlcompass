import { ConnectionConfig, DatabaseType } from '../../src/types/connection.types';
import { parse as parsePg } from 'pg-connection-string';

export function parseConnectionString(input: string): ConnectionConfig {
  const trimmed = input.trim().replace(/^(postgresql|postgres):\/{3,}/, '$1://');

  // SQLite Detection
  if (
    trimmed.startsWith('sqlite://') ||
    trimmed.startsWith('file:') ||
    trimmed.endsWith('.db') ||
    trimmed.endsWith('.sqlite') ||
    trimmed.endsWith('.sqlite3')
  ) {
    const filePath = trimmed.replace(/^sqlite:\/\//, '');
    return {
      connectionString: trimmed,
      type: 'sqlite',
      database: filePath
    };
  }

  // MySQL Detection
  if (trimmed.startsWith('mysql://')) {
    try {
      const url = new URL(trimmed);
      return {
        connectionString: trimmed,
        type: 'mysql',
        host: url.hostname || 'localhost',
        port: url.port ? parseInt(url.port, 10) : 3306,
        user: decodeURIComponent(url.username || 'root'),
        password: decodeURIComponent(url.password || ''),
        database: url.pathname.replace(/^\//, '') || 'mysql'
      };
    } catch {
      return {
        connectionString: trimmed,
        type: 'mysql',
        host: 'localhost',
        port: 3306
      };
    }
  }

  // PostgreSQL Detection (Default)
  let type: DatabaseType = 'postgresql';
  try {
    const parsed = parsePg(trimmed);
    return {
      connectionString: trimmed,
      type,
      host: parsed.host || 'localhost',
      port: parsed.port ? parseInt(parsed.port, 10) : 5432,
      user: parsed.user || 'postgres',
      password: parsed.password || '',
      database: parsed.database || 'postgres',
      ssl: parsed.ssl ? 'require' : 'disable'
    };
  } catch {
    return {
      connectionString: trimmed,
      type: 'postgresql',
      host: 'localhost',
      port: 5432,
      database: 'postgres'
    };
  }
}
