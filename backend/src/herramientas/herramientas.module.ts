import { Body, Controller, Delete, Get, HttpCode, Injectable, Module, NotFoundException, Param, ParseIntPipe, Post, Put, Req } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { IsObject, IsString, MaxLength, MinLength } from 'class-validator';
import { createHash } from 'crypto';
import type { Request } from 'express';
import { DataSource } from 'typeorm';
import { Publico, Ses, type Sesion } from '../common/sesion';
import { hoy, sumarDias } from '../common/suscripcion';
import { DisenoCaja } from '../entities';

/** Herramientas públicas con descargas limitadas para visitantes sin cuenta. */
const HERRAMIENTAS: Record<string, string> = { cajas: 'CAJAS_LIMITE', llaveros: 'LLAVEROS_LIMITE', acomodo: 'ACOMODO_LIMITE', tazas: 'TAZAS_LIMITE' };
const MAX_DISENOS = 200;

export class DisenoCajaDto {
  @IsString() @MinLength(2) @MaxLength(80) nombre: string;
  @IsObject() datos: Record<string, unknown>;
}

@Injectable()
export class HerramientasService {
  constructor(@InjectDataSource() private ds: DataSource) {}

  limite(h: string) {
    return Math.max(1, Number(process.env[HERRAMIENTAS[h]]) || 2);
  }

  /** Visitante = hash de la IP con el secreto del servidor, igual que el cotizador. */
  visitante(req: Request) {
    const sal = process.env.JWT_SECRET ?? 'grabix';
    return createHash('sha256').update(`${sal}:${req.ip ?? ''}`).digest('hex');
  }

  async usos(v: string, h: string) {
    const [r] = await this.ds.query('SELECT COALESCE(SUM(usos), 0) AS n FROM herramienta_uso WHERE visitante = ? AND herramienta = ? AND fecha >= ?', [v, h, sumarDias(hoy(), -29)]);
    return Number(r?.n ?? 0);
  }

  async cupo(req: Request, h: string) {
    if (!HERRAMIENTAS[h]) throw new NotFoundException('Herramienta no encontrada');
    const usos = await this.usos(this.visitante(req), h);
    const limite = this.limite(h);
    return { usos, limite, restantes: Math.max(0, limite - usos) };
  }

  /** Cuenta una descarga. Si ya no le quedan, no suma y responde permitido: false. */
  async usar(req: Request, h: string) {
    if (!HERRAMIENTAS[h]) throw new NotFoundException('Herramienta no encontrada');
    const v = this.visitante(req);
    const limite = this.limite(h);
    let usos = await this.usos(v, h);
    if (usos >= limite) return { permitido: false, usos, limite, restantes: 0 };
    await this.ds.query('INSERT INTO herramienta_uso (visitante, herramienta, fecha, usos) VALUES (?, ?, ?, 1) ON DUPLICATE KEY UPDATE usos = usos + 1', [v, h, hoy()]);
    usos += 1;
    return { permitido: true, usos, limite, restantes: Math.max(0, limite - usos) };
  }

  /* ---------- diseños guardados (con cuenta) ---------- */

  disenos(s: Sesion) {
    return this.ds.manager.find(DisenoCaja, { where: { tallerId: s.tallerId }, order: { actualizadoEn: 'DESC' }, take: MAX_DISENOS });
  }

  async crear(s: Sesion, dto: DisenoCajaDto) {
    const em = this.ds.manager;
    return em.save(em.create(DisenoCaja, { tallerId: s.tallerId, nombre: dto.nombre.trim(), datos: dto.datos, usuarioId: s.usuarioId }));
  }

  async editar(s: Sesion, id: number, dto: DisenoCajaDto) {
    const em = this.ds.manager;
    const d = await em.findOneBy(DisenoCaja, { id, tallerId: s.tallerId });
    if (!d) throw new NotFoundException('Diseño no encontrado');
    d.nombre = dto.nombre.trim();
    d.datos = dto.datos;
    return em.save(d);
  }

  async eliminar(s: Sesion, id: number) {
    const r = await this.ds.manager.delete(DisenoCaja, { id, tallerId: s.tallerId });
    if (!r.affected) throw new NotFoundException('Diseño no encontrado');
    return { ok: true };
  }
}

@Publico()
@Controller('publico/herramientas')
export class HerramientasPublicoController {
  constructor(private srv: HerramientasService) {}

  @Get(':h')
  cupo(@Req() req: Request, @Param('h') h: string) {
    return this.srv.cupo(req, h);
  }

  @Post(':h')
  @HttpCode(200)
  usar(@Req() req: Request, @Param('h') h: string) {
    return this.srv.usar(req, h);
  }
}

/** Con cuenta (prueba o suscripción) las descargas no tienen límite y se pueden guardar diseños. */
@Controller('cajas')
export class CajasController {
  constructor(private srv: HerramientasService) {}

  @Get()
  lista(@Ses() s: Sesion) {
    return this.srv.disenos(s);
  }

  @Post()
  crear(@Ses() s: Sesion, @Body() dto: DisenoCajaDto) {
    return this.srv.crear(s, dto);
  }

  @Put(':id')
  editar(@Ses() s: Sesion, @Param('id', ParseIntPipe) id: number, @Body() dto: DisenoCajaDto) {
    return this.srv.editar(s, id, dto);
  }

  @Delete(':id')
  eliminar(@Ses() s: Sesion, @Param('id', ParseIntPipe) id: number) {
    return this.srv.eliminar(s, id);
  }
}

@Module({
  controllers: [HerramientasPublicoController, CajasController],
  providers: [HerramientasService],
})
export class HerramientasModule {}
