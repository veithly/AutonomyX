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

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: undefined,
      accessToken: undefined,
      refreshToken: undefined,
      orgs: [],
      memberships: [],
      activeOrg: undefined,
      setSession: ({ user, accessToken, refreshToken, orgs = [], memberships = [], activeOrg }) =>
        set({ user, accessToken, refreshToken, orgs, memberships, activeOrg: activeOrg || orgs[0] }),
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
    },
  ),
);
