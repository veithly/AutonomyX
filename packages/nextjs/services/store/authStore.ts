import { create } from "zustand";
import { persist } from "zustand/middleware";
import { Membership, Organization, User } from "~~/types/api";

type AuthState = {
  user?: User;
  accessToken?: string;
  refreshToken?: string;
  orgs: Organization[];
  memberships: Membership[];
  activeOrg?: Organization;
  setSession: (params: {
    user: User;
    accessToken: string;
    refreshToken?: string;
    orgs?: Organization[];
    memberships?: Membership[];
    activeOrg?: Organization;
  }) => void;
  setActiveOrg: (orgId: string) => void;
  clear: () => void;
};

// Helper to validate activeOrg is in the orgs list
function getValidActiveOrg(activeOrg: Organization | undefined, orgs: Organization[]): Organization | undefined {
  if (!orgs.length) return undefined;
  // If activeOrg is provided and exists in orgs list, use it
  if (activeOrg && orgs.some(o => o.id === activeOrg.id)) {
    return activeOrg;
  }
  // Otherwise fall back to first org
  return orgs[0];
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: undefined,
      accessToken: undefined,
      refreshToken: undefined,
      orgs: [],
      memberships: [],
      activeOrg: undefined,
      setSession: ({ user, accessToken, refreshToken, orgs = [], memberships = [], activeOrg }) => {
        // Always validate activeOrg against the orgs list to prevent stale org IDs
        const validActiveOrg = getValidActiveOrg(activeOrg, orgs);
        set({ user, accessToken, refreshToken, orgs, memberships, activeOrg: validActiveOrg });
      },
      setActiveOrg: orgId => {
        const org = get().orgs.find(o => o.id === orgId);
        if (org) set({ activeOrg: org });
      },
      clear: () =>
        set({
          user: undefined,
          accessToken: undefined,
          refreshToken: undefined,
          orgs: [],
          memberships: [],
          activeOrg: undefined,
        }),
    }),
    {
      name: "autonomy-auth",
      partialize: state => ({
        user: state.user,
        accessToken: state.accessToken,
        refreshToken: state.refreshToken,
        orgs: state.orgs,
        memberships: state.memberships,
        activeOrg: state.activeOrg,
      }),
      // Validate activeOrg on rehydration from localStorage
      onRehydrateStorage: () => state => {
        if (state) {
          const validActiveOrg = getValidActiveOrg(state.activeOrg, state.orgs);
          if (validActiveOrg?.id !== state.activeOrg?.id) {
            state.activeOrg = validActiveOrg;
          }
        }
      },
    },
  ),
);
