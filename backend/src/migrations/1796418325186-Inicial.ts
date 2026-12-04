import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Esquema base de Grabix: todas las tablas tal como estaban cuando se dejó de usar DB_SYNC
 * (main 1c8fdcb, diciembre 2026).
 *
 * Producción y las bases locales que ya existían se crearon con la sincronización automática de TypeORM
 * y ya tienen este esquema. En ellas esta migración NO toca nada: solo queda anotada como aplicada.
 * En una base vacía (instalación nueva) crea todo desde cero.
 */
const TABLAS = [
  'talleres',
  'sucursales',
  'usuarios',
  'tokens_cuenta',
  'dispositivos_recordados',
  'correos_log',
  'productos',
  'producto_componentes',
  'existencias',
  'movimientos_inventario',
  'clientes',
  'promociones',
  'cotizaciones',
  'cotizacion_items',
  'ventas',
  'venta_items',
  'maquinas',
  'pagos',
  'compras',
  'compra_items',
  'folios',
  'bitacora',
  'asistente_uso',
  'cotizador_uso',
  'herramienta_uso',
  'disenos_caja',
  'caja_turnos',
  'caja_movimientos',
  'fotos',
  'super_admins',
  'inicios_sesion',
  'admin_bitacora',
  'disenos',
  'comprobantes',
  'cotizacion_imagenes',
  'pagos_suscripcion',
];

export class Inicial1796418325186 implements MigrationInterface {
  name = 'Inicial1796418325186';

  public async up(queryRunner: QueryRunner): Promise<void> {
    const filas = (await queryRunner.query(
      `SELECT TABLE_NAME AS nombre FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_TYPE = 'BASE TABLE'`,
    )) as { nombre: string }[];
    const existentes = new Set(filas.map((f) => f.nombre));
    const presentes = TABLAS.filter((t) => existentes.has(t));
    if (presentes.length === TABLAS.length) {
      // Base creada antes con DB_SYNC: ya tiene el esquema completo, no se toca.
      return;
    }
    if (presentes.length > 0) {
      const faltan = TABLAS.filter((t) => !existentes.has(t));
      throw new Error(
        `La base ya tiene ${presentes.length} de ${TABLAS.length} tablas de Grabix (faltan: ${faltan.join(', ')}). ` +
          'No se aplica el esquema base para no dañar los datos. Arranca una vez con DB_SYNC=true para completarla o revisa la base a mano.',
      );
    }
    await queryRunner.query(
      `CREATE TABLE \`talleres\` (\`id\` int NOT NULL AUTO_INCREMENT, \`nombre\` varchar(120) NOT NULL, \`telefono\` varchar(40) NOT NULL DEFAULT '', \`email\` varchar(120) NOT NULL DEFAULT '', \`direccion\` varchar(255) NOT NULL DEFAULT '', \`moneda\` varchar(8) NOT NULL DEFAULT '$', \`lada\` varchar(4) NOT NULL DEFAULT '52', \`tarifaMinuto\` decimal(14,2) NOT NULL DEFAULT '0.00', \`margenObjetivo\` int NOT NULL DEFAULT '60', \`vigenciaDias\` int NOT NULL DEFAULT '15', \`notasCotizacion\` text NULL, \`plan\` varchar(20) NOT NULL DEFAULT 'prueba', \`estadoSuscripcion\` enum ('prueba', 'activa', 'vencida', 'cancelada') NOT NULL DEFAULT 'prueba', \`pruebaHasta\` date NULL, \`pagadoHasta\` date NULL, \`rfc\` varchar(13) NOT NULL DEFAULT '', \`razonSocial\` varchar(200) NOT NULL DEFAULT '', \`regimenFiscal\` varchar(3) NOT NULL DEFAULT '', \`cpFiscal\` varchar(5) NOT NULL DEFAULT '', \`correoFacturas\` varchar(120) NOT NULL DEFAULT '', \`avisoPrueba\` varchar(40) NOT NULL DEFAULT '', \`eliminarEn\` date NULL, \`bloqueado\` tinyint NOT NULL DEFAULT 0, \`creadoEn\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`,
    );
    await queryRunner.query(
      `CREATE TABLE \`sucursales\` (\`id\` int NOT NULL AUTO_INCREMENT, \`tallerId\` int NOT NULL, \`nombre\` varchar(120) NOT NULL, \`direccion\` varchar(255) NOT NULL DEFAULT '', \`telefono\` varchar(40) NOT NULL DEFAULT '', \`activa\` tinyint NOT NULL DEFAULT 1, \`banco\` varchar(80) NOT NULL DEFAULT '', \`titular\` varchar(120) NOT NULL DEFAULT '', \`clabe\` varchar(20) NOT NULL DEFAULT '', \`cuenta\` varchar(30) NOT NULL DEFAULT '', \`tarjeta\` varchar(25) NOT NULL DEFAULT '', \`indicacionesPago\` text NULL, \`anticipoPct\` int NOT NULL DEFAULT '0', \`condiciones\` text NULL, \`logo\` varchar(60) NULL, INDEX \`IDX_af21a4422420a58a6e69a4856c\` (\`tallerId\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`,
    );
    await queryRunner.query(
      `CREATE TABLE \`usuarios\` (\`id\` int NOT NULL AUTO_INCREMENT, \`tallerId\` int NOT NULL, \`nombre\` varchar(120) NOT NULL, \`email\` varchar(160) NOT NULL, \`passwordHash\` varchar(100) NOT NULL, \`rol\` enum ('dueno', 'admin', 'encargado', 'vendedor', 'produccion') NOT NULL DEFAULT 'vendedor', \`sucursalId\` int NULL, \`activo\` tinyint NOT NULL DEFAULT 1, \`emailVerificado\` tinyint NOT NULL DEFAULT 0, \`claveCambiadaEn\` datetime(3) NULL, \`recorridoVisto\` tinyint NOT NULL DEFAULT 0, \`creadoEn\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), INDEX \`IDX_028752180f66f94d74fac1af06\` (\`tallerId\`), UNIQUE INDEX \`IDX_446adfc18b35418aac32ae0b7b\` (\`email\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`,
    );
    await queryRunner.query(
      `CREATE TABLE \`tokens_cuenta\` (\`id\` int NOT NULL AUTO_INCREMENT, \`usuarioId\` int NOT NULL, \`tipo\` varchar(20) NOT NULL, \`hash\` varchar(64) NOT NULL, \`expira\` datetime NOT NULL, \`usado\` datetime NULL, \`creadoEn\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), INDEX \`IDX_b7da734ce345fb5eb7e84968f1\` (\`usuarioId\`), UNIQUE INDEX \`IDX_494058a85e7642ba10b6ab6638\` (\`hash\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`,
    );
    await queryRunner.query(
      `CREATE TABLE \`dispositivos_recordados\` (\`id\` int NOT NULL AUTO_INCREMENT, \`usuarioId\` int NOT NULL, \`hash\` varchar(64) NOT NULL, \`agente\` varchar(200) NOT NULL DEFAULT '', \`expira\` datetime NOT NULL, \`usadoEn\` datetime NULL, \`creadoEn\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), INDEX \`IDX_5eb5a89da60464581b3195fd39\` (\`usuarioId\`), UNIQUE INDEX \`IDX_e6f8d41a52b7a445342ca4c93c\` (\`hash\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`,
    );
    await queryRunner.query(
      `CREATE TABLE \`correos_log\` (\`id\` int NOT NULL AUTO_INCREMENT, \`para\` varchar(160) NOT NULL, \`asunto\` varchar(200) NOT NULL, \`tipo\` varchar(30) NOT NULL, \`estado\` varchar(12) NOT NULL, \`proveedor\` varchar(12) NOT NULL, \`error\` text NULL, \`creadoEn\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), INDEX \`IDX_0890ddeb21f413f4651e1377b2\` (\`para\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`,
    );
    await queryRunner.query(
      `CREATE TABLE \`productos\` (\`id\` int NOT NULL AUTO_INCREMENT, \`tallerId\` int NOT NULL, \`nombre\` varchar(160) NOT NULL, \`tipo\` enum ('producto', 'insumo', 'servicio') NOT NULL DEFAULT 'producto', \`categoria\` varchar(60) NOT NULL DEFAULT 'Sublimación', \`unidad\` varchar(20) NOT NULL DEFAULT 'pza', \`costo\` decimal(14,4) NOT NULL DEFAULT '0.0000', \`precio\` decimal(14,2) NOT NULL DEFAULT '0.00', \`minutos\` decimal(14,4) NOT NULL DEFAULT '0.0000', \`extra\` decimal(14,2) NOT NULL DEFAULT '0.00', \`activo\` tinyint NOT NULL DEFAULT 1, \`imagen\` varchar(60) NULL, \`imagenMini\` varchar(60) NULL, INDEX \`IDX_8e0cf322ba3856fca62d6d2bc9\` (\`tallerId\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`,
    );
    await queryRunner.query(
      `CREATE TABLE \`producto_componentes\` (\`id\` int NOT NULL AUTO_INCREMENT, \`productoId\` int NOT NULL, \`insumoId\` int NOT NULL, \`cantidad\` decimal(14,4) NOT NULL DEFAULT '0.0000', PRIMARY KEY (\`id\`)) ENGINE=InnoDB`,
    );
    await queryRunner.query(
      `CREATE TABLE \`existencias\` (\`id\` int NOT NULL AUTO_INCREMENT, \`tallerId\` int NOT NULL, \`productoId\` int NOT NULL, \`sucursalId\` int NOT NULL, \`cantidad\` decimal(14,4) NOT NULL DEFAULT '0.0000', \`minimo\` decimal(14,4) NOT NULL DEFAULT '0.0000', INDEX \`IDX_47987ab5b2ca0898421c203417\` (\`tallerId\`), UNIQUE INDEX \`IDX_1746c8339fbb5d75d04c76e916\` (\`productoId\`, \`sucursalId\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`,
    );
    await queryRunner.query(
      `CREATE TABLE \`movimientos_inventario\` (\`id\` int NOT NULL AUTO_INCREMENT, \`tallerId\` int NOT NULL, \`productoId\` int NOT NULL, \`sucursalId\` int NOT NULL, \`cantidad\` decimal(14,4) NOT NULL DEFAULT '0.0000', \`motivo\` varchar(20) NOT NULL, \`referencia\` varchar(40) NOT NULL DEFAULT '', \`usuarioId\` int NULL, \`creadoEn\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), INDEX \`IDX_597294338b9a068120376db0e3\` (\`tallerId\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`,
    );
    await queryRunner.query(
      `CREATE TABLE \`clientes\` (\`id\` int NOT NULL AUTO_INCREMENT, \`tallerId\` int NOT NULL, \`nombre\` varchar(160) NOT NULL, \`telefono\` varchar(40) NOT NULL DEFAULT '', \`email\` varchar(160) NOT NULL DEFAULT '', \`empresa\` varchar(160) NOT NULL DEFAULT '', \`notas\` text NULL, \`creadoEn\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), INDEX \`IDX_668a205f156966f836c44929c4\` (\`tallerId\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`,
    );
    await queryRunner.query(
      `CREATE TABLE \`promociones\` (\`id\` int NOT NULL AUTO_INCREMENT, \`tallerId\` int NOT NULL, \`nombre\` varchar(160) NOT NULL, \`tipo\` varchar(10) NOT NULL DEFAULT 'pct', \`valor\` decimal(14,2) NOT NULL DEFAULT '0.00', \`inicio\` date NULL, \`fin\` date NULL, \`activa\` tinyint NOT NULL DEFAULT 1, \`mensaje\` text NULL, INDEX \`IDX_d9a6dde36c896a1e53ebc7a5f1\` (\`tallerId\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`,
    );
    await queryRunner.query(
      `CREATE TABLE \`cotizaciones\` (\`id\` int NOT NULL AUTO_INCREMENT, \`tallerId\` int NOT NULL, \`sucursalId\` int NOT NULL, \`folio\` varchar(20) NOT NULL, \`fecha\` date NOT NULL, \`clienteId\` int NULL, \`clienteNombre\` varchar(160) NOT NULL DEFAULT '', \`clienteTelefono\` varchar(40) NOT NULL DEFAULT '', \`descuentoTipo\` varchar(10) NOT NULL DEFAULT 'pct', \`descuentoValor\` decimal(14,2) NOT NULL DEFAULT '0.00', \`promocionId\` int NULL, \`notas\` text NULL, \`subtotal\` decimal(14,2) NOT NULL DEFAULT '0.00', \`descuento\` decimal(14,2) NOT NULL DEFAULT '0.00', \`total\` decimal(14,2) NOT NULL DEFAULT '0.00', \`costo\` decimal(14,2) NOT NULL DEFAULT '0.00', \`usuarioId\` int NULL, \`creadoEn\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), \`actualizadoEn\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6), \`estado\` enum ('borrador', 'enviada', 'aceptada', 'rechazada') NOT NULL DEFAULT 'borrador', \`vigenciaDias\` int NOT NULL DEFAULT '15', \`tokenPublico\` varchar(40) NOT NULL, INDEX \`IDX_5b806a818cd9c4327b94ca786d\` (\`tallerId\`), UNIQUE INDEX \`IDX_603f8b793c87f433243fb64ec1\` (\`tokenPublico\`), UNIQUE INDEX \`IDX_a8d00124733599bdc63f131c7d\` (\`tallerId\`, \`folio\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`,
    );
    await queryRunner.query(
      `CREATE TABLE \`cotizacion_items\` (\`id\` int NOT NULL AUTO_INCREMENT, \`productoId\` int NULL, \`descripcion\` varchar(255) NOT NULL, \`cantidad\` decimal(14,4) NOT NULL DEFAULT '0.0000', \`precio\` decimal(14,2) NOT NULL DEFAULT '0.00', \`precioLista\` decimal(14,2) NOT NULL DEFAULT '0.00', \`costo\` decimal(14,4) NOT NULL DEFAULT '0.0000', \`cotizacionId\` int NOT NULL, PRIMARY KEY (\`id\`)) ENGINE=InnoDB`,
    );
    await queryRunner.query(
      `CREATE TABLE \`ventas\` (\`id\` int NOT NULL AUTO_INCREMENT, \`tallerId\` int NOT NULL, \`sucursalId\` int NOT NULL, \`folio\` varchar(20) NOT NULL, \`fecha\` date NOT NULL, \`clienteId\` int NULL, \`clienteNombre\` varchar(160) NOT NULL DEFAULT '', \`clienteTelefono\` varchar(40) NOT NULL DEFAULT '', \`descuentoTipo\` varchar(10) NOT NULL DEFAULT 'pct', \`descuentoValor\` decimal(14,2) NOT NULL DEFAULT '0.00', \`promocionId\` int NULL, \`notas\` text NULL, \`subtotal\` decimal(14,2) NOT NULL DEFAULT '0.00', \`descuento\` decimal(14,2) NOT NULL DEFAULT '0.00', \`total\` decimal(14,2) NOT NULL DEFAULT '0.00', \`costo\` decimal(14,2) NOT NULL DEFAULT '0.00', \`usuarioId\` int NULL, \`creadoEn\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), \`actualizadoEn\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6), \`estado\` enum ('pendiente', 'produccion', 'lista', 'entregada', 'cancelada') NOT NULL DEFAULT 'pendiente', \`entrega\` date NULL, \`pagado\` decimal(14,2) NOT NULL DEFAULT '0.00', \`cotizacionId\` int NULL, \`stockAplicado\` tinyint NOT NULL DEFAULT 0, \`tokenPublico\` varchar(40) NOT NULL, \`etapa\` enum ('diseno', 'aprobacion', 'cola', 'maquina', 'acabado', 'lista') NULL, \`maquinaId\` int NULL, \`responsableId\` int NULL, \`urgente\` tinyint NOT NULL DEFAULT 0, \`etapaEn\` datetime NULL, INDEX \`IDX_aae6b7ef78a088de6736910965\` (\`tallerId\`), UNIQUE INDEX \`IDX_85baaa3c0b220d90f3f118fe9d\` (\`tokenPublico\`), UNIQUE INDEX \`IDX_22720d866a90598f2180dc7c1f\` (\`tallerId\`, \`folio\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`,
    );
    await queryRunner.query(
      `CREATE TABLE \`venta_items\` (\`id\` int NOT NULL AUTO_INCREMENT, \`productoId\` int NULL, \`descripcion\` varchar(255) NOT NULL, \`cantidad\` decimal(14,4) NOT NULL DEFAULT '0.0000', \`precio\` decimal(14,2) NOT NULL DEFAULT '0.00', \`precioLista\` decimal(14,2) NOT NULL DEFAULT '0.00', \`costo\` decimal(14,4) NOT NULL DEFAULT '0.0000', \`ventaId\` int NOT NULL, \`hechos\` decimal(14,4) NOT NULL DEFAULT '0.0000', PRIMARY KEY (\`id\`)) ENGINE=InnoDB`,
    );
    await queryRunner.query(
      `CREATE TABLE \`maquinas\` (\`id\` int NOT NULL AUTO_INCREMENT, \`tallerId\` int NOT NULL, \`nombre\` varchar(80) NOT NULL, \`tipo\` enum ('laser', 'sublimacion', 'plancha', 'manual', 'otra') NOT NULL DEFAULT 'laser', \`activa\` tinyint NOT NULL DEFAULT 1, \`creadoEn\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), INDEX \`IDX_a17174ec8f359ad80e4d06c0d3\` (\`tallerId\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`,
    );
    await queryRunner.query(
      `CREATE TABLE \`pagos\` (\`id\` int NOT NULL AUTO_INCREMENT, \`ventaId\` int NOT NULL, \`fecha\` date NOT NULL, \`monto\` decimal(14,2) NOT NULL DEFAULT '0.00', \`metodo\` varchar(30) NOT NULL DEFAULT 'Efectivo', \`usuarioId\` int NULL, \`turnoId\` int NULL, \`creadoEn\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), INDEX \`IDX_df8ae4c4bdfb06cd4210d352a4\` (\`turnoId\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`,
    );
    await queryRunner.query(
      `CREATE TABLE \`compras\` (\`id\` int NOT NULL AUTO_INCREMENT, \`tallerId\` int NOT NULL, \`sucursalId\` int NOT NULL, \`folio\` varchar(20) NOT NULL, \`fecha\` date NOT NULL, \`proveedor\` varchar(160) NOT NULL DEFAULT '', \`notas\` text NULL, \`total\` decimal(14,2) NOT NULL DEFAULT '0.00', \`usuarioId\` int NULL, \`creadoEn\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), INDEX \`IDX_1e34cc83badaf9bf22fae28f78\` (\`tallerId\`), UNIQUE INDEX \`IDX_37cbd6100c9dbfbbf24a454da4\` (\`tallerId\`, \`folio\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`,
    );
    await queryRunner.query(
      `CREATE TABLE \`compra_items\` (\`id\` int NOT NULL AUTO_INCREMENT, \`compraId\` int NOT NULL, \`productoId\` int NULL, \`descripcion\` varchar(255) NOT NULL, \`cantidad\` decimal(14,4) NOT NULL DEFAULT '0.0000', \`costo\` decimal(14,4) NOT NULL DEFAULT '0.0000', PRIMARY KEY (\`id\`)) ENGINE=InnoDB`,
    );
    await queryRunner.query(
      `CREATE TABLE \`folios\` (\`id\` int NOT NULL AUTO_INCREMENT, \`tallerId\` int NOT NULL, \`tipo\` varchar(10) NOT NULL, \`ultimo\` int NOT NULL DEFAULT '0', UNIQUE INDEX \`IDX_9c2ef593f8653cd4df23fef925\` (\`tallerId\`, \`tipo\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`,
    );
    await queryRunner.query(
      `CREATE TABLE \`bitacora\` (\`id\` int NOT NULL AUTO_INCREMENT, \`tallerId\` int NOT NULL, \`usuarioId\` int NULL, \`usuarioNombre\` varchar(120) NOT NULL DEFAULT '', \`accion\` varchar(40) NOT NULL, \`entidad\` varchar(40) NOT NULL, \`entidadId\` int NULL, \`detalle\` json NULL, \`creadoEn\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), INDEX \`IDX_747f2a286d5c25b578834608ea\` (\`tallerId\`), INDEX \`IDX_1864e702ad03479147616a8b39\` (\`creadoEn\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`,
    );
    await queryRunner.query(
      `CREATE TABLE \`asistente_uso\` (\`id\` int NOT NULL AUTO_INCREMENT, \`tallerId\` int NOT NULL, \`fecha\` date NOT NULL, \`preguntas\` int NOT NULL DEFAULT '0', \`tokensEntrada\` int NOT NULL DEFAULT '0', \`tokensSalida\` int NOT NULL DEFAULT '0', UNIQUE INDEX \`IDX_16f22716c7c691c44e26afdf53\` (\`tallerId\`, \`fecha\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`,
    );
    await queryRunner.query(
      `CREATE TABLE \`cotizador_uso\` (\`id\` int NOT NULL AUTO_INCREMENT, \`visitante\` varchar(64) NOT NULL, \`fecha\` date NOT NULL, \`usos\` int NOT NULL DEFAULT '0', UNIQUE INDEX \`IDX_8eeaf74240664e14dc5432ea25\` (\`visitante\`, \`fecha\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`,
    );
    await queryRunner.query(
      `CREATE TABLE \`herramienta_uso\` (\`id\` int NOT NULL AUTO_INCREMENT, \`visitante\` varchar(64) NOT NULL, \`herramienta\` varchar(20) NOT NULL, \`fecha\` date NOT NULL, \`usos\` int NOT NULL DEFAULT '0', UNIQUE INDEX \`IDX_4b61f5b161d9d60e5180069816\` (\`visitante\`, \`herramienta\`, \`fecha\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`,
    );
    await queryRunner.query(
      `CREATE TABLE \`disenos_caja\` (\`id\` int NOT NULL AUTO_INCREMENT, \`tallerId\` int NOT NULL, \`nombre\` varchar(80) NOT NULL, \`datos\` json NOT NULL, \`usuarioId\` int NULL, \`creadoEn\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), \`actualizadoEn\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6), INDEX \`IDX_f2087dd2f85ddefa65eecb2aff\` (\`tallerId\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`,
    );
    await queryRunner.query(
      `CREATE TABLE \`caja_turnos\` (\`id\` int NOT NULL AUTO_INCREMENT, \`tallerId\` int NOT NULL, \`sucursalId\` int NOT NULL, \`folio\` varchar(20) NOT NULL, \`estado\` enum ('abierto', 'cerrado') NOT NULL DEFAULT 'abierto', \`abrioId\` int NOT NULL, \`abrioNombre\` varchar(120) NOT NULL, \`abiertoEn\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), \`fondo\` decimal(14,2) NOT NULL DEFAULT '0.00', \`notasApertura\` text NULL, \`cerroId\` int NULL, \`cerroNombre\` varchar(120) NOT NULL DEFAULT '', \`cerradoEn\` datetime NULL, \`esperado\` decimal(14,2) NOT NULL DEFAULT '0.00', \`contado\` decimal(14,2) NOT NULL DEFAULT '0.00', \`diferencia\` decimal(14,2) NOT NULL DEFAULT '0.00', \`dejado\` decimal(14,2) NOT NULL DEFAULT '0.00', \`retiro\` decimal(14,2) NOT NULL DEFAULT '0.00', \`conteo\` json NULL, \`resumen\` json NULL, \`notasCierre\` text NULL, INDEX \`IDX_7dc5abaed65213b844c69d8714\` (\`tallerId\`), INDEX \`IDX_1dadd12f491bddf1f4ef3c5ba1\` (\`sucursalId\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`,
    );
    await queryRunner.query(
      `CREATE TABLE \`caja_movimientos\` (\`id\` int NOT NULL AUTO_INCREMENT, \`tallerId\` int NOT NULL, \`turnoId\` int NOT NULL, \`tipo\` varchar(10) NOT NULL, \`monto\` decimal(14,2) NOT NULL DEFAULT '0.00', \`concepto\` varchar(200) NOT NULL, \`usuarioId\` int NOT NULL, \`usuarioNombre\` varchar(120) NOT NULL, \`creadoEn\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), INDEX \`IDX_1642e276f0d1a54195f590f089\` (\`tallerId\`), INDEX \`IDX_d992b575759eda1965b33a6418\` (\`turnoId\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`,
    );
    await queryRunner.query(
      `CREATE TABLE \`fotos\` (\`id\` int NOT NULL AUTO_INCREMENT, \`tallerId\` int NOT NULL, \`ventaId\` int NOT NULL, \`archivo\` varchar(60) NOT NULL, \`miniatura\` varchar(60) NOT NULL, \`ancho\` int NOT NULL DEFAULT '0', \`alto\` int NOT NULL DEFAULT '0', \`bytes\` int NOT NULL DEFAULT '0', \`nota\` varchar(200) NULL, \`usuarioId\` int NOT NULL, \`usuarioNombre\` varchar(120) NOT NULL, \`creadoEn\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), INDEX \`IDX_3b027982ed16a302bd4c075860\` (\`tallerId\`), INDEX \`IDX_1a11536d920aa4bea3a2a93e9b\` (\`ventaId\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`,
    );
    await queryRunner.query(
      `CREATE TABLE \`super_admins\` (\`id\` int NOT NULL AUTO_INCREMENT, \`nombre\` varchar(120) NOT NULL, \`email\` varchar(160) NOT NULL, \`passwordHash\` varchar(100) NOT NULL, \`activo\` tinyint NOT NULL DEFAULT 1, \`claveCambiadaEn\` datetime(3) NULL, \`creadoEn\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), UNIQUE INDEX \`IDX_9719b4228e14e28a8253cb108f\` (\`email\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`,
    );
    await queryRunner.query(
      `CREATE TABLE \`inicios_sesion\` (\`id\` int NOT NULL AUTO_INCREMENT, \`email\` varchar(160) NOT NULL, \`tipo\` varchar(12) NOT NULL, \`exito\` tinyint NOT NULL DEFAULT 0, \`motivo\` varchar(20) NOT NULL DEFAULT '', \`ip\` varchar(64) NOT NULL DEFAULT '', \`nombre\` varchar(120) NOT NULL DEFAULT '', \`tallerId\` int NULL, \`usuarioId\` int NULL, \`superAdminId\` int NULL, \`creadoEn\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), INDEX \`IDX_7117ba34806101189a494aa147\` (\`email\`), INDEX \`IDX_4f66d17bd038e7174b2be45d7c\` (\`creadoEn\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`,
    );
    await queryRunner.query(
      `CREATE TABLE \`admin_bitacora\` (\`id\` int NOT NULL AUTO_INCREMENT, \`superAdminId\` int NOT NULL, \`superAdminNombre\` varchar(120) NOT NULL, \`tallerId\` int NULL, \`accion\` varchar(40) NOT NULL, \`entidad\` varchar(40) NOT NULL, \`entidadId\` int NULL, \`detalle\` json NULL, \`creadoEn\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), INDEX \`IDX_b3757a47b680eed6a74a83ea41\` (\`superAdminId\`), INDEX \`IDX_ecb7bca4fa70a2c4cd35c6f9c6\` (\`creadoEn\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`,
    );
    await queryRunner.query(
      `CREATE TABLE \`disenos\` (\`id\` int NOT NULL AUTO_INCREMENT, \`tallerId\` int NOT NULL, \`ventaId\` int NOT NULL, \`version\` int NOT NULL DEFAULT '1', \`archivo\` varchar(60) NOT NULL, \`miniatura\` varchar(60) NOT NULL, \`vista\` varchar(60) NOT NULL, \`ancho\` int NOT NULL DEFAULT '0', \`alto\` int NOT NULL DEFAULT '0', \`nota\` varchar(500) NULL, \`estado\` enum ('pendiente', 'aprobado', 'cambios', 'reemplazado') NOT NULL DEFAULT 'pendiente', \`respuesta\` text NULL, \`respondidoPor\` varchar(120) NULL, \`via\` varchar(20) NULL, \`respondidoEn\` datetime NULL, \`usuarioId\` int NOT NULL, \`usuarioNombre\` varchar(120) NOT NULL, \`creadoEn\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), INDEX \`IDX_1540d6bfcfa9b33ae68ddb7575\` (\`tallerId\`), INDEX \`IDX_05d25cc987874e334f3db6efdd\` (\`ventaId\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`,
    );
    await queryRunner.query(
      `CREATE TABLE \`comprobantes\` (\`id\` int NOT NULL AUTO_INCREMENT, \`tallerId\` int NOT NULL, \`ventaId\` int NOT NULL, \`archivo\` varchar(60) NOT NULL, \`miniatura\` varchar(60) NOT NULL, \`ancho\` int NOT NULL DEFAULT '0', \`alto\` int NOT NULL DEFAULT '0', \`monto\` decimal(14,2) NOT NULL DEFAULT '0.00', \`nota\` varchar(200) NULL, \`estado\` enum ('pendiente', 'aplicado', 'descartado') NOT NULL DEFAULT 'pendiente', \`pagoId\` int NULL, \`revisadoPor\` varchar(120) NULL, \`revisadoEn\` datetime NULL, \`creadoEn\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), INDEX \`IDX_7007c31845569a68badce0fff4\` (\`tallerId\`), INDEX \`IDX_61027023b4ea3940aadee8392c\` (\`ventaId\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`,
    );
    await queryRunner.query(
      `CREATE TABLE \`cotizacion_imagenes\` (\`id\` int NOT NULL AUTO_INCREMENT, \`tallerId\` int NOT NULL, \`cotizacionId\` int NOT NULL, \`archivo\` varchar(60) NOT NULL, \`miniatura\` varchar(60) NOT NULL, \`vista\` varchar(60) NOT NULL, \`ancho\` int NOT NULL DEFAULT '0', \`alto\` int NOT NULL DEFAULT '0', \`nota\` varchar(200) NULL, \`usuarioId\` int NOT NULL, \`usuarioNombre\` varchar(120) NOT NULL, \`creadoEn\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), INDEX \`IDX_49cd6233890cef0e101fc69cca\` (\`tallerId\`), INDEX \`IDX_b017a1bee3470db7f1f9c5e51c\` (\`cotizacionId\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`,
    );
    await queryRunner.query(
      `CREATE TABLE \`pagos_suscripcion\` (\`id\` int NOT NULL AUTO_INCREMENT, \`tallerId\` int NOT NULL, \`plan\` varchar(20) NOT NULL, \`periodo\` varchar(10) NOT NULL, \`monto\` decimal(14,2) NOT NULL DEFAULT '0.00', \`estado\` varchar(12) NOT NULL DEFAULT 'pendiente', \`preferenciaId\` varchar(80) NOT NULL DEFAULT '', \`url\` varchar(500) NOT NULL DEFAULT '', \`mpPagoId\` varchar(40) NULL, \`usuarioId\` int NULL, \`pagadoHasta\` date NULL, \`creadoEn\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), INDEX \`IDX_43b36e3a30b4e6736121611cca\` (\`tallerId\`), UNIQUE INDEX \`IDX_c2cedfb356cee76d5e634044a6\` (\`mpPagoId\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`,
    );
    await queryRunner.query(
      `ALTER TABLE \`producto_componentes\` ADD CONSTRAINT \`FK_768059db7a36b7816405855fb9a\` FOREIGN KEY (\`productoId\`) REFERENCES \`productos\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE \`cotizaciones\` ADD CONSTRAINT \`FK_7a7f77d7f881bbc1de890dfe4f1\` FOREIGN KEY (\`clienteId\`) REFERENCES \`clientes\`(\`id\`) ON DELETE SET NULL ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE \`cotizacion_items\` ADD CONSTRAINT \`FK_fee3e0faa0dc4b0c24a435120ed\` FOREIGN KEY (\`cotizacionId\`) REFERENCES \`cotizaciones\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE \`ventas\` ADD CONSTRAINT \`FK_771620ab33741414f8248217fc3\` FOREIGN KEY (\`clienteId\`) REFERENCES \`clientes\`(\`id\`) ON DELETE SET NULL ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE \`venta_items\` ADD CONSTRAINT \`FK_c6951b3d37a5e8020a4e4c2396d\` FOREIGN KEY (\`ventaId\`) REFERENCES \`ventas\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE \`pagos\` ADD CONSTRAINT \`FK_f2caa62513831918888a78e291c\` FOREIGN KEY (\`ventaId\`) REFERENCES \`ventas\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE \`compra_items\` ADD CONSTRAINT \`FK_a026684ce289c98e2df703fe2b9\` FOREIGN KEY (\`compraId\`) REFERENCES \`compras\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE \`fotos\` ADD CONSTRAINT \`FK_1a11536d920aa4bea3a2a93e9be\` FOREIGN KEY (\`ventaId\`) REFERENCES \`ventas\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE \`disenos\` ADD CONSTRAINT \`FK_05d25cc987874e334f3db6efdd4\` FOREIGN KEY (\`ventaId\`) REFERENCES \`ventas\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE \`comprobantes\` ADD CONSTRAINT \`FK_61027023b4ea3940aadee8392c7\` FOREIGN KEY (\`ventaId\`) REFERENCES \`ventas\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE \`cotizacion_imagenes\` ADD CONSTRAINT \`FK_b017a1bee3470db7f1f9c5e51c5\` FOREIGN KEY (\`cotizacionId\`) REFERENCES \`cotizaciones\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
  }

  public down(): Promise<void> {
    // Revertir el esquema base borraría todas las tablas con sus datos. Se bloquea a propósito.
    return Promise.reject(
      new Error(
        'El esquema base no se revierte: borraría toda la base de datos.',
      ),
    );
  }
}
