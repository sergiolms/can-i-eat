# Can I Eat?

Consulta alimentos y preparaciones durante el embarazo.

[**Abrir Can I Eat?**](https://sergiolms.github.io/can-i-eat/)

## Criterios de seguridad

Las valoraciones se basan en reglas explícitas y una guía de alimentos, principalmente a partir de las recomendaciones de AESAN. No son un diagnóstico ni una certificación de seguridad.

| Valoración | Criterio |
| --- | --- |
| 🟢 Apto con precauciones | Alimento compatible si se cumplen las condiciones indicadas. Por ejemplo, carne o pescado de especie compatible completamente cocinados, con higiene y conservación adecuadas. |
| 🟡 Comprobar antes | Falta confirmar una condición específica, como la pasteurización del queso, la especie de pescado, la composición de una salsa o un alérgeno. |
| 🔴 Mejor evitar | Se identifica un riesgo, como carne o pescado crudos, alcohol, pescado con alto contenido en mercurio o alérgenos declarados relevantes para el perfil. |
| ⚪ Información insuficiente | No se conocen los ingredientes o la preparación. La ausencia de coincidencias de riesgo no demuestra seguridad. |

Los riesgos identificados y las comprobaciones necesarias prevalecen sobre las precauciones de un ingrediente compatible. La carne y el pescado deben estar completamente cocinados (más de 70 °C durante al menos dos minutos en el centro). Las alergias, intolerancias y condiciones personales se evalúan aparte: no se certifica ausencia de alérgenos ni se sustituye la tolerancia individual o la pauta clínica. La etapa del embarazo no modifica las recomendaciones generales.

**La aplicación es orientativa y no está validada clínicamente.** Las cartas pueden omitir ingredientes y el OCR puede leer mal el texto; los datos de productos pueden estar incompletos o desactualizados. Comprueba el envase real, la preparación y la conservación; consulta a un profesional sanitario ante dudas.

## Fuentes de datos

- [AESAN — Alimentación durante el embarazo (2024)](https://portal-public.aesan.gob.es/dam/jcr%3Ab3f8b893-2bf3-4a39-a7f5-1603cee0b4f8/embarazadas.pdf): higiene, cocción y alimentos que requieren precauciones o deben evitarse.
- [AESAN — Mercurio en el pescado](https://portal-public.aesan.gob.es/dam/AESAN/documentos/publicaciones/seguridad_alimentaria/RECOMENDACIONES_consumo_pescado_MERCURIO_AESAN_WEB.PDF): recomendaciones según especie.
- [AESAN — Etiquetado y alergias](https://eletiquetadocuentamucho.aesan.gob.es/alergias.html): declaración de alérgenos.
- [NIDDK — Intolerancia a la lactosa](https://www.niddk.nih.gov/health-information/informacion-de-la-salud/enfermedades-digestivas/intolerancia-lactosa/alimentos-dietas-nutricion): etiquetado y tolerancia individual.
- [Consorcio Parmigiano Reggiano — Características nutricionales](https://www.parmigianoreggiano.com/es/producto-guia-caracteristicas-nutricionales): el Parmigiano Reggiano DOP es naturalmente libre de lactosa, pero contiene proteína láctea. La mención genérica «parmesano» no demuestra el tipo de queso ni la ausencia de otros lácteos.
- [NHS — Alimentación durante el embarazo](https://www.nhs.uk/pregnancy/keeping-well/foods-to-avoid/): guía complementaria; [NHS Just One Norfolk](https://www.justonenorfolk.nhs.uk/media/4kua0cun/ew_healthy-pregnancy-for-web-24-july-2022-compressed.pdf#page=41) para la miel.
- [OMS — Toxinas naturales en alimentos](https://www.who.int/news-room/fact-sheets/detail/natural-toxins-in-food): riesgos de alimentos como la yuca y las setas silvestres.
- [Open Food Facts](https://world.openfoodfacts.org/): catálogo colaborativo de productos, ingredientes y códigos de barras. Base ODbL, contenidos DbCL, imágenes CC BY-SA. Consultas directas mediante Search-a-licious y API v3; no se replica la base de productos ni se verifica clínicamente.
- [Taxonomías de Open Food Facts](src/features/food-safety/data/README.md): vocabulario local (ingredientes y categorías en español, con sinónimos). 719 fichas propias y 5.057 términos adicionales consultables. Los nombres importados no son evidencia de seguridad. Las variantes frescas identificadas literalmente pueden heredar las precauciones de una ficha revisada; los preparados con composición desconocida requieren comprobaciones, y los términos sin evidencia siguen mostrando información insuficiente. Los productos de supermercado se valoran con su etiqueta disponible, nunca solamente por parecido de nombre; si faltan campos, se intenta completar la ficha al abrirla.

Las cartas se obtienen del texto, las imágenes, PDF o enlaces HTTPS públicos proporcionados por el usuario. Las cartas públicas de Qamarero se leen directamente a través de su API de consulta, con nombres, descripciones y alérgenos declarados por el restaurante; no se infiere que un alérgeno esté ausente si no consta. Las webs que bloquean la lectura entre orígenes requieren el PDF o captura; no se usan proxies externos. La lectura usa [PaddleOCR PP-OCRv5](https://github.com/PaddlePaddle/PaddleOCR), con reconocimiento de escritura latina, y Tesseract como alternativa. Los modelos se descargan desde la propia aplicación y se ejecutan en el dispositivo; ni las fotografías ni su texto se envían a un servidor de análisis. La valoración sigue dependiendo exclusivamente de las reglas y fuentes anteriores. El corrector local contrasta el vocabulario de la carta con el catálogo y propone cambios revisables: nunca sustituye automáticamente ingredientes o condiciones de preparación. Las lecturas dudosas quedan marcadas junto al plato; una corrección nunca elimina un riesgo ya identificado. La interpretación opcional con [MiniLM multilingüe cuantizado](https://huggingface.co/Xenova/paraphrase-multilingual-MiniLM-L12-v2) y Transformers.js descarga el modelo al dispositivo. Compara semánticamente los platos con ejemplos culinarios revisados. Solo propone posibles ingredientes de un vocabulario limitado: no confirma su presencia, no elimina advertencias y no emite valoraciones clínicas. Si no está disponible, los resultados por reglas se conservan.

[Desarrollo y despliegue](docs/DEVELOPMENT.md)
