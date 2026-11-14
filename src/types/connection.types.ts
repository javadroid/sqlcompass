export type DatabaseType = 'postgresql' | 'mysql' | 'sqlite';

export type EnvironmentTag = 'production' | 'staging' | 'development' | 'testing' | 'other';

export interface ConnectionConfig {
  connectionString: string;
  type: DatabaseType;
  host?: string;
  port?: number;
  user?: string;
  password?: string;
  database?: string;
  ssl?: boolean | 'require' | 'allow' | 'prefer' | 'disable';
}

export interface SavedConnection {
  id: string;
  name: string;
  connectionString: string;
  type: DatabaseType;
  tag?: EnvironmentTag;
  color?: string;
  isFavorite?: boolean;
  lastConnectedAt?: string;
}

export interface ConnectionStatus {
  isConnected: boolean;
  activeConnection?: SavedConnection;
  serverVersion?: string;
  latencyMs?: number;
  error?: string;
}
