declare module 'express-mysql-session' {
  import expressSession = require('express-session');
  import type { Connection, Pool, PoolOptions } from 'mysql2';

  function MySQLStore(session: typeof expressSession): typeof MySQLStoreClass;

  namespace MySQLStore {
    interface Options extends Pick<PoolOptions, 'waitForConnections' | 'connectionLimit' | 'maxIdle' | 'idleTimeout' | 'queueLimit'> {
      host?: string;
      port?: number;
      user?: string;
      password?: string;
      database?: string;
      clearExpired?: boolean;
      checkExpirationInterval?: number;
      expiration?: number;
      createDatabaseTable?: boolean;
      endConnectionOnClose?: boolean;
      disableTouch?: boolean;
      charset?: string;
      schema?: Partial<Schema>;
    }

    interface Schema {
      tableName: string;
      columnNames: Partial<ColumnNames>;
    }

    interface ColumnNames {
      session_id: string;
      expires: string;
      data: string;
    }
  }

  class MySQLStoreClass extends expressSession.Store {
    constructor(options?: MySQLStore.Options, connection?: Connection | Pool);
    onReady(): Promise<void>;
    close(callback: () => void): void;
    close(): Promise<void>;
  }

  export = MySQLStore;
}
