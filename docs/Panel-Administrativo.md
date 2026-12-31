# Panel Administrativo de Anthalis (`/admin`)

Panel móvil-first integrado en el mismo proyecto React + Vite + Tailwind v4 con carga diferida (`React.lazy`). Permite administrar las 9 secciones del catálogo sin editar hojas de cálculo manualmente.

## Arquitectura

- **Base de datos y autenticación:** Firebase (Cloud Firestore + Firebase Auth, plan Spark gratuito sin pausas por inactividad).
  - Cada sección se guarda en `catalog/<seccion>` (`negocio`, `portada`, `carrusel`, `categorias_principales`, `categorias`, `productos`, `informacion`, `preguntas`, `momentos`).
  - `catalog/_meta` almacena `version` para que los visitantes reutilicen la caché local en `localStorage` con 1 sola lectura de verificación cuando no hubo cambios.
  - Si Firestore no está configurado o falla temporalmente, la tienda cae automáticamente al respaldo (`Google Sheets` / `src/config/catalog.json`).
- **Imágenes:** Cloudinary + Cloudflare Pages Function [functions/api/cloudinary-sign.js](../functions/api/cloudinary-sign.js).
  - Antes de subir, el navegador comprime y convierte la foto a WebP (máx. 1254 px, con recorte cuadrado 1:1 opcional) en [src/lib/cloudinaryUpload.js](../src/lib/cloudinaryUpload.js).
  - La función valida el token de Firebase Auth contra `VITE_ADMIN_EMAIL` / `ADMIN_EMAIL` y genera la firma SHA-1 con Web Crypto API sin exponer `CLOUDINARY_API_SECRET`.

## Módulos en `/admin`

1. **Productos:** buscador, filtros por colección y estado, switches rápidos (`Visible` / `Disponible`), editor por 4 pestañas (*Básico*, *Precios*, *Flores*, *Extras*) y vista previa en vivo de la tarjeta.
2. **Colecciones:** gestión de subcategorías (`categorias`) y categorías principales (`categorias_principales`), foto, orden (`↑`/`↓`) y visibilidad.
3. **Carrusel:** hasta 6 tarjetas activas vinculadas a productos o colecciones con orden visual.
4. **Momentos:** galería de entregas con subida directa de fotos a Cloudinary.
5. **Portada:** edición de textos de portada e historia con vista previa del encabezado.
6. **Negocio y FAQ:** WhatsApp, dirección, enlaces, bloques informativos y preguntas frecuentes.

## Desarrollo local

- **Solo frontend + Firestore:** `npm run dev` → abrir `http://127.0.0.1:5173/admin`.
- **Frontend + Firestore + subida a Cloudinary:** `npx wrangler pages dev dist` (tras `npm run build`) para probar la Cloudflare Pages Function `/api/cloudinary-sign` en local.
- **Migración inicial de `catalog.json` a Firestore:** `npm run migrate`.

## Despliegue en Cloudflare Pages

1. Entra a **Cloudflare Dashboard → Workers & Pages → Create → Pages → Connect to Git**.
2. Selecciona el repositorio `Anthalis-Admin` (rama `main`):
   - **Framework preset:** `Vite`
   - **Build command:** `npm run build`
   - **Build output directory:** `dist`
3. En **Settings → Environment variables** (Production y Preview), agrega las 10 variables de [`.env.example`](../.env.example). Marca `CLOUDINARY_API_SECRET` como *Secret* (las `VITE_*` pueden quedar normales).
4. La función [functions/api/cloudinary-sign.js](../functions/api/cloudinary-sign.js), las rutas SPA de [public/_redirects](../public/_redirects) y las cabeceras de [public/_headers](../public/_headers) se activan automáticamente.
5. En **Firebase Console → Authentication → Configuración → Dominios autorizados**, agrega tu dominio `*.pages.dev` (y tu dominio propio si lo conectas).
6. Verifica en **Firestore → Reglas** que el correo de administrador coincida con `firestore.rules`.
