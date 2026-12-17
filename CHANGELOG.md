# Changelog

Cambios de Grabix, del más reciente al más antiguo. Entre paréntesis va el commit, en la rama `mejoras-interfaz-seguridad` (PR #1). El contexto del proyecto está en [`docs/PROYECTO.md`](docs/PROYECTO.md).

## 2026-12-13 (tazas)

- **Aplicaciones: simulador de tazas sublimadas.** Página pública `/aplicaciones/tazas` (2 descargas por visitante cada 30 días, `TAZAS_LIMITE`) y `/app/tazas` en el menú, sin límite. Se sube un PNG, JPG o SVG (o se prueba con uno de ejemplo), se elige la taza (11 oz, 15 oz, mágica, cónica/latte u otra medida con plantilla propia) y el método (plancha o horno con película termoencogible, con márgenes y consejos distintos), y se ve puesto en una taza 3D (frente, por detrás, lado del asa; la mágica en frío o con calor). Una cara, dos caras o envolvente; el diseño se mueve arrastrándolo en la plantilla plana o con los controles. La revisión avisa si se pasa de la plantilla (invade el asa o la boca: bordes manchados), si queda cerca de las orillas, si se verá de lado y si la resolución a la medida impresa es baja (ppp), y sugiere el ancho que cabe (botón *Ajustar a la zona segura*). La tinta se mide sin márgenes transparentes ni blancos. Descarga la plantilla en PNG a 300 ppp con fondo transparente, medida real en el archivo y opción de espejo. Motor en `frontend/src/app/core/tazas.ts`, vista 3D en `ui/visor-taza.ts`. Medidas típicas (11 oz 210 × 90 mm, 15 oz 220 × 105 mm, mágica 200 × 88 mm); varían por fabricante.

## 2026-12-13

- **Aplicaciones: acomodo de piezas en la hoja.** Página pública `/aplicaciones/acomodo` (2 descargas por visitante cada 30 días, `ACOMODO_LIMITE`) y `/app/acomodo` en el menú, sin límite y con *Cotizar* (hojas completas o material usado + 15% de merma, minutos de corte con la tarifa del taller y margen). Se suben varios SVG o DXF (líneas, polilíneas con curvas, círculos, arcos, elipses y splines; los tramos sueltos se unen), cada archivo con copias, *Separar en piezas* y unidad del dibujo. Rojo es corte; otros colores de línea quedan como marcado y los rellenos como grabado, dentro de su pieza. Acomoda con la forma real de cada pieza (cuadrícula fina, primer lugar libre arriba a la izquierda), con separación, orilla, giros (no, 90°, 45°) y piezas chicas dentro de los huecos. Muestra hojas, % aprovechado por hoja, largo de corte y la tira libre de la última hoja; descarga una hoja por archivo en SVG o DXF (capas CORTE, MARCADO y GRABADO). Los generadores de cajas y llaveros tienen *Acomodar en hoja* / *Juntar con otras piezas*. Motor en `frontend/src/app/core/acomodo.ts`. La tarjeta "Muy pronto" de la landing ahora lleva a la herramienta.

## 2026-12-04

- **Migraciones de base de datos.** Se dejó de usar `DB_SYNC` (la sincronización automática de TypeORM) en producción y en desarrollo. El esquema vive en `backend/src/migrations` y la API aplica las pendientes al arrancar (`DB_MIGRAR`, tabla `migraciones`). La primera, `Inicial`, es el esquema completo: en una base que ya existía solo queda anotada y no toca nada; en una vacía crea todo; no se puede revertir; si encuentra una base a medias se detiene sin tocarla. Scripts `npm run migracion:generar|correr|revertir|ver|pendiente`. Configuración de conexión compartida en `backend/src/base-datos.ts` y `backend/src/data-source.ts`. `scripts/desplegar_grabix.py` ahora respalda la base antes de desplegar y revisa que el esquema coincida con el código.
- **Llaveros: plantilla para pegar las letras.** Con *Letras encima* hay una casilla opcional *Agregar plantilla para pegar las letras*: suma a la hoja de letras una pieza por nombre con la silueta de la base y el nombre calado (0.2 mm de holgura). Se pone sobre la base, se meten las letras en los huecos, se pegan y se quita. Las letras y la base quedan como antes (separadas).
- **Diseño con IA en las Aplicaciones.** En `/app/cajas` hay un campo "Describe tu caja": la IA propone tipo, medidas, divisiones y material (`POST /asistente/disenar-caja`) y el generador dibuja las piezas, así que siempre encajan. Si ya hay una caja, se le pueden pedir cambios. Cuenta en el cupo diario de IA del plan. El asistente tiene las herramientas `disenar_caja` y `disenar_llavero` y responde con un enlace `/app/cajas/<datos>` o `/app/llaveros/<datos>` (base64url) que abre el diseño listo.
- **Aplicaciones: llaveros de nombre.** Página pública `/aplicaciones/llaveros` (2 descargas por visitante cada 30 días, `LLAVEROS_LIMITE`) y `/app/llaveros` en el menú con IA (`POST /asistente/disenar-llavero`, acepta listas de nombres) y Cotizar. Un nombre por renglón (hasta 80), 5 letras (Google Fonts en `frontend/public/fuentes`, OFL/Apache), forma silueta, placa, óvalo o círculo, letras encima (dos piezas, bases y letras en archivos separados) o grabadas, argolla a un lado o arriba, vista 3D con argolla, acomodo en la hoja y SVG/DXF (rojo corte, negro grabado). Motor en `frontend/src/app/core/llaveros.ts` (opentype.js + clipper-lib). La landing muestra la tarjeta con render 3D.
- **Aplicaciones: generador de cajas para láser.** Sección nueva *Aplicaciones* en la landing (`#aplicaciones`, también en el menú) y página pública `/aplicaciones/cajas`. Tipos: sin tapa, cerrada, con tapa, con divisiones y cajón. Medidas por fuera o por dentro en mm, cm o pulgadas; material, grosor, kerf, holgura, ancho de dedo y separación. Uniones dentadas (la esquina de tres tableros es de uno solo: frente/atrás > lados > fondo/tapa), contorno compensado con medio kerf, vista 3D (three.js, solo en estas pantallas) armada o separada, acomodo automático en la hoja y descarga SVG o DXF en milímetros (una hoja por archivo). Motor en `frontend/src/app/core/cajas.ts`.
- Sin cuenta: 2 descargas gratis por visitante cada 30 días (`CAJAS_LIMITE`, tabla nueva `herramienta_uso` con la IP en hash, `GET/POST /publico/herramientas/cajas`). Con cuenta (prueba o plan): `/app/cajas` en el menú, sin límite, **Mis diseños** (tabla nueva `disenos_caja`, `GET/POST/PUT/DELETE /cajas`) y **Cotizar**, que calcula hojas para N cajas, minutos de corte por velocidad, costo por minuto y margen del taller, y abre una cotización nueva con el renglón listo.

## 2026-11-23

- **Recordar mi usuario** en *Entrar* (como en las apps de banco): casilla "Recordar mi usuario en este equipo". La próxima vez la pantalla saluda "Hola, Jose · Ingresa tu contraseña para continuar" con el correo con asteriscos (`jo••••@gmail.com`) y el botón "No soy Jose, usar otra cuenta". El navegador solo guarda un token al azar en la cookie `grabix_recordar` (HttpOnly, Secure, SameSite=Strict, ruta `/api/auth`, 90 días); nada en localStorage. La tabla nueva `dispositivos_recordados` guarda solo su hash SHA-256 (la crea `DB_SYNC`). El token cambia en cada entrada, se borra con "No soy yo" o al entrar sin la casilla, y al restablecer la contraseña se olvidan todos los equipos. La contraseña se pide siempre. Endpoints `GET /auth/recordado`, `POST /auth/recordado/olvidar`; `POST /auth/login` acepta `recordar` y puede venir sin `email` si hay cookie. `COOKIE_SEGURA=false` quita `Secure` (solo para probar por http fuera de localhost).

## 2026-11-10

- **Precio especial por renglón**: si un artículo del catálogo se deja más barato en una cotización o venta, se guarda su precio normal (`precioLista`, columna nueva en los renglones) y el cliente ve el precio normal tachado y su ahorro en el ticket, el PDF, el enlace del pedido, la vista previa y el texto de WhatsApp: *Precio normal*, *Precio especial*, *Subtotal*, *Descuento*, *Total* y *Te ahorras*. En el editor aparece el aviso del ahorro.
- Elegir la promoción *Ninguna* deja el descuento en 0.

## 2026-11-09

- **Cobro rápido de ventas**: botón *Cobrar* en la lista de Ventas (ventana con total, pagado, saldo, monto prellenado, forma de pago y cambio en efectivo; "Marcar como pagada" o "Registrar abono"). Etiqueta de pago *Pagada* / *Saldo $X* junto al estado del pedido, filtro *Por cobrar* (`GET /ventas?saldo=1`).
- Al editar una venta, si se escribe un monto en *Pagos* y se toca *Guardar*, el pago también se registra (antes se perdía y la nota seguía con saldo). Botón *Todo el saldo*.
- `POST /ventas/:id/pagos` rechaza pagos mayores que el saldo.
- **Foto de producto**: en Inventario, al crear o editar un artículo, "Subir foto" / "Cambiar" / "Quitar". Se ve en miniatura en la lista de Inventario y en los botones de la Caja. Se reduce en el navegador (WebP o JPEG) y se guarda en `FOTOS_DIR` junto a las fotos de trabajos. Columnas nuevas `productos.imagen` e `imagenMini` (las crea `DB_SYNC`). Endpoints `PUT/DELETE/GET /productos/:id/imagen`.

## 2026-11-02

- `docs/LANZAMIENTO.md`: bitácora del lanzamiento (Pixel de Meta en el portafolio Elikar Systems, credenciales de Mercado Pago, WhatsApp, avisos legales, vigilancia y pendientes). Producción corre desde `main`.

## 2026-11-01

### Listo para la campaña
- Páginas **Aviso de privacidad** (`/privacidad`) y **Términos de uso** (`/terminos`) a nombre de Elikar Systems, con ligas en el pie de la landing, en el registro y en el pie de los correos.
- Vista previa al compartir la liga (WhatsApp, Facebook, X): etiquetas `og:`/`twitter:` e imagen `og-grabix.png`.
- Botón flotante de WhatsApp en la landing si existe `WHATSAPP_CONTACTO`.
- Pixel de Meta preparado: se activa con `META_PIXEL_ID` y manda `PageView`, `Lead`, `Contact` y `CompleteRegistration`. No se carga dentro del sistema.
- `GET /publico/config` entrega a la landing el WhatsApp, el Pixel y los datos legales.

### Seguridad de los datos
- Vigilancia cada 10 minutos con GitHub Actions: abre un issue (y te llega correo) si la landing o la API no responden, y lo cierra cuando vuelven.
- Servicio `respaldo-remoto` (rclone, perfil opcional): copia diario de respaldos y fotos a un almacenamiento externo, con 60 días de historial.

### Mi suscripción
- Nueva sección **Mi suscripción** en el menú (solo dueño, `/app/suscripcion`): plan y estado, fecha y días que quedan, uso contra límites (sucursales, usuarios, preguntas a la IA hoy y en el mes), planes con cobro en Mercado Pago, historial de pagos con folio y datos de facturación (RFC, razón social, régimen fiscal, CP, correo para facturas; columnas nuevas en `talleres`). `GET /taller/suscripcion` da el resumen.
- Ajustes ya no muestra los planes; tiene una liga a Mi suscripción. Mercado Pago y los correos de la prueba regresan a `/app/suscripcion`.
- En Ajustes, el logo de la sucursal muestra un recuadro de carga mientras descarga en lugar de "Sin logo".

### Ajustes al cobro y a los correos
- "Elegir plan" muestra "Abriendo Mercado Pago…" y bloquea los botones hasta que abre el pago; si se pide dos veces en 30 minutos se reutiliza la misma liga (columna `pagos_suscripcion.url`).
- La preferencia ya no manda el correo del comprador: con credenciales de prueba Mercado Pago rechaza mezclar un comprador real con un vendedor de prueba.
- El encabezado de los correos usa el logo real de Grabix en PNG (`/logo-correo.png`, con la palabra Grabix en Plus Jakarta Sans); si el correo oculta imágenes sale el texto "Grabix".

### Cobro de la suscripción con Mercado Pago
- Con `PAGOS_MODO=mercadopago` y `MERCADOPAGO_ACCESS_TOKEN`, "Elegir plan" en Ajustes abre Mercado Pago Checkout Pro (tarjeta, OXXO, SPEI). El plan se activa cuando el pago está aprobado: por el webhook `POST /api/pagos/mercadopago` o al regresar a Ajustes (`POST /taller/suscripcion/confirmar`). En los dos casos el pago se consulta en la API de Mercado Pago y se valida monto y moneda; cada pago se aplica una sola vez (tabla `pagos_suscripcion`).
- Los días que quedaban (de prueba o pagados) no se pierden: el periodo nuevo se suma al final.
- Con `PAGOS_MODO=demo` todo sigue como antes.

### Avisos de la prueba gratis
- Correo al dueño 3 días antes de que termine la prueba ("tu prueba termina en 3 días") y otro al terminar ("tu prueba terminó: tus datos siguen guardados"), con botón a elegir plan. Se revisa al arrancar y cada 6 horas; cada aviso se manda una sola vez por fecha de vencimiento (columna `talleres.avisoPrueba`), y si se extiende la prueba se vuelve a avisar. Las pruebas que terminaron hace más de 7 días no se avisan.

### Diseño de los correos
- Nueva plantilla para todos los correos del sistema: encabezado azul marino con el logo de Grabix y Elikar Systems, franja verde, botón verde, nota con borde de color y pie con soporte y la liga de la landing. Funciona en Gmail, Outlook y celular (tablas y estilos en línea).
- El correo de bienvenida toma los días de prueba de la configuración en lugar de decir 14 fijo.
- Producción manda los correos por Resend desde `no-responder@grabix.elikarsystems.com` (el dominio verificado).

### Editar y eliminar pagos
- En la venta, el dueño y el administrador pueden corregir (monto y forma de pago) o eliminar un pago con los íconos de cada renglón. El saldo y el enlace del cliente se actualizan solos y el cambio queda en la bitácora con el antes y el después.
- Si el pago ya entró en un corte de caja cerrado, no se deja cambiar para no descuadrar el corte; se registra una salida de caja o un ajuste.

### Anticipo desde la cotización
- Botón **Registrar anticipo** en la cotización: pide monto y forma de pago, la convierte en venta con ese pago en un solo paso y abre la venta. El pago entra al corte si la caja está abierta.
- El enlace de una cotización ya convertida muestra la venta (pagado, saldo, avance, diseño y comprobantes), así el cliente no necesita otro enlace. El PDF público también es el de la venta.

## 2026-10-30

### Precios del catálogo en cotizaciones en borrador
- Si cambias el precio de un producto o servicio, al abrir una cotización en **Borrador** aparece un aviso con los conceptos que tienen otro precio en el catálogo y el botón **Usar precios actuales**. No se cambia solo, para respetar precios negociados a mano. Las cotizaciones enviadas, aceptadas o rechazadas y las ventas no cambian.
- El costo y la ganancia ya se recalculaban con el catálogo al guardar.

### IA para insumos y artículos ya creados
- En Inventario, "Sugerir con IA" respeta el tipo elegido. Para un insumo propone la unidad y el costo de compra típico (sin minutos ni extras ni receta).
- El botón también aparece al editar un artículo existente; "Limpiar" deja los datos como estaban.

### Servicios con insumos y botón Limpiar en la IA
- Los servicios también pueden llevar insumos ("¿Qué insumos lleva?"), por ejemplo un grabado que incluye la libreta. Su costo se calcula con la receta y al venderlos se descuentan del inventario. Un servicio sin insumos sigue igual.
- La IA puede sugerir insumos también para servicios.
- Botón **Limpiar** en las sugerencias de la IA (Inventario, alta rápida y conceptos libres): regresa los campos a como estaban para preguntar de nuevo.

### Sugerir con IA al dar de alta un artículo
- En Inventario → Nuevo artículo, el botón **Sugerir con IA** propone tipo, línea, unidad, minutos de máquina, otros costos, la receta con insumos que ya existen y el precio de venta, con una nota de cómo lo calculó y el rango que se cobra en el mercado. Se pueden agregar detalles (medidas, material). Los campos quedan llenos para revisarlos; nunca se guarda solo.
- Usa los datos del taller: insumos con su costo, tarifa por minuto, margen objetivo y precios de artículos parecidos. Las recetas solo aceptan ids de insumos reales.
- **En cotizaciones y ventas:** al crear un producto o servicio desde el buscador ("Nuevo producto o servicio") también está el botón; guarda precio, costo, receta y minutos sugeridos. En un concepto libre, el botón con la chispa junto al precio propone el precio por pieza y deja debajo del renglón la explicación, el rango de mercado y el costo estimado (no sale en el PDF).
- `POST /api/asistente/sugerir-producto`, solo para roles que ven costos. Cuenta como una consulta del límite diario del asistente.

### Logo por sucursal e imágenes en cotizaciones
- **Logo:** en Ajustes → "Logo, cobro y condiciones por sucursal" se sube el logo (PNG, JPG o SVG; se guarda como PNG). Sale en el encabezado del PDF de notas y cotizaciones, en el enlace del cliente y como vista previa de WhatsApp cuando no hay otra imagen. Se puede usar el mismo en todas las sucursales.
- **Imágenes en la cotización:** hasta 8 por cotización, cada una con nota (el diseño sobre la taza, un boceto, un trabajo parecido). Se suben desde el editor o la vista previa. El cliente las ve en su enlace ("Así quedaría tu pedido"), la primera sale en la vista previa de WhatsApp y todas van al final del PDF en "Imágenes de referencia". Al convertirla en venta se ven en la venta y en la orden de Producción.
- En ventas o cotizaciones sin diseño ni imagen, la vista previa de WhatsApp usa el logo de la sucursal.

### Enlace del pedido para el cliente
- Cada venta y cotización tiene un enlace `/p/:token` que se manda por WhatsApp. El cliente ve su nota o cotización, el avance del pedido (Recibido, Diseño, En producción, Listo, Entregado), las fotos del trabajo terminado, los datos para transferir y el PDF, sin crear cuenta.
- **Aprobación de diseño:** el taller sube la prueba (JPG, PNG o SVG) desde Producción o la vista previa de la venta y la manda por WhatsApp. La imagen sale en la vista previa del enlace dentro del chat (etiquetas Open Graph con un JPEG ligero). El cliente aprueba o pide cambios en el enlace, o contesta "sí" y el taller lo registra con "Ya lo aprobó". Queda quién, cuándo y por qué medio. Subir un diseño pasa el pedido a "Esperando aprobación"; aprobarlo, a "En cola"; pedir cambios, a "Por diseñar".
- **Comprobantes:** el cliente sube la foto de su transferencia en el enlace. El taller la revisa en la vista previa de la venta y con "Ya llegó, registrar" se anota el pago como transferencia.
- **Cotizaciones:** el cliente puede aceptarlas desde el enlace (queda en la bitácora).
- El tablero de Producción marca "Diseño enviado", "Diseño aprobado", "Pidió cambios" y "Comprobante por revisar". El WhatsApp de "pedido listo" incluye el enlace.

## 2026-10-28 (panel)

### Super administrador
- Bitácora del panel y de los talleres, y accesos (intentos de entrar al panel y a los talleres, con IP y motivo, sin guardar la contraseña).
- Cuenta local del panel documentada en el README: `local-panel@grabix.test`. No es la de producción.
- Si ya habías entrado, abrir de nuevo el sistema se quedaba en blanco (NG0203). Ya entra directo al taller.

## 2026-10-28 (tarde)

### WhatsApp y cobro
- El mensaje de WhatsApp va compacto, sin renglones vacíos (14dc90c).
- El mensaje ya no repite las condiciones, porque van en la nota. El enlace dice "Ver nota" o "Ver cotización" en lugar de "PDF". Si la venta está liquidada dice "Pagado en su totalidad" y no muestra "Saldo: $0.00" (88bb881).
- Datos de cobro **por sucursal**: banco, titular, CLABE, cuenta, tarjeta, indicaciones de pago, % de anticipo para iniciar y condiciones de venta. Se capturan en Ajustes con vista previa. Aparecen en el PDF (recuadro "Datos para transferencia o depósito" y fila "Anticipo para iniciar" o "Falta para iniciar"), en WhatsApp y en la vista previa, con botones para copiar (254ef1e).

### Captura más rápida
- "+ Nuevo" dentro de los buscadores para dar de alta un cliente o un producto o servicio sin salir de la cotización o la venta. "+ Nueva" para crear una promoción y aplicarla. En Caja, cliente nuevo (bc0fb42).
- Los modales ya no se cierran al tocar afuera (bc0fb42).

### Fotos de trabajos
- Fotos del trabajo terminado por pedido, desde la orden en Producción o desde la vista previa de la venta. Se pueden tomar con la cámara o elegir de la galería. Se reducen en el teléfono antes de subirse y se ven en un visor con flechas o deslizando (3178751, bc0fb42).
- En Inventario, cada producto o servicio tiene la galería "Trabajos hechos" con las fotos de todos los pedidos que lo incluyeron.
- Se guardan en `FOTOS_DIR` (`./fotos` en el servidor) y solo se descargan con sesión.

### Caja
- Gerencia puede eliminar un corte de caja cerrado si escribe el motivo, que queda en la bitácora. Los cobros se conservan y solo se desligan del corte. Con la caja abierta se puede borrar una entrada o salida capturada por error (77ba8ab).

## 2026-10-28 (mañana)

### Producción
- Fase 1 del tablero: etapas (Por diseñar, Esperando aprobación, En cola, En máquina, Acabado y empaque, Listo para entregar), máquinas, responsable, urgentes, avance por pieza, minutos de máquina pendientes, indicadores, filtros, arrastrar y soltar en escritorio, pestañas en el teléfono y aviso de "pedido listo" por WhatsApp (c6c6a72).
- La orden se ve en una ventana (PDF, imprimir, WhatsApp) y se puede cancelar el pedido (abba5c7).

### Interfaz
- Vista previa de ventas y cotizaciones en una ventana (015875b).
- Encabezado igual en todos los módulos: icono, título y contexto (9123ec4).
- Indicador de carga: la G del logo cortándose con el láser, arriba al centro y en la pantalla de arranque (e0e3f5f, 459d64d).
- Validación de formularios: obligatorios marcados y errores en español bajo cada campo, tanto del navegador como del servidor (e20cba7).
- Tipografía unificada: una sola fuente y escala de tamaños (63a5e26).
- Promociones: el listado dice si está vigente, pausada, cuándo empieza o si terminó (2160b54).

### Caja y reportes
- Turnos de caja con apertura, entradas y salidas, corte con conteo por denominación y reportes de ventas (2861c7e, ff821bf).
- Pago combinado (efectivo, tarjeta y transferencia en una misma venta) (1e6d708).

### Otros
- WhatsApp a clientes con mensajes listos según lo que tienen pendiente (4086bfb).
- Bienvenida con recorrido guiado. Eliminación de cuenta con 30 días para arrepentirse (1f9d2ae).
- Listados con acciones rápidas y paginación (d6942bc).
- Inicio con saludo, animación del láser e indicadores (d863e11).
- PDF rediseñado con estilo sobrio de factura (5d7072d, 75a81c8).
- Producción en el VPS Contabo: landing y sistema en dominios separados, nginx del servidor y respaldos diarios de la base (8ec8024, 21f0261, abe9b6f).

## 2026-10-27

- Caja: punto de venta de mostrador con pantalla completa y atajos (0a7675c, 9728a12).
- Punto de venta, selectores con buscador, filtros por fecha y límite del cotizador de la landing (4fafa7a).
- Ventas y cotizaciones se abren en un modal sobre la lista (c4189a8).
- Asistente con IA por sucursal y rol, de solo lectura y con límite diario por plan (b6a1f3e).
- Landing nueva: cotizador, envío por WhatsApp, vista del sistema, cómo funciona y preguntas frecuentes (b1cc38e, 86aba48, ecb4c38).
- Selector de tema claro, oscuro o del sistema. Pantallas de entrar y crear cuenta rediseñadas, menú lateral colapsable y fuente Plus Jakarta Sans (f8a14a9).
- Seguridad de contraseñas, logo, modo oscuro, avisos, skeletons y confirmaciones (cac6b87).
- Diseño migrado a Tailwind CSS v4 (4e1caec, 08ef0eb).
- Correos de cuenta: activación, recuperación de contraseña e invitaciones (2f325f7).
- Base: API NestJS con talleres, sucursales, roles, inventario con recetas, cotizaciones, ventas, compras, PDF y estadísticas. Frontend Angular y Docker Compose (6f23960, 40b32bd).
