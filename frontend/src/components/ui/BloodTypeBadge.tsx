import { BloodType } from '../../types';
import { BLOOD_TYPE_COLORS } from '../../utils';

interface Props {
  type: BloodType;
  size?: 'sm' | 'md' | 'lg';
}

export const BloodTypeBadge = ({ type, size = 'md' }: Props) => {
  const sizeClass = size === 'sm' ? 'px-1.5 py-0.5 text-xs' : size === 'lg' ? 'px-4 py-2 text-lg font-bold' : 'px-2.5 py-1 text-sm';
  return (
    <span className={`inline-flex items-center rounded-full font-semibold ${sizeClass} ${BLOOD_TYPE_COLORS[type]}`}>
      {type}
    </span>
  );
};
