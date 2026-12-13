import { Component } from '@angular/core';
import { GeneradorTazas } from '../ui/generador-tazas';
import { Icono } from '../ui/icono';

/** Simulador de tazas dentro de Grabix: sin límite de descargas. */
@Component({
  selector: 'app-tazas',
  imports: [GeneradorTazas, Icono],
  template: `
    <div class="encabezado">
      <div class="titulo">
        <span class="icono-modulo"><app-icono nombre="taza" /></span>
        <div>
          <h1>Simulador de tazas</h1>
          <p>Ve tu diseño puesto en la taza y revisa que no quede manchado antes de sublimar</p>
        </div>
      </div>
    </div>

    <app-generador-tazas />
  `,
})
export class Tazas {}
