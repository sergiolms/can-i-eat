import { useEffect, useState } from 'react';
import { ShoppingBasket } from 'lucide-react';
import type { Product } from '../../shared/domain';
export function ProductImage({ product }: { product: Product }) {
  const [broken, setBroken] = useState(false);
  useEffect(() => setBroken(false), [product.image]);
  return (
    <div className="product-image">
      {product.image && !broken ? (
        <img loading="lazy" src={product.image} alt="" onError={() => setBroken(true)} />
      ) : (
        <ShoppingBasket size={27} />
      )}
    </div>
  );
}
