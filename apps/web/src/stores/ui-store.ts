import { create } from "zustand";
import type { Role } from "@dhasara/shared";

export interface SessionUser {
  id: string;
  email: string;
  username: string;
  fullName: string;
  role: Role;
  avatarUrl?: string | null;
  studentId?: string | null;
  teacherId?: string | null;
  admissionNumber?: string | null;
  employeeId?: string | null;
  student?: {
    id: string;
    admissionNumber: string;
    rollNumber?: string | null;
    department?: { id: string; name: string; code: string };
    class?: { id: string; name: string; code: string };
    section?: { id: string; name: string };
  } | null;
  teacher?: {
    id: string;
    employeeId: string;
    designation: string;
    department?: { id: string; name: string; code: string };
  } | null;
}

interface UiState {
  sidebarCollapsed: boolean;
  mobileMenuOpen: boolean;
  commandPaletteOpen: boolean;
  csrfToken: string | null;
  user: SessionUser | null;
  setSidebarCollapsed: (v: boolean) => void;
  toggleSidebar: () => void;
  setMobileMenuOpen: (v: boolean) => void;
  setCommandPaletteOpen: (v: boolean) => void;
  setAuthSession: (user: SessionUser | null, csrfToken: string | null) => void;
  clearAuthSession: () => void;
}

export const useUiStore = create<UiState>((set) => ({
  sidebarCollapsed: false,
  mobileMenuOpen: false,
  commandPaletteOpen: false,
  csrfToken: null,
  user: null,
  setSidebarCollapsed: (v) => set({ sidebarCollapsed: v }),
  toggleSidebar: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),
  setMobileMenuOpen: (v) => set({ mobileMenuOpen: v }),
  setCommandPaletteOpen: (v) => set({ commandPaletteOpen: v }),
  setAuthSession: (user, csrfToken) => set({ user, csrfToken }),
  clearAuthSession: () => set({ user: null, csrfToken: null }),
}));

