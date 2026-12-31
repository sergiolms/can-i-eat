import type { ButtonHTMLAttributes } from 'react';
import { ArrowRight, Search } from 'lucide-react';
import type { Profile } from '../../shared/domain';
import { StatusPill } from '../../shared/ui';
import { assessFood, type Food } from '../food-safety';
export function FoodRow({
  food,
  profile,
  className = '',
  ...props
}: { food: Food; profile: Profile } & ButtonHTMLAttributes<HTMLButtonElement>) {
  const assessment = assessFood(food, profile);
  return (
    <button type="button" className={'food-card ' + className} {...props}>
      <span
        className={'food-icon' + (food.source === 'off-taxonomy' ? ' catalog-icon' : '')}
        aria-hidden="true"
      >
        {food.source === 'off-taxonomy' ? <Search size={20} /> : food.icon}
      </span>
      <div className="food-name">
        <strong>{food.name}</strong>
        <small>{assessment.reason}</small>
      </div>
      <StatusPill status={assessment.status} />
      <ArrowRight className="food-arrow" aria-hidden="true" size={16} />
    </button>
  );
}
