# Vocabulario local de alimentos

`off-taxonomy.json` contiene 5.666 nombres normalizados y sus sinónimos en español,
extraídos de las taxonomías de ingredientes y categorías de **Open Food Facts**.
La aplicación excluye los nombres ya presentes en la guía propia para evitar
duplicados: los términos restantes amplían el buscador y pueden consultarse sin
conexión. La clasificación sanitaria no procede de esta base.

## Procedencia y licencia

- © Open Food Facts contributors — [atribución y condiciones de uso](https://world.openfoodfacts.org/terms-of-use).
- Base de datos bajo [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/);
  contenidos individuales bajo [DbCL 1.0](https://opendatacommons.org/licenses/dbcl/1-0/).
- Revisión de origen: [638a2d714b66a50944ca34ea9f9976476af9577d](https://github.com/openfoodfacts/openfoodfacts-server/tree/638a2d714b66a50944ca34ea9f9976476af9577d/taxonomies/food).
  - [ingredients.txt](https://github.com/openfoodfacts/openfoodfacts-server/blob/638a2d714b66a50944ca34ea9f9976476af9577d/taxonomies/food/ingredients.txt)
  - [categories.txt](https://github.com/openfoodfacts/openfoodfacts-server/blob/638a2d714b66a50944ca34ea9f9976476af9577d/taxonomies/food/categories.txt)
- Transformación: extracción de entradas `es:`, separación de nombre y sinónimos,
  deduplicación insensible a mayúsculas y acentos y ordenación alfabética.

La extracción se mantiene en un archivo separado de las fichas y reglas de
seguridad de Can I Eat?. No contiene marcas, códigos de barras, imágenes,
datos personales ni valoraciones médicas. Las búsquedas de productos concretos
siguen consultando la API de Open Food Facts.
