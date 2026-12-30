# Auditoría UI/UX — mobile first

## Objetivo
Reducir la fricción y el número de elementos visibles durante una consulta, sin retirar funciones ni modificar el motor de reglas, el origen de los datos o la clasificación de seguridad.

| Hallazgo | Cambio |
| --- | --- |
| El inicio mostraba el catálogo de alimentos antes de las acciones | Inicio orientado a la intención: consulta, lector de código y lector de cartas en la primera pantalla móvil. Guía y Guardados quedan en la navegación inferior. |
| El usuario tenía que abrir otra pestaña antes de escanear o importar | Cámara, foto de código, foto de carta o PDF accesibles directamente desde Inicio; se conservan las alternativas manuales. |
| El buscador exigía coincidencias literales | Búsqueda aproximada local por nombre, alias y categoría, ordenada por relevancia, tolerante a tildes, espacios, orden de palabras, omisiones y transposiciones. Selección explícita de coincidencias aproximadas, sin modificar la clasificación de seguridad. Los resultados remotos se reordenan localmente, sin garantizar cobertura de erratas de todo el catálogo externo. |
| Perfil y etapa repetidos en cada pantalla | Un acceso en cabecera, con resumen y preferencias agrupadas. |
| Búsqueda y filtros compiten por espacio | Campo de búsqueda principal, consultas rápidas deslizables y una única selección de categoría. |
| Escáner ocupa espacio aun sin usar cámara | Cámara bajo demanda, foto y código manual como alternativas; se libera al salir o pasar a segundo plano. |
| Los resultados del supermercado quedaban debajo del escáner | En móvil, se priorizan los resultados y el estado de la consulta. |
| Carga de cartas y editor demasiado extensos | Dos acciones directas (foto, archivo), editor compacto, contador de platos y análisis en un único flujo. |
| Cartas con muchas tarjetas anidadas | Resumen, filtros por valoración y platos expandibles; motivo prioritario visible y detalles, preguntas y fuentes al expandir. |
| Volver a una consulta pierde la posición y el borrador | Historial de navegación del navegador y estado temporal de las pestañas. Al borrar datos locales también se limpian los borradores. |
| Botones, foco y campos difíciles de usar en móvil | Controles táctiles de al menos 44 CSS px en las acciones principales, foco visible, diálogo accesible y navegación activa anunciada. |
| Zoom al enfocar campos de texto | Todos los controles editables y selectores usan 16 CSS px; `viewport` conserva zoom manual. El menú inferior se oculta si el teclado reduce el viewport visual. |

## Validación
- 36 pruebas unitarias del motor, buscador y productos; 9 pruebas de navegador, incluyendo las nuevas rutas directas y selección aproximada mediante teclado.
- Playwright: guía, perfil, historial, favoritos, productos, código manual, foto de código y cámara virtual, cartas manuales, OCR de imagen, PDF textual y escaneado, modo offline, retorno de navegación, filtros, borradores y foco.
- Prueba responsive en anchos de 320, 375, 390, 430, 768, 1024 y 1440 CSS px, tamaño calculado de campos y escala del viewport en Chromium con emulación iPhone.
- Revisión visual de las pantallas de inicio, supermercado, restaurante, resultado, perfil y escritorio.

La emulación no sustituye una prueba con Safari y teclado/cámara de un iPhone físico. No se bloquea el zoom manual por motivos de accesibilidad. La auditoría no constituye una validación clínica ni una certificación de accesibilidad.
