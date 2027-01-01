# Desarrollo y despliegue

Node.js 22+:

```bash
npm ci
npm run dev
npm test
npm run build
npx playwright install --with-deps chromium webkit
npm run test:e2e
npm run test:e2e:webkit
```

El build copia los recursos Tesseract y PDF desde las dependencias y descarga los dos archivos ONNX oficiales PP-OCRv5 (detección móvil y reconocimiento latino) mediante curl. Comprueba SHA-256 antes de publicar; CI conserva los archivos verificados en caché. Los binarios no se versionan. PaddleOCR.js 0.4.2 y ONNX Runtime 1.24.3 están fijados: el adaptador habla con el worker empaquetado para evitar otra copia de OpenCV en el hilo de UI. El worker, los dos modelos y WASM se sirven desde la propia web en `paddle-ocr-v1/`; nunca se cargan al entrar en la app ni al leer un PDF con texto. El modelo ocupa aproximadamente 48 MiB sin compresión; la primera foto lo descarga y las siguientes reutilizan la caché del navegador. Se ejecuta en WASM de un hilo, sin requerir aislamiento COOP/COEP, y al terminar o cancelar se libera el worker. Tesseract local sigue disponible ante fallos o una lectura incierta. Para actualizar SDK, worker o modelos, cambiar juntos las versiones, hashes, nombre de directorio y caché del service worker, y ejecutar las pruebas de inferencia real. Los archivos/fotos de usuarios no se descargan ni se envían a ningún servidor de análisis. El workflow verifica unidades, build y las pruebas de navegador antes de desplegar. La suite WebKit usa el motor de Safari con dimensiones móviles y verifica fotos JPEG con EXIF, PDF, lector alternativo, errores de descarga, funcionamiento offline, cachés versionadas y preparación de Auth. No sustituye una comprobación de inicio de sesión real en una PWA instalada en iOS.

En Settings → Pages → Build and deployment → Source, selecciona GitHub Actions. El workflow se puede ejecutar manualmente desde Actions y se ejecuta en cada push a main.

Stack: React, TanStack Query, TypeScript, Vite, ZXing, PaddleOCR.js, ONNX Runtime Web, Tesseract.js, PDF.js, Vitest y Playwright.


## Consultas y caché

- Claves de búsqueda con texto normalizado y país; páginas con `useInfiniteQuery`. Las fichas se consultan mediante `fetchQuery` por código de barras.
- Página y ficha comparten los campos completos obtenidos de Open Food Facts. Las filas se valoran localmente con el perfil activo; no se realiza una petición por fila. Una ficha parcial se completa al abrirla y actualiza las listas.
- Caché en memoria con deduplicación, cancelación mediante AbortSignal y expurgo de consultas inactivas a los 30 minutos. No hay peticiones por pulsación, cambio de foco o reconexión ni reintentos automáticos; un 429/503 respeta Retry-After.
- IndexedDB conserva las páginas 24 horas y fichas 7 días como datos recientes; hasta 30 días de respaldo, identificados como antiguos si no se pueden actualizar. Límite de 500 entradas, lectura y escritura por lotes. La frescura en memoria respeta la fecha de recuperación original.
- El buscador local mantiene un índice y una caché LRU de 64 consultas; las valoraciones de alimentos se memorizan por nombre y preferencias, limitadas a 512 entradas.


## Firebase: cuenta y sincronización

### Configuración del build

En GitHub: Settings → Secrets and variables → Actions. Crea el secret de repositorio
`VITE_FIREBASE_API_KEY` y las variables de repositorio `VITE_FIREBASE_AUTH_DOMAIN`,
`VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_STORAGE_BUCKET`, `VITE_FIREBASE_MESSAGING_SENDER_ID`
y `VITE_FIREBASE_APP_ID`, con los valores de la configuración Web del proyecto Firebase.
No hace falta `measurementId` (Analytics no se utiliza). Actions inyecta los valores solo
durante el build de publicación y no despliega si falta alguno. Las pruebas de emulador
usan exclusivamente la configuración demo; las PR prueban un build de invitado sin secretos.

En local, copia `.env.example` a `.env.local` y rellena los valores para usar cuentas reales;
sin ellos, la app funciona como invitado. El archivo local no debe versionarse. La configuración
Web termina en el JavaScript público: el secret de Actions evita versionarla, no sustituye
las reglas de Firestore, las restricciones de API ni App Check.


- Firebase Auth (Google) mediante el SDK modular y una ventana iniciada por una acción del usuario. La app sigue siendo utilizable como invitado y no inicia Analytics. Auth restaura la sesión local con la misma cadena de persistencia del SDK; En navegadores normales, solo carga el iframe de Google al solicitar acceso o reautenticación. En PWA instalada, `getAuth()` prepara el resolver antes de habilitar el acceso (igual que Workout Tracker), porque Safari puede perder la activación del usuario al inicializarlo durante la pulsación. Esta preparación es únicamente Auth y no lee ni escribe Firestore sin sesión y consentimiento. Google autenticado deberá tener el dominio `sergiolms.github.io` autorizado en Authentication.
- Datos locales separados por UID, invitados con los datos anteriores; migración voluntaria sin tocar cuentas ajenas. La sesión se conserva con la persistencia del SDK. Cerrar sesión oculta la copia de la cuenta en el dispositivo; no la elimina. Eliminar cuenta exige reautenticación y elimina la copia remota antes de borrar la identidad Firebase; no elimina la cuenta de Google. En caso de fallo no se asegura la eliminación remota.
- Sincronización de perfil, historial (hasta 100 consultas) y favoritos únicamente tras consentimiento explícito por dispositivo. Se utiliza Firestore Lite, un documento `cie_private_v1/{uid}` y transacciones de tres vías (última base compartida, local y remoto). Los cambios se agrupan 800 ms; se consulta al iniciar la sesión, reconectar, regresar a la app (mínimo 60 s entre lecturas por foco), o pulsar sincronizar. No hay un stream o una petición por alimento, ni se replica la caché de Open Food Facts. La copia local sigue disponible ante errores. No es sincronización instantánea entre dos pantallas abiertas: recuperar al volver o pulsar «Sincronizar ahora». 
- El perfil tiene esquema estricto, y el historial y los favoritos son snapshots JSON opacos de hasta 180.000 bytes por conjunto (sin truncar datos silenciosamente); se validan al codificar y decodificar. No contienen permisos ni roles, no se usan como consultas. Las fotos y los archivos originales no se suben; sí se guarda el texto de las cartas analizadas si se activa la sincronización. No se guarda ningún token de Google en Firestore.
- Cloud Sync requiere publicar primero `firestore.rules` desde la consola del proyecto; GitHub Actions despliega Pages, **no** las reglas al proyecto real. Nunca utilizar reglas abiertas. La edición de reglas debe entrar en el repositorio y pasar el emulador. El propietario ha confirmado la publicación de las reglas y `CLOUD_SYNC_AVAILABLE` está activa. Cada cuenta sigue necesitando consentimiento explícito para sincronizar. El modo emulador utiliza un proyecto demo distinto, y solo se puede activar en un build explícito servido desde localhost.

Pruebas reproducibles (Java 21+, Node 22+):

```bash
npm run test:rules
VITE_FIREBASE_EMULATOR=1 npm run build
TEST_FIREBASE_EMULATOR=1 npm run test:firebase
npm run build  # siempre generar de nuevo el build de producción
```

La prueba de cuenta usa identidad Google ficticia del emulador (no depende de un usuario real ni de una ventana OAuth remota). Para validar el popup real, probar con una cuenta de Google voluntariamente en el dominio publicado, también en Safari iOS y modo PWA.

### Auditoría de reglas para producción

Las reglas deniegan por defecto todos los caminos excepto obtener, modificar y borrar el documento exacto asociado al UID de una identidad Google verificada. Se comprueba tanto create como update, incluyendo campos obligatorios, valores permitidos, tamaños, esquema y timestamp del servidor; se rechazan listados, subcolecciones y roles/propietarios manipulados. El emulador prueba la separación entre dos cuentas, ausencia de sesión, proveedores no permitidos, email sin verificar, payloads inválidos y escrituras con campos ajenos. El contenido interno de un snapshot JSON lo valida el cliente, no el lenguaje de reglas; un propietario malicioso podría corromper su propio snapshot sin ampliar privilegios ni exponer datos de otro usuario. Un caso inválido en lectura se informa y no se sobrescribe silenciosamente.

Limitaciones a revisar antes de difusión general: App Check para reducir abuso de API, restricciones de la clave pública a servicios Firebase, alertas de cuota, política de privacidad y retención, y preferiblemente un **dominio/subdominio exclusivo**. La ruta `sergiolms.github.io/can-i-eat/` comparte el origen (incluidos almacenamientos locales y sesión) con otras páginas servidas bajo `sergiolms.github.io`; no hay aislamiento de seguridad por ruta. Un subdominio dedicado puede conservar GitHub Pages como alojamiento. Las reglas no garantizan protección contra scripts comprometidos en el mismo origen ni suplantación de una sesión válida. 

## Arquitectura: vertical slices

```text
src/
  app/                 Composition root, shell, navegación, ciclo de vida PWA y estilos globales
  features/
    home/              Entrada rápida y composición de las búsquedas
    food-safety/        Motor determinista, catálogo, datos, fuzzy finder y valoraciones
    guide/             Guía y fila de alimento reutilizable
    products/          API OFF, consultas, IndexedDB, búsqueda, etiqueta y escáner
    menu/              Lectura OCR/PDF, corrección local, separación de platos y ajuste opcional
    results/           Proyección y presentación de resultados, grupos y avisos
    profile/           Edición de preferencias
    saved/             Favoritos, historial y construcción de consultas
    account/           Auth, persistencia por UID, consentimiento y sincronización
  shared/              Contratos de dominio, UI reutilizable, utilidades y cliente de consultas
```

- Las dependencias apuntan de `app` a las funcionalidades, y de cada funcionalidad a otras funcionalidades
  mediante su `index.ts` o a `shared`. No se importan detalles internos de otras slices; `shared` no conoce
  ninguna funcionalidad. No hay ciclos. `tests/architecture.test.ts` comprueba estas restricciones,
  incluidas las importaciones dinámicas, en cada ejecución de CI. Las pruebas unitarias pueden acceder a
  detalles internos para aislarlos.
- Los componentes reciben datos y acciones; los hooks encapsulan búsqueda, escaneo, OCR, navegación y
  persistencia. El workspace se remonta al cambiar el UID para evitar arrastrar estado de otra cuenta.
- La política de red y caché de productos vive en la slice `products`. El índice fuzzy y el diccionario
  OCR se inicializan bajo demanda; el modelo de carta calcula cada valoración una vez y agrupa por estado.
  Los modelos de OCR y el SDK de escáner siguen cargándose dinámicamente.
- Las pruebas UI interceptan las peticiones a Firebase de producción; el test invitado comprueba que no
  se intenta acceder a Firestore. Las pruebas de cuenta y reglas se ejecutan contra los emuladores.
- La semántica de seguridad alimentaria, esquema de Firestore, claves de almacenamiento existentes,
  y navegación se mantienen. No hay migración de datos ni cambios de las variables de Actions.
- Los tokens y estilos generales están en `app/styles`; el diálogo reutilizable y los estilos de perfil, cuenta y las pantallas revisadas viven junto a sus componentes. El diálogo tiene un cuerpo desplazable independiente de la cabecera y el pie, con un botón de envío asociado al formulario.

## Lectura de cartas

El OCR interpreta los platos y abre los resultados automáticamente. Se reparan errores visuales claros; las alternativas ambiguas y líneas de baja confianza se señalan por plato y nunca se usan para eliminar riesgos identificados. El ajuste opcional permite confirmar una lectura o editar, añadir y eliminar platos; la valoración, el historial y los favoritos se actualizan manteniendo la identidad de la consulta. No se guarda la imagen ni se usa IA remota. La confianza OCR no prueba que una carta esté completa.

### Interpretación local opcional y enlaces

La carta web/PDF se lee mediante HTTPS y CORS desde el navegador, sin proxy ni credenciales. El adaptador de Qamarero consulta exclusivamente el menú público del modo local, con dos operaciones GraphQL de lectura fijas, sin credenciales ni parámetros de seguimiento; no ejecuta scripts externos. Conserva los alérgenos declarados como metadatos de cada plato y omite productos ocultos. Si el proveedor cambia su API o el origen no autoriza la lectura, se puede importar una captura o el archivo. El modelo MiniLM multilingüe cuantizado se ejecuta en un worker con WASM, con descarga inicial del modelo público y caché del navegador. Las referencias vectoriales se generan con `node scripts/generate-menu-embeddings.mjs` solo cuando cambia el vocabulario de recetas o el modelo fijado. Las hipótesis no confirman ingredientes ni sustituyen las reglas; nunca eliminan avisos. El runtime se prepara junto con OCR en `npm run build`.
