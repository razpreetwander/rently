import {
  LayoutGrid,
  Home,
  Tv,
  Music,
  Bike,
  Sofa,
  Refrigerator,
  Wrench,
  Package,
  Heart,
} from 'lucide-react';
import type { ReactNode } from 'react';

export interface CategoryDef {
  name: string;
  icon: (size?: number) => ReactNode;
}

export const CATEGORIES: CategoryDef[] = [
  { name: 'All', icon: (s = 16) => <LayoutGrid size={s} /> },
  { name: 'Rooms', icon: (s = 16) => <Home size={s} /> },
  { name: 'Electronics', icon: (s = 16) => <Tv size={s} /> },
  { name: 'Music', icon: (s = 16) => <Music size={s} /> },
  { name: 'Vehicles', icon: (s = 16) => <Bike size={s} /> },
  { name: 'Furniture', icon: (s = 16) => <Sofa size={s} /> },
  { name: 'Appliances', icon: (s = 16) => <Refrigerator size={s} /> },
  { name: 'Tools', icon: (s = 16) => <Wrench size={s} /> },
  { name: 'Others', icon: (s = 16) => <Package size={s} /> },
  { name: 'Saved', icon: (s = 16) => <Heart size={s} /> },
];

export function getCategoryIcon(catName: string, size = 56): ReactNode {
  const found = CATEGORIES.find((c) => c.name === catName);
  return found ? found.icon(size) : <Package size={size} />;
}

export const ROOM_FIELDS = [
  { key: 'Type', options: ['1RK', '1BHK', '2BHK', 'PG', 'Shared'] },
  { key: 'Furnished', options: ['Unfurnished', 'Semi', 'Fully'] },
  { key: 'Floor', options: null },
  { key: 'AC', options: ['Yes', 'No'] },
  { key: 'Min Duration', options: ['1 month', '3 months', '6 months', '11 months'] },
];

export const ITEM_FIELDS = [
  { key: 'Condition', options: ['Like new', 'Excellent', 'Good', 'Fair'] },
  { key: 'Brand', options: null },
  { key: 'Delivery', options: ['Pickup only', 'Pickup / Local drop', 'Delivery available'] },
];

export const WANT_ROOM_FIELDS = [
  { key: 'Occupation', options: ['Working professional', 'Student', 'Family'] },
  { key: 'Hometown', options: null },
];
