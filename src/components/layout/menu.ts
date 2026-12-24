import {
  Activity,
  BarChart3,
  Box,
  Building2,
  createLucideIcon,
  FileText,
  Home,
  ListChecks,
  type LucideIcon,
  Settings,
  ShoppingCart,
  Truck,
  Users,
} from 'lucide-react';

export type MenuItem = { icon: LucideIcon; label: string; path: string };

/** The three columns of the design's menu, which lucide doesn't have. */
export const LeadsIcon = createLucideIcon('LeadColumns', [['path', { d: 'M3 4h5v16H3zM10 4h5v11h-5zM17 4h4v7h-4z', key: 'columns' }]]);

export const EVERYDAY: MenuItem[] = [
  { icon: Home, label: 'Today', path: '/dashboard' },
  { icon: ShoppingCart, label: 'Sell', path: '/till' },
  { icon: Box, label: 'Products', path: '/products' },
  { icon: FileText, label: 'Invoices', path: '/documents' },
];

export const MAIN: MenuItem[] = [
  ...EVERYDAY,
  { icon: Users, label: 'Customers', path: '/contacts' },
  { icon: LeadsIcon, label: 'Leads', path: '/pipeline' },
  { icon: Truck, label: 'Restock', path: '/restock' },
  { icon: BarChart3, label: 'Reports', path: '/reports' },
];

export const MORE: MenuItem[] = [
  { icon: Building2, label: 'Companies', path: '/companies' },
  { icon: ListChecks, label: 'Tasks', path: '/tasks' },
  { icon: Activity, label: 'Activities', path: '/activities' },
  { icon: Settings, label: 'Settings', path: '/settings' },
];
