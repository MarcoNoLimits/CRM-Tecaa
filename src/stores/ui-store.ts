import { create } from 'zustand';

type DrawerType = 'contact' | 'company' | 'deal' | 'task' | 'activity' | null;

interface UIState {
  // Command palette
  commandPaletteOpen: boolean;
  setCommandPaletteOpen: (open: boolean) => void;

  // Drawers — one open at a time, with optional entity ID for edit mode
  activeDrawer: DrawerType;
  drawerEntityId: string | null;
  openDrawer: (type: DrawerType, entityId?: string | null) => void;
  closeDrawer: () => void;
}

export const useUIStore = create<UIState>((set) => ({
  commandPaletteOpen: false,
  activeDrawer: null,
  drawerEntityId: null,

  setCommandPaletteOpen: (open) => set({ commandPaletteOpen: open }),
  openDrawer: (type, entityId = null) =>
    set({ activeDrawer: type, drawerEntityId: entityId }),
  closeDrawer: () => set({ activeDrawer: null, drawerEntityId: null }),
}));
