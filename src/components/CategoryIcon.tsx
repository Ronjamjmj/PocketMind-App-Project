import React from 'react';
import {
  Briefcase,
  Coffee,
  Film,
  Gift,
  HeartPulse,
  Home,
  Laptop,
  RotateCcw,
  ShoppingBag,
  ShoppingCart,
  Sparkles,
  Tag,
  Train,
  Zap,
} from 'lucide-react';
import { getCategoryMeta } from '../data/categories';

interface CategoryIconProps {
  categoryId: string;
  size?: 'sm' | 'md' | 'lg';
}

export const CategoryIcon: React.FC<CategoryIconProps> = ({ categoryId, size = 'md' }) => {
  const meta = getCategoryMeta(categoryId);
  const boxClass =
    size === 'sm'
      ? 'w-8 h-8 rounded-xl'
      : size === 'lg'
        ? 'w-12 h-12 rounded-2xl'
        : 'w-10 h-10 rounded-2xl';
  const iconSize = size === 'sm' ? 16 : size === 'lg' ? 22 : 18;

  const renderIcon = () => {
    switch (categoryId) {
      case 'rent':
        return <Home size={iconSize} />;
      case 'groceries':
        return <ShoppingCart size={iconSize} />;
      case 'dining':
        return <Coffee size={iconSize} />;
      case 'transport':
        return <Train size={iconSize} />;
      case 'shopping':
        return <ShoppingBag size={iconSize} />;
      case 'subscriptions':
        return <Sparkles size={iconSize} />;
      case 'utilities':
        return <Zap size={iconSize} />;
      case 'health':
        return <HeartPulse size={iconSize} />;
      case 'leisure':
        return <Film size={iconSize} />;
      case 'salary':
        return <Briefcase size={iconSize} />;
      case 'vinted':
        return <Tag size={iconSize} />;
      case 'refunds':
        return <RotateCcw size={iconSize} />;
      case 'freelance':
        return <Laptop size={iconSize} />;
      case 'gifts':
        return <Gift size={iconSize} />;
      default:
        return <ShoppingBag size={iconSize} />;
    }
  };

  return (
    <div
      className={`${boxClass} ${meta.bgTint} ${meta.textTint} border-2 border-[#141824] dark:border-slate-950 neo-shadow-sm flex items-center justify-center shrink-0`}
      aria-hidden="true"
    >
      {renderIcon()}
    </div>
  );
};
