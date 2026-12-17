import 'reflect-metadata';
import { DataSource } from 'typeorm';
import { opcionesBaseDatos } from './base-datos';

/** Para la línea de comandos de TypeORM (npm run migracion:*). Lee las mismas variables DB_* que la API. */
export default new DataSource({
  ...opcionesBaseDatos(),
  migrationsRun: false,
  synchronize: false,
});
