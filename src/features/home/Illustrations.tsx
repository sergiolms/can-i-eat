import { FileText, Utensils } from 'lucide-react';
export function FoodIllustration() {
  return (
    <div className="food-illustration" aria-hidden="true">
      <div className="plate-shadow" />
      <div className="plate">
        <i className="plate-rim" />
      </div>
      <div className="fruit fruit-orange">
        <i />
        <b />
      </div>
      <div className="fruit fruit-tomato">
        <i />
        <b />
      </div>
      <div className="fruit fruit-leaf">
        <i />
        <b />
      </div>
      <span className="art-dash dash-one" />
      <span className="art-dash dash-two" />
      <span className="art-dot" />
    </div>
  );
}

export function MenuIllustration() {
  return (
    <span className="action-art menu-art" aria-hidden="true">
      <span className="menu-paper">
        <FileText size={23} />
      </span>
      <Utensils className="menu-fork" size={18} />
      <i />
    </span>
  );
}
