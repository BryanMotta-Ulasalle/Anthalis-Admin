# Guía de traspaso a producción · Panel Administrativo Anthalis

Documento de referencia para trasladar todo el trabajo validado en el entorno de prueba (`Anthalis-Admin`, desde el commit base `bd3133f` hasta `84102e9`) hacia el repositorio oficial de **Florería Anthalis** (`anthalis-oficial`) conectado a las cuentas oficiales de **Firebase**, **Cloudinary** y **Cloudflare Pages**.

> [!IMPORTANT]
> Cuando el cliente apruebe el panel, la forma más rápida y segura de hacer el traspaso es **abrir ambas carpetas (`anthalis-oficial` y `anthalis-admin`) en el mismo workspace** para comparar diferencias, conservar cambios recientes de la web oficial e integrar solo lo necesario sin sobrescribir nada a ciegas.

---

## 1. Resumen de lo construido en este entorno

- **Panel administrativo en `/admin`** (lazy-loaded en `src/pages/Admin.jsx`, sin afectar el bundle de la tienda pública).
- **Sistema visual *Sillar de noche*** alineado con Figma (`01 · Design System`, `02 · Móvil 390px`, `03 · Escritorio 1440px`), responsive para móvil y escritorio.
- **Jerarquía real del negocio:**
  - **Categorías** (`categorias_principales`): 4 registros (*Colecciones*, *Regalos y ocasiones*, *Eventos*, *Tipos de arreglo*).
  - **Subcategorías** (`categorias`): 20 registros vinculados por `categoria_padre`.
  - **Productos** (`productos`): 34 registros exactos del Excel oficial (se eliminaron los 21 antiguos).
- **Módulos incluidos:**
  - **Productos:** KPIs clicables, búsqueda y filtro agrupado por categoría, filtros rápidos (`Todos`, `Visibles`, `Ocultos`, `Destacados`, `Agotados`, `En oferta`, `Por cotizar`), edición rápida de precio inline (`Enter` guarda, `Escape` cancela), *Deshacer*, duplicar, editor en 4 pestañas (`Básico`, `Precios`, `Flores`, `Extras`) con vista previa en vivo, guardado rápido en cabecera y recorte cuadrado 1:1 opcional al subir fotos.
  - **Categorías y Subcategorías:** pestañas segmentadas, filtro por categoría con conteos, enlaces clicables `N subcategorías →`, reordenamiento seguro incluso estando filtrado, swatches de color, vista previa de foto + *Quitar foto*, edición en línea debajo de cada fila y enlace directo `↗` a `/catalogo`.
  - **Carrusel:** reordenamiento (flechas y drag-and-drop), insignia **`En portada`** en las primeras 6 tarjetas activas con imagen, alerta **`Sin foto`**, vista previa (foto personalizada vs heredada) y edición en línea.
  - **Momentos:** subida directa desde celular, recorte 1:1 opcional, selector directo de posición (`Pos. 1..N`) + flechas, *Quitar foto* y edición en línea a ancho completo.
  - **Portada:** vista previa en vivo del hero y contadores de caracteres.
  - **Negocio y FAQ:** pestañas `Negocio` | `Información` | `FAQ` (sin sección de respaldo JSON, descartada por UX para el cliente), textos de prueba ya reemplazados por redacción final y edición en línea en FAQ.
- **Lectura con caché por versión (`_meta.version`)** e hidratación síncrona en el primer render (`readInitialCatalogFromCache`) para evitar parpadeo de imágenes antiguas al recargar.
- **Subida firmada a Cloudinary** mediante Cloudflare Pages Function (`/api/cloudinary-sign`) usando Web Crypto SHA-1.
- **Seguridad reforzada:** verificación *fail-closed* en cliente y servidor, reglas de Firestore por correo autorizado, bloqueo de edición de `slug`/`id` en registros existentes, protección de cambios sin guardar en todas las secciones y cabeceras HTTP de seguridad.
- **Calidad:** **96/96 pruebas unitarias** pasando (`npm test`) y build limpio con code-splitting (`npm run build`).

---

## 2. Inventario exacto de archivos (`git diff bd3133f..HEAD`)

### A. Archivos nuevos — copiar tal cual (33 archivos)

**Configuración, reglas, servidor y scripts:**
- `.env.example`
- `firestore.rules`
- `functions/api/cloudinary-sign.js`
- `public/_headers`
- `public/_redirects`
- `scripts/migrate-to-firestore.mjs`
- `docs/Panel-Administrativo.md`

**Librerías de Firebase, caché y Cloudinary:**
- `src/lib/firebase.js`
- `src/lib/catalogStore.js`
- `src/lib/cloudinaryUpload.js`

**Página y feature del panel administrativo:**
- `src/pages/Admin.jsx`
- `src/features/admin/admin.css`
- `src/features/admin/auth.js`
- `src/features/admin/productModel.js`
- `src/features/admin/sectionsModel.js`
- `src/features/admin/AdminIcons.jsx`
- `src/features/admin/AdminLogin.jsx`
- `src/features/admin/AdminShell.jsx`
- `src/features/admin/AdminToast.jsx`
- `src/features/admin/ConfirmDeleteButton.jsx`
- `src/features/admin/ProductsManager.jsx`
- `src/features/admin/ProductEditor.jsx`
- `src/features/admin/ProductCardPreview.jsx`
- `src/features/admin/CollectionsManager.jsx`
- `src/features/admin/CarouselManager.jsx`
- `src/features/admin/MomentsManager.jsx`
- `src/features/admin/HomeEditor.jsx`
- `src/features/admin/BusinessFaqManager.jsx`

**Pruebas unitarias nuevas:**
- `tests/adminAuth.test.js`
- `tests/adminProductModel.test.js`
- `tests/adminSectionsModel.test.js`
- `tests/catalogStore.test.js`
- `tests/cloudinarySign.test.js`

### B. Archivos existentes — integrar con cuidado (17 archivos)

No sobrescribas estos archivos a ciegas si `anthalis-oficial` recibió cambios recientes; aplica **únicamente** la integración indicada en cada uno:

| Archivo | Qué integrar exactamente |
| --- | --- |
| `package.json` | Añadir dependencia `"firebase": "^13.5.1"` y script `"migrate": "node scripts/migrate-to-firestore.mjs"`. |
| `package-lock.json` | Regenerar con `npm install` tras actualizar `package.json`. |
| `vite.config.js` | Añadir `manualChunks` para separar `firebase-auth`, `firebase-firestore` y `firebase-core`. |
| `.gitignore` | Asegurar `.env.local` (y `.netlify` si aplica). |
| `src/styles/index.css` | **Crítico para Tailwind v4:** envolver los resets globales (`*, html, body, h1..ul, img, a, button, input, select, textarea, button:disabled, ::selection, :focus-visible, h1..h3, p`) dentro de `@layer base { ... }`. Sin esto, `button { border: 0; background: none; padding: 0; }` anula todas las utilidades de Tailwind en `/admin`. |
| `src/utils/navigation.js` | Exportar `adminUrl = '/admin'` y añadir `admin: /^\/admin(?:\/.*)?$/.test(url.pathname)` en `readRoute(location)`. |
| `src/utils/presentation.js` | Añadir `formatWhatsAppLabel(phone, fallback = '')` para formatear números peruanos (`519XXXXXXXX` → `9XX XXX XXX`). |
| `src/utils/content.js` | Permitir URLs HTTPS públicas de Cloudinary en `momentos` además de claves locales (`!idValid(row.imagen) && !cloudinaryImageUrl(row.imagen)`). |
| `src/hooks/useContent.js` | Hidratar síncronamente desde `readInitialCatalogFromCache()` al iniciar, consultar `loadCatalogFromFirestore()` cuando Firebase esté configurado (con respaldo a Google Sheets / local) y escuchar `CATALOG_UPDATED_EVENT` para reflejar guardados del panel al instante. |
| `src/App.jsx` | Hacer `const AdminPage = lazy(() => import('./pages/Admin.jsx'))`, renderizar `<Suspense><AdminPage content={content} /></Suspense>` cuando `route.admin` sea `true`, y usar `whatsapp: businessValues.whatsapp || businessWhatsApp`. |
| `src/layout/Header.jsx` | Mostrar `business.descriptor || 'Florería en Arequipa'` en la nota del menú lateral. |
| `src/layout/Footer.jsx` | Usar `formatWhatsAppLabel(business.whatsapp, businessPhoneLabel)` y renderizar el enlace de **Instagram** si `business.instagram` no está vacío. |
| `src/config/catalog.json` | **Verificar antes de reemplazar:** comparar contra el `catalog.json` oficial. En este repo tiene exactamente los **34 productos**, **20 subcategorías** y las **5 preguntas** ya sin textos de prueba. |
| `tests/catalog.test.js` | Aserciones actualizadas a **34 productos**, **20 subcategorías** y verificación anti-textos-de-prueba en `preguntas`. |
| `tests/catalog-labels.test.js` | Reemplazo de referencia legacy `suspiros` → `reyna` y exclusión explícita de `premium`/`buchon` en la prueba de CSV antiguo. |
| `tests/general-catalog.test.js` | Reemplazo de referencias legacy `aniversarios`/`suspiros` → `aniversario`/`princesa` (`princesa-pm1`). |
| `tests/personalization.test.js` | Atributos actualizados de `princesa-pg2` (`redondo`, `rosado`, `rosado`) y exclusión de `peluche_incluido` en la prueba de CSV antiguo. |

### C. Archivos eliminados (1 archivo)
- `netlify.toml` (eliminar en `anthalis-oficial` solo si ya migró por completo a Cloudflare Pages).

---

## 3. Infraestructura oficial (paso a paso)

### A. Firebase oficial (cuenta del proyecto/cliente)
1. Crear el proyecto en [Firebase Console](https://console.firebase.google.com/) (plan gratuito **Spark**).
2. **Registrar app Web** → copiar `firebaseConfig` (`apiKey`, `authDomain`, `projectId`, `storageBucket`, `messagingSenderId`, `appId`).
3. **Authentication:**
   - Habilitar **Correo electrónico / contraseña** y **Google**.
   - En **Usuarios**, crear o verificar la cuenta real de la dueña de Anthalis (y tu correo de soporte si aplica).
   - En **Configuración → Dominios autorizados**, agregar **únicamente** los dominios reales en uso (el `.pages.dev` oficial y, si existe, el dominio propio).
4. **Cloud Firestore:**
   - Crear base de datos en modo producción (región recomendada `nam5` o la más cercana a Sudamérica, ej. `southamerica-east1`).
   - En **Reglas**, publicar el contenido de `firestore.rules` reemplazando `"admin@anthalis.pe"` por el **correo real de la dueña** (puedes listar varios correos dentro del arreglo si tú también administrarás):
     ```rules
     allow write: if request.auth != null
       && request.auth.token.email in [
         "correo-duena@gmail.com"
       ];
     ```
   - *Opcional recomendado:* si la cuenta entra con Google o ya verificó su correo, añadir `&& request.auth.token.email_verified == true`.
5. **Google Cloud Console (restricción de la API Key):**
   - Ir a **APIs y servicios → Credenciales** del proyecto oficial → editar **Browser key (auto created by Firebase)**.
   - En **Restricciones de API**, seleccionar **Restringir clave** y dejar marcadas **solo estas 4 APIs**:
     - `Cloud Firestore API`
     - `Firebase Installations API`
     - `Identity Toolkit API`
     - `Token Service API`
   - **Importante:** dejar **Restricciones de aplicaciones** en **Ninguno**. *¿Por qué?* Porque la misma `VITE_FIREBASE_API_KEY` se usa también desde el servidor (`functions/api/cloudinary-sign.js`) y desde `npm run migrate`, que no envían cabecera `Referer`; si activas restricción por sitio web en esa clave única, bloquearías la subida de fotos a Cloudinary.

### B. Cloudinary oficial (cuenta que ya usa la web oficial)
1. Entrar a la cuenta oficial de Cloudinary → **Settings → API Keys**.
2. Copiar:
   - `Cloud name` (en la web actual las 34 fotos existentes apuntan a `x58pjxwa`).
   - `API Key`.
   - `API Secret`.
3. Todas las fotos nuevas que se suban desde `/admin` se guardarán en las carpetas permitidas dentro de esa misma cuenta oficial:
   - `anthalis/productos`
   - `anthalis/colecciones`
   - `anthalis/carrusel`
   - `anthalis/momentos`

### C. Cloudflare Pages oficial
1. En **Build & deployments**:
   - Build command: `npm run build`
   - Build output directory: `dist`
2. En **Settings → Variables and Secrets** cargar las **10 variables de entorno**:

| Variable | Tipo | Dónde sale / valor |
| --- | --- | --- |
| `VITE_FIREBASE_API_KEY` | Plaintext | `firebaseConfig.apiKey` del proyecto oficial |
| `VITE_FIREBASE_AUTH_DOMAIN` | Plaintext | `firebaseConfig.authDomain` |
| `VITE_FIREBASE_PROJECT_ID` | Plaintext | `firebaseConfig.projectId` |
| `VITE_FIREBASE_STORAGE_BUCKET` | Plaintext | `firebaseConfig.storageBucket` |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | Plaintext | `firebaseConfig.messagingSenderId` |
| `VITE_FIREBASE_APP_ID` | Plaintext | `firebaseConfig.appId` |
| `VITE_CLOUDINARY_CLOUD_NAME` | Plaintext | `Cloud name` oficial (ej. `x58pjxwa`) |
| `CLOUDINARY_API_KEY` | Plaintext | `API Key` del Cloudinary oficial |
| `CLOUDINARY_API_SECRET` | **Secret (encriptado)** | `API Secret` del Cloudinary oficial |
| `VITE_ADMIN_EMAIL` | Plaintext | **Obligatoria** (comportamiento *fail-closed*). Correo exacto autorizado (debe coincidir con `firestore.rules`). |

> [!WARNING]
> **Si falta `VITE_ADMIN_EMAIL`** (o `ADMIN_EMAIL`), tanto el login (`/admin`) como `/api/cloudinary-sign` **denegarán todo acceso** por seguridad (*fail-closed*). Verifica también que `ADMIN_EMAIL` no tenga espacios extra.

> [!NOTE]
> `functions/api/cloudinary-sign.js` se despliega automáticamente con Cloudflare Pages y lee las variables de entorno desde `env.*`. Después de agregar o cambiar cualquier variable en Cloudflare, **dispara un nuevo deploy** (*Retry deployment* o `git push`).

---

## 4. Migración inicial de datos a Firestore oficial

1. Crear `.env.local` en `anthalis-oficial` con las **credenciales oficiales** (basándote en `.env.example`; nunca lo subas a Git).
2. Confirmar que `src/config/catalog.json` en `anthalis-oficial` contiene los datos vigentes (productos, categorías, subcategorías, portada, negocio, información, preguntas, momentos y carrusel).
3. Ejecutar la migración completa de las 9 secciones:
   ```bash
   npm run migrate
   ```
   *(El script pedirá el correo y contraseña del usuario administrador de Firebase oficial.)*
4. Si en el futuro necesitas actualizar **solo una pestaña** sin sobrescribir las demás:
   ```bash
   npm run migrate -- --section=productos
   npm run migrate -- --section=categorias
   npm run migrate -- --section=preguntas
   ```
   Cada ejecución actualiza `catalog/_meta.version` para invalidar la caché local de clientes y panel al instante.

---

## 5. Checklist de verificación post-traspaso

- [ ] `npm test` pasa completo (96/96 o más pruebas en verde).
- [ ] `npm run build` compila limpio sin errores ni warnings de chunks.
- [ ] Abrir `https://<dominio-oficial>/admin` en celular y escritorio:
  - [ ] Login funciona con el correo oficial (correo/clave y Google).
  - [ ] Un correo **no autorizado** es rechazado inmediatamente y se cierra sesión.
  - [ ] Aparecen los **34 productos**, **4 categorías / 20 subcategorías** y las **5 preguntas** sin textos de prueba.
  - [ ] Editar un precio rápido con `Enter` guarda y se refleja en la tienda pública al abrir el enlace `↗`.
  - [ ] Subir una foto en **Productos** o **Momentos** devuelve HTTP 200 desde `/api/cloudinary-sign` y la URL nueva pertenece al **Cloud Name oficial**.
  - [ ] Recargar la tienda no muestra parpadeo de imágenes antiguas.
  - [ ] Las cabeceras de respuesta incluyen `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Permissions-Policy` y `X-Robots-Tag: noindex, nofollow` en `/admin`.
- [ ] Eliminar o archivar el entorno de prueba (`anthalis-admin`) si ya no se necesita.
- [ ] Al entregar a la dueña: completar horario definitivo, Instagram y precios pendientes directamente desde `/admin`.

---

## 6. Prompt listo para iniciar el traspaso con Antigravity

Cuando el cliente confirme, abre **`anthalis-oficial`** y **`anthalis-admin`** juntos en el mismo workspace y envía este mensaje:

```text
El cliente aprobó el panel administrativo. Quiero traspasar todo lo avanzado en
Anthalis-Admin hacia el repositorio oficial anthalis-oficial siguiendo
docs/Traspaso-Produccion.md.

Primero compara ambos repositorios para no sobrescribir cambios recientes de
anthalis-oficial, copia los archivos nuevos del panel, integra cuidadosamente los
archivos compartidos (especialmente @layer base en src/styles/index.css,
src/App.jsx, src/hooks/useContent.js, src/utils/content.js, navigation.js,
presentation.js, Header.jsx, Footer.jsx, package.json y vite.config.js),
verifica npm test y npm run build en anthalis-oficial y luego dame los pasos
finales para configurar Firebase, Cloudinary y Cloudflare Pages oficiales.
```
