import type { CreateCategoryDTO } from '@/types/category';

// Default categories to seed on first run
export const DEFAULT_CATEGORIES: CreateCategoryDTO[] = [
  {
    name: 'Social',
    icon: 'account-group',
    color: '#3498db',
  },
  {
    name: 'Banking',
    icon: 'bank',
    color: '#27ae60',
  },
  {
    name: 'Email',
    icon: 'email',
    color: '#e74c3c',
  },
  {
    name: 'Shopping',
    icon: 'cart',
    color: '#f39c12',
  },
  {
    name: 'Work',
    icon: 'briefcase',
    color: '#9b59b6',
  },
  {
    name: 'Personal',
    icon: 'account',
    color: '#1abc9c',
  },
];

// Available icons for custom categories
export const CATEGORY_ICONS = [
  'account',
  'account-group',
  'bank',
  'email',
  'cart',
  'briefcase',
  'lock',
  'key',
  'web',
  'gamepad-variant',
  'movie',
  'music',
  'book',
  'school',
  'hospital',
  'airplane',
  'home',
  'car',
  'food',
  'heart',
  'star',
  'folder',
  'cloud',
  'wifi',
  'phone',
  'desktop-mac',
  'laptop',
  'tablet',
  'camera',
  'gift',
] as const;

// Available colors for custom categories
export const CATEGORY_COLORS = [
  '#3498db',  // Blue
  '#27ae60',  // Green
  '#e74c3c',  // Red
  '#f39c12',  // Orange
  '#9b59b6',  // Purple
  '#1abc9c',  // Teal
  '#e91e63',  // Pink
  '#00bcd4',  // Cyan
  '#795548',  // Brown
  '#607d8b',  // Blue Grey
  '#ff5722',  // Deep Orange
  '#673ab7',  // Deep Purple
] as const;
