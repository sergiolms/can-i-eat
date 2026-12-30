# Desarrollo y despliegue

Node.js 22+:

```bash
npm ci
npm run dev
npm test
npm run build
npx playwright install chromium
npm run test:e2e
```

El build copia los modelos OCR y recursos PDF desde las dependencias, sin enviarlos a un servidor de análisis. El workflow verifica unidades, build y las pruebas de navegador antes de desplegar.

En Settings → Pages → Build and deployment → Source, selecciona GitHub Actions. El workflow se puede ejecutar manualmente desde Actions y se ejecuta en cada push a main.

Stack: React, TanStack Query, TypeScript, Vite, ZXing, Tesseract.js, PDF.js, Vitest y Playwright.


## Consultas y caché

- Claves de búsqueda con texto normalizado y país; páginas con `useInfiniteQuery`. Las fichas se consultan mediante `fetchQuery` por código de barras.
- Página y ficha comparten los campos completos obtenidos de Open Food Facts. Las filas se valoran localmente con el perfil activo; no se realiza una petición por fila. Una ficha parcial se completa al abrirla y actualiza las listas.
- Caché en memoria con deduplicación, cancelación mediante AbortSignal y expurgo de consultas inactivas a los 30 minutos. No hay peticiones por pulsación, cambio de foco o reconexión ni reintentos automáticos; un 429/503 respeta Retry-After.
- IndexedDB conserva las páginas 24 horas y fichas 7 días como datos recientes; hasta 30 días de respaldo, identificados como antiguos si no se pueden actualizar. Límite de 500 entradas, lectura y escritura por lotes. La frescura en memoria respeta la fecha de recuperación original.
- El buscador local mantiene un índice y una caché LRU de 64 consultas; las valoraciones de alimentos se memorizan por nombre y preferencias, limitadas a 512 entradas.
