import { ChevronDown, ExternalLink } from 'lucide-react';
import { allergenName, type Product } from '../../shared/domain';
export function ProductLabel({ product }: { product: Product }) {
  return (
    <details className="panel product-detail" open>
      <summary>
        <h2>Información de la etiqueta</h2>
        <ChevronDown className="detail-chevron" size={20} />
      </summary>
      <div className="product-detail-body">
        <p className="small">
          {product.cacheStale
            ? 'Sin conexión o servicio no disponible: se muestran datos antiguos guardados en este dispositivo. '
            : ''}
          Datos colaborativos. Comprueba siempre el envase real, la fecha y las advertencias.
        </p>
        <h3>Ingredientes</h3>
        <p>{product.ingredients || 'No disponibles.'}</p>
        <h3>Alérgenos declarados</h3>
        <p>
          {product.allergens.map(allergenName).join(', ') ||
            'Sin datos declarados; no significa que estén ausentes.'}
        </p>
        <h3>Trazas declaradas</h3>
        <p>{product.traces.map(allergenName).join(', ') || 'Sin datos declarados.'}</p>
        {(product.sugars !== undefined || product.carbohydrates !== undefined) && (
          <div className="nutrients">
            {product.carbohydrates !== undefined && (
              <div>
                <strong>{product.carbohydrates} g</strong>
                <small>Hidratos / 100 g</small>
              </div>
            )}
            {product.sugars !== undefined && (
              <div>
                <strong>{product.sugars} g</strong>
                <small>Azúcares / 100 g</small>
              </div>
            )}
          </div>
        )}
        <a
          className="source-link"
          href={'https://world.openfoodfacts.org/product/' + encodeURIComponent(product.code)}
          target="_blank"
          rel="noreferrer"
        >
          Ver ficha original (Open Food Facts) <ExternalLink size={14} />
        </a>
      </div>
    </details>
  );
}
