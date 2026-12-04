import type { DataSourceOptions } from 'typeorm';
import { ENTIDADES } from './entities';

/**
 * Conexión a MySQL compartida por la API (app.module.ts) y por la línea de comandos de TypeORM
 * (data-source.ts, para generar y correr migraciones).
 *
 * El esquema se mantiene con migraciones (src/migrations). Al arrancar, la API aplica las que falten
 * (DB_MIGRAR, activo por omisión). DB_SYNC=true vuelve a la sincronización automática de TypeORM:
 * úsalo solo en una base de pruebas desechable, nunca en producción.
 */
export function opcionesBaseDatos(): DataSourceOptions {
  return {
    type: 'mysql',
    host: process.env.DB_HOST ?? 'localhost',
    port: parseInt(process.env.DB_PORT ?? '3306', 10),
    username: process.env.DB_USER ?? 'grabix',
    password: process.env.DB_PASSWORD ?? 'grabix',
    database: process.env.DB_NAME ?? 'grabix',
    entities: ENTIDADES,
    charset: 'utf8mb4',
    timezone: 'Z',
    dateStrings: ['DATE'],
    // .ts con la línea de comandos (ts-node), .js ya compilado; nunca los .d.ts de dist.
    migrations: [
      __dirname +
        '/migrations/*' +
        (__filename.endsWith('.ts') ? '.ts' : '.js'),
    ],
    migrationsTableName: 'migraciones',
    // Cada migración en su propia transacción: si una falla, las anteriores ya quedaron aplicadas.
    migrationsTransactionMode: 'each',
    migrationsRun: process.env.DB_MIGRAR !== 'false',
    synchronize: process.env.DB_SYNC === 'true',
  };
}
