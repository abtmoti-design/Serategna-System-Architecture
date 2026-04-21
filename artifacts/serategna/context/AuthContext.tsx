import AsyncStorage from "@react-native-async-storage/async-storage";
import React, { createContext, useCallback, useContext, useEffect, useState } from "react";

export type UserRole = "worker" | "employer" | "agent";

export interface UserProfile {
  id: string;
  phone: string;
  role: UserRole;
  name: string;
  faydaId?: string;
  faydaVerified: boolean;
  trustScore: number;
  walletBalance: number;
  rating: number;
  completedJobs: number;
  skills?: string[];
  location?: { lat: number; lng: number; address: string };
  commissionRate?: number;
}

interface AuthContextType {
  user: UserProfile | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  login: (phone: string, otp: string, role: UserRole) => Promise<void>;
  logout: () => Promise<void>;
  updateProfile: (updates: Partial<UserProfile>) => void;
  verifyFayda: (faydaId: string) => Promise<boolean>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const MOCK_USERS: Record<string, UserProfile> = {
  worker: {
    id: "w-001",
    phone: "+251911234567",
    role: "worker",
    name: "Abebe Kebede",
    faydaId: "FAYDA-2024-001",
    faydaVerified: true,
    trustScore: 847,
    walletBalance: 3200,
    rating: 4.8,
    completedJobs: 142,
    skills: ["Plumbing", "Electrical", "Construction"],
    location: { lat: 9.0245, lng: 38.7468, address: "Bole, Addis Ababa" },
  },
  employer: {
    id: "e-001",
    phone: "+251922345678",
    role: "employer",
    name: "Tigist Alemu",
    faydaId: "FAYDA-2024-002",
    faydaVerified: true,
    trustScore: 920,
    walletBalance: 15000,
    rating: 4.9,
    completedJobs: 37,
    location: { lat: 9.0305, lng: 38.7498, address: "Kazanchis, Addis Ababa" },
  },
  agent: {
    id: "a-001",
    phone: "+251933456789",
    role: "agent",
    name: "Dawit Haile",
    faydaId: "FAYDA-2024-003",
    faydaVerified: true,
    trustScore: 890,
    walletBalance: 8500,
    rating: 4.7,
    completedJobs: 0,
    commissionRate: 0.02,
    location: { lat: 9.0145, lng: 38.7568, address: "Kirkos, Addis Ababa" },
  },
};

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const stored = await AsyncStorage.getItem("serategna_user");
        if (stored) setUser(JSON.parse(stored));
      } catch {}
      setIsLoading(false);
    })();
  }, []);

  const login = useCallback(async (phone: string, otp: string, role: UserRole) => {
    await new Promise((r) => setTimeout(r, 1000));
    const profile = MOCK_USERS[role];
    const user: UserProfile = { ...profile, phone };
    setUser(user);
    await AsyncStorage.setItem("serategna_user", JSON.stringify(user));
  }, []);

  const logout = useCallback(async () => {
    setUser(null);
    await AsyncStorage.removeItem("serategna_user");
  }, []);

  const updateProfile = useCallback((updates: Partial<UserProfile>) => {
    setUser((prev) => {
      if (!prev) return null;
      const next = { ...prev, ...updates };
      AsyncStorage.setItem("serategna_user", JSON.stringify(next));
      return next;
    });
  }, []);

  const verifyFayda = useCallback(async (faydaId: string): Promise<boolean> => {
    await new Promise((r) => setTimeout(r, 1500));
    const isValid = faydaId.length >= 6;
    if (isValid) {
      updateProfile({ faydaId, faydaVerified: true });
    }
    return isValid;
  }, [updateProfile]);

  return (
    <AuthContext.Provider value={{ user, isLoading, isAuthenticated: !!user, login, logout, updateProfile, verifyFayda }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
