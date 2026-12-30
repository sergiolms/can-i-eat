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

Stack: React, TypeScript, Vite, ZXing, Tesseract.js, PDF.js, Vitest y Playwright.
