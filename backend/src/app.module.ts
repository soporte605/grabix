import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AccesosModule } from './admin/accesos.service';
import { AdminModule } from './admin/admin.module';
import { AsistenteModule } from './asistente/asistente.controller';
import { AuthModule } from './auth/auth.module';
import { CorreoModule } from './correo/correo.service';
import { CatalogoModule } from './catalogo/catalogo.module';
import { AuthGuard } from './common/auth.guard';
import { BitacoraModule } from './common/bitacora.service';
import { CostosInterceptor } from './common/costos.interceptor';
import { CajaModule } from './caja/caja.module';
import { ProduccionModule } from './produccion/produccion.module';
import { EnlaceModule } from './enlace/enlace.module';
import { FotosModule } from './fotos/fotos.module';
import { HerramientasModule } from './herramientas/herramientas.module';
import { CuentaModule } from './cuenta/cuenta.module';
import { DocumentosModule } from './documentos/documentos.module';
import { Sucursal, SuperAdmin, Taller, Usuario } from './entities';
import { opcionesBaseDatos } from './base-datos';
import { OrganizacionModule } from './organizacion/organizacion.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    TypeOrmModule.forRoot(opcionesBaseDatos()),
    TypeOrmModule.forFeature([Usuario, Taller, Sucursal, SuperAdmin]),
    JwtModule.register({
      global: true,
      secret: process.env.JWT_SECRET ?? 'cambia-este-secreto',
      signOptions: { expiresIn: '7d' },
    }),
    BitacoraModule,
    CorreoModule,
    CatalogoModule,
    OrganizacionModule,
    AccesosModule,
    AuthModule,
    AdminModule,
    DocumentosModule,
    AsistenteModule,
    CuentaModule,
    CajaModule,
    ProduccionModule,
    FotosModule,
    EnlaceModule,
    HerramientasModule,
  ],
  providers: [
    { provide: APP_GUARD, useClass: AuthGuard },
    { provide: APP_INTERCEPTOR, useClass: CostosInterceptor },
  ],
})
export class AppModule {}
