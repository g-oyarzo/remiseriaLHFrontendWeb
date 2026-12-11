# Remisería LH — Panel Web (Administrador)

Panel de administración de Remisería LH en React 19 + TypeScript + Vite 8, conectado a la API Laravel del backend (`/api/v1`) y a Laravel Reverb para tiempo real. Solo pueden ingresar cuentas con rol `administrador`.

Repo general del proyecto: [remiseriaLH-docs](https://github.com/MarianoSanchez16/remiseriaLH-docs.git)

## Puesta en marcha

Requisitos: Node 22+, y el backend levantado (`docker compose up -d` en `BackEnd/remiseriaLHBackend`, que publica la API en el puerto 8000 (`APP_PORT`) y Reverb en el 8080).

```bash
npm install
cp .env.example .env    # completar VITE_REVERB_APP_KEY con el REVERB_APP_KEY del backend
npm run dev             # http://localhost:5173
```

Con Docker: `docker compose up` (puerto 5174).

| Variable | Uso |
|---|---|
| `VITE_API_URL` | Base de la API, por ejemplo `http://localhost:8000/api/v1`. |
| `VITE_REVERB_APP_KEY`, `VITE_REVERB_HOST`, `VITE_REVERB_PORT`, `VITE_REVERB_SCHEME` | Conexión a Reverb. Vacías: el panel funciona sin actualizaciones en vivo. El origen del panel debe estar en `REVERB_ALLOWED_ORIGINS` (y en `CORS_ALLOWED_ORIGINS` en producción). |
| `VITE_MAP_TILES_URL`, `VITE_MAP_ATTRIBUTION`, `VITE_MAP_CENTER` | Teselas y centro del mapa (por defecto OpenStreetMap y La Plata). |
| `VITE_GEOCODING_URL`, `VITE_GEOCODING_COUNTRY` | Búsqueda de direcciones opcional (API compatible con Nominatim). Deshabilitada por defecto: no se envían direcciones a terceros sin configurarla. |

Todas las `VITE_*` terminan en el bundle del navegador: no poner secretos.

## Scripts

| Comando | Qué hace |
|---|---|
| `npm run dev` | Servidor de desarrollo. |
| `npm run build` | Chequeo de tipos (`tsc -b`, modo estricto) y build de producción en `dist/`. |
| `npm run lint` | ESLint. |
| `npm test` | Pruebas unitarias y de componentes (Vitest + Testing Library). |
| `npx vitest run src/test/integracion` | Pruebas contra el backend real (ver abajo). |

### Pruebas contra el backend real

Se saltean salvo que se definan las variables (usar solo con una base de desarrollo):

```bash
RLH_E2E_API_URL=http://localhost:8000/api/v1 RLH_E2E_TOKEN=<token Bearer de un admin> \
RLH_E2E_REVERB_KEY=<REVERB_APP_KEY> RLH_E2E_REVERB_HOST=localhost RLH_E2E_REVERB_PORT=8080 \
npx vitest run src/test/integracion
```

`RLH_E2E_ESCRITURA=1` agrega el flujo telefónico completo: cotiza, registra un viaje, verifica el evento `viaje.estado` por Reverb y lo cancela (el viaje queda cancelado en la base).

## Producción (imagen Docker)

`Dockerfile.prod` construye el panel con Vite y lo sirve con NGINX sin privilegios (puerto 8080, usuario no root). El TLS lo termina el proxy de entrada.

```bash
docker build -f Dockerfile.prod   --build-arg VITE_API_URL=https://api.<dominio>/api/v1   --build-arg VITE_REVERB_APP_KEY=<REVERB_APP_KEY>   --build-arg VITE_REVERB_HOST=api.<dominio> --build-arg VITE_REVERB_PORT=443 --build-arg VITE_REVERB_SCHEME=https   -t remiseria-lh/panel:<version> .

docker run -d -p 127.0.0.1:8090:8080   -e CSP_API_ORIGIN=https://api.<dominio>   -e CSP_WS_ORIGIN=wss://api.<dominio>   -e CSP_TILES_ORIGIN=https://*.tile.openstreetmap.org   remiseria-lh/panel:<version>
```

- Las `VITE_*` se fijan en el build (no son secretos). Las `CSP_*` completan la Content-Security-Policy al iniciar el contenedor (`deploy/nginx/default.conf.template`): deben incluir el origen de la API, el de Reverb (`wss://`), el de las teselas del mapa y, si se usa, el de geocodificación (`CSP_GEOCODING_ORIGIN`).
- Rutas del SPA con `try_files` (recargar `/viajes/12` funciona), `index.html` sin caché y `/assets/*` con caché inmutable; cabeceras `X-Frame-Options`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`.
- El origen del panel debe figurar en `CORS_ALLOWED_ORIGINS` y `REVERB_ALLOWED_ORIGINS` del backend.
- Verificado en local el 2026-12-01 (build, 200 en rutas profundas, cabeceras, 403 a archivos ocultos).

## Arquitectura

```text
src/
├── config/env.ts            Variables VITE_* tipadas
├── types/api.ts             Tipos de las respuestas reales de la API (enums, paginación, modelos)
├── services/                Acceso a la API, uno por dominio
│   ├── api.ts               Axios: base URL, Accept JSON, Bearer, timeout, 401 → sesión vencida
│   ├── http.ts              get/post/put/patch/del/descargar → siempre rechazan con ApiError
│   ├── errors.ts            ApiError: mensaje para el usuario + errores 422 por campo
│   ├── auth, conductores, flota (vehículos, marcas, clientes), tarifas (y zonas),
│   │   viajes, pagos (y comprobantes), reportes, geocoding
│   └── realtime/            Cliente del protocolo Pusher para Reverb + canales y eventos
├── context/                 Auth, Realtime (una conexión por sesión), Notificaciones
├── hooks/                   useApiQuery, useSubmit, useFiltrosUrl, useDebounce, useNow, useAutoReload
├── components/              common, forms, tables, feedback (toasts, confirmación, modal), layout, map
├── layouts/AdminLayout.tsx  Sidebar (260 px / compacto en tablet / cajón en móvil) + barra superior
├── features/<módulo>/       Pantallas por módulo
└── router/                  Rutas (pantallas con carga diferida) y guardia de administrador
```

Principios: los precios, el despacho y las transiciones de estado los decide el backend; el panel no calcula importes ni envía montos editados por el usuario (el cobro manual envía el `costo_final` del viaje y el backend lo valida al centavo). Los filtros de los listados viven en la URL.

## Pantallas y endpoints

| Módulo | Endpoints |
|---|---|
| Autenticación | `POST /auth/login`, `GET /auth/me`, `POST /auth/logout`, `POST /auth/refresh-token` (rotación a las 12 h), `POST /auth/password/olvide` y `/restablecer` (pantalla `/recuperar`), `PUT /auth/password` (botón de llave en la barra lateral). Token en `sessionStorage` (o `localStorage` con "mantener la sesión"). Una cuenta no administradora se rechaza y su token se revoca. |
| Dashboard | `GET /admin/reportes/estadisticas` (hoy), `GET /viajes?estado=…`, `GET /admin/conductores?estado=activo`, `POST /admin/viajes/{id}/reasignar`. Tiempo real: `admin.despacho` (`ubicacion.actualizada`, `busqueda.agotada`, `viaje.creado`, `viaje.estado`). |
| Viajes | `GET /viajes` (filtros `estado`, `tipo`, `fecha_desde`, `fecha_hasta`, `canal`, `conductor_id`, `cliente_id`), `GET /viajes/{id}`, `PATCH /viajes/{id}/cancelar`, `POST /admin/viajes/{id}/reasignar`, `POST /conductor/viajes/{id}/pago` (cobro manual del admin), `POST /viajes/{id}/pago/mercadopago`, `GET /viajes/{id}/comprobante`, `GET /pagos/mercadopago/configuracion`. Tiempo real: `viaje.{id}` (`viaje.estado`, `pago.actualizado`, `ubicacion.actualizada`). |
| Registro telefónico | `POST /viajes/cotizar`, `POST /admin/viajes/registrar` (con `cotizacion_id`), `GET /conductores/cercanos`, `GET /admin/clientes`. |
| Conductores | `GET/POST /admin/conductores`, `GET/PUT /admin/conductores/{id}`, `PATCH /admin/conductores/{id}/estado`, `GET /marcas`, `GET /admin/vehiculos`. |
| Clientes | `GET /admin/clientes?q=`, `GET /admin/clientes/{id}`, `POST /admin/clientes`, `PUT /admin/clientes/{id}`. |
| Vehículos | `GET/POST /admin/vehiculos`, `GET/PUT /admin/vehiculos/{id}`, `GET /marcas`. |
| Tarifas | `GET/PUT /admin/tarifas`, `GET /admin/tarifas/historial`. |
| Pagos | `GET /admin/pagos`, `PATCH /admin/pagos/{id}/conciliar`, `POST /admin/pagos/{id}/reintegrar`, `GET /admin/comprobantes`, `GET /admin/comprobantes/{id}/descargar`. |
| Reportes | `GET /admin/reportes/estadisticas`, `GET /admin/reportes/exportar?formato=pdf\|excel`. |
| Configuración | Recargo dinámico (`PUT /admin/tarifas`), zonas de contingencia (`GET/POST/PUT/DELETE /admin/zonas-tarifarias`), estado de Mercado Pago (`GET /pagos/mercadopago/configuracion`). |

## Limitaciones conocidas (dependen del backend)

- Los reportes no exponen el detalle de viajes paginado: el detalle está en las exportaciones PDF/XLSX.
- No hay endpoints para administrar usuarios administradores, datos de la empresa ni parámetros de despacho.
- La asignación de conductores es solo automática: la API no permite elegir el conductor de un viaje.
- El backend no expone geocodificación ni la geometría de la ruta: el mapa muestra puntos, no el recorrido por calles.
