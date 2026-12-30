# Can I Eat? 🌿

**Consulta alimentos, productos de supermercado y cartas de restaurante durante el embarazo.**

[Aplicación web en GitHub Pages](https://sergiolms.github.io/can-i-eat/)

Una PWA en castellano con identidad propia, pensada para usar en el móvil. No necesita cuenta ni servidor de aplicación.

## Qué puedes hacer
- Consultar alimentos, platos o códigos desde Inicio; búsqueda aproximada por nombre, alias y categoría, incluso con erratas. La guía completa queda en su propia pestaña. Las coincidencias aproximadas requieren selección explícita.
- Buscar productos de Open Food Facts por nombre, marca y código de barras. Escanear con la cámara o una fotografía del código.
- Importar cartas en PDF o imágenes, con OCR en español e inglés local mediante PDF.js y Tesseract. Editar el texto antes de analizar y filtrar los platos según su valoración.
- Personalizar trimestre (manual o cálculo mediante fecha prevista) y 16 condiciones, alergias e intolerancias. Guardar favoritos y revisar historial.
- Instalar la aplicación como PWA. La guía y los datos guardados se pueden consultar sin conexión tras la primera carga; los productos no guardados necesitan red.

## Criterios de seguridad
El motor de reglas de `src/engine.ts` y la guía de `src/foods.ts` se basan principalmente en las recomendaciones de AESAN. Cada aviso indica su fuente y, cuando procede, una pregunta para el personal. El sistema distingue cuatro estados: evitar, comprobar, compatible bajo condiciones e información insuficiente. No considera seguro un plato desconocido ni certifica la ausencia de alérgenos.

Esta aplicación es **orientativa y no está validada clínicamente**. La información de Open Food Facts es colaborativa y puede estar incompleta, desactualizada o equivocada. Confirma los datos con el envase real, restaurante y profesionales sanitarios. El OCR puede leer mal el texto. Las condiciones personales no sustituyen pautas clínicas; la fase del embarazo no modifica las recomendaciones generales.

## Experiencia de usuario

Inicio centrado en la consulta: buscador, escáner de código de barras y lector de cartas con acceso directo a cámara o archivo. La navegación principal contiene Inicio, Guía y Guardados. Interfaz mobile first, campos editables de 16 px para evitar el zoom de enfoque de iOS, navegación con retorno a la posición anterior y resultados expandibles. Consulta la [auditoría UI/UX](docs/UX-AUDIT.md).

## Desarrollo
Requiere Node.js 22+.
```bash
npm ci
npm run dev
npm test
npm run build
npx playwright install chromium
npm run test:e2e
```

El build copia los modelos OCR y recursos PDF desde las dependencias, sin enviarlos a un servidor de análisis. El workflow verifica unidades, build y las pruebas de navegador antes de desplegar.

Para evitar despliegues paralelos desde el código fuente, selecciona **Settings → Pages → Build and deployment → Source: GitHub Actions**. El workflow se puede ejecutar manualmente desde Actions, y se ejecuta en cada push a main.

## Datos y privacidad
- [Open Food Facts](https://world.openfoodfacts.org/) (base ODbL, contenidos DbCL, imágenes CC BY-SA). Búsqueda mediante Search-a-licious, ficha por API v3. Consultas directas con caché IndexedDB y atribución. No se replica la base entera. Se ordenan por relevancia los productos devueltos; la cobertura de erratas del catálogo remoto depende del proveedor.
- [Dataset público en Hugging Face](https://huggingface.co/datasets/openfoodfacts/product-database); una opción futura para importación filtrada.
- [AESAN — Alimentación durante el embarazo (2024)](https://portal-public.aesan.gob.es/dam/jcr%3Ab3f8b893-2bf3-4a39-a7f5-1603cee0b4f8/embarazadas.pdf).
- [AESAN — Mercurio](https://portal-public.aesan.gob.es/dam/AESAN/documentos/publicaciones/seguridad_alimentaria/RECOMENDACIONES_consumo_pescado_MERCURIO_AESAN_WEB.PDF).
- [AESAN — Etiquetado y alergias](https://eletiquetadocuentamucho.aesan.gob.es/alergias.html).
- El perfil, historial y favoritos permanecen en localStorage. La caché de consultas usa IndexedDB. El usuario puede borrar sus datos. Los archivos OCR no salen del navegador; las consultas y las imágenes de productos utilizan Open Food Facts. No se añaden datos privados de ninguna persona al repositorio.

## Próximas ampliaciones
- Lectura de etiquetas de productos sin registro y contribución voluntaria de datos.
- Cuentas opcionales con sincronización, manteniendo el modo local.
- Cartas de cadenas verificadas con su procedencia.
- Interpretación asistida por IA, con reglas y fuentes como control de seguridad.

Stack: React, TypeScript, Vite, ZXing, Tesseract.js, PDF.js, Vitest y Playwright.
