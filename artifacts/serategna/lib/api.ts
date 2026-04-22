import AsyncStorage from "@react-native-async-storage/async-storage";

const BASE_URL = process.env.EXPO_PUBLIC_DOMAIN
  ? `https://${process.env.EXPO_PUBLIC_DOMAIN}/api`
  : "http://localhost:8080/api";

const TOKEN_KEY = "serategna_token";

export async function getToken(): Promise<string | null> {
  return AsyncStorage.getItem(TOKEN_KEY);
}

export async function setToken(token: string): Promise<void> {
  await AsyncStorage.setItem(TOKEN_KEY, token);
}

export async function clearToken(): Promise<void> {
  await AsyncStorage.removeItem(TOKEN_KEY);
}

async function request<T>(
  method: string,
  path: string,
  body?: unknown,
  authenticated = true,
): Promise<T> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };

  if (authenticated) {
    const token = await getToken();
    if (token) headers["Authorization"] = `Bearer ${token}`;
  }

  const resp = await fetch(`${BASE_URL}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  if (!resp.ok) {
    const err = await resp.json().catch(() => ({ error: "Request failed" }));
    throw Object.assign(new Error(err.error ?? "Request failed"), { status: resp.status });
  }

  return resp.json() as Promise<T>;
}

export const api = {
  // Auth
  sendOtp: (phone: string) =>
    request<{ success: boolean; code?: string }>("POST", "/auth/otp/send", { phone }, false),

  verifyOtp: (phone: string, code: string, role: string, name?: string) =>
    request<{ token: string; user: UserProfile }>("POST", "/auth/otp/verify", { phone, code, role, name }, false),

  verifyFayda: (faydaId: string) =>
    request<{ success: boolean; user: UserProfile }>("POST", "/auth/fayda/verify", { faydaId }),

  getMe: () => request<{ user: UserProfile }>("GET", "/auth/me"),

  logout: () => request<{ success: boolean }>("POST", "/auth/logout"),

  // Users
  updateProfile: (updates: Partial<UserProfile>) =>
    request<{ user: UserProfile }>("PATCH", "/users/me", updates),

  getWorkers: (category?: string, q?: string) => {
    const params = new URLSearchParams();
    if (category) params.set("category", category);
    if (q) params.set("q", q);
    return request<{ workers: WorkerProfile[] }>("GET", `/users/workers?${params}`);
  },

  // Jobs
  getJobs: () => request<{ jobs: JobData[] }>("GET", "/jobs"),

  createJob: (data: CreateJobInput) => request<{ job: JobData }>("POST", "/jobs", data),

  getJob: (id: string) => request<{ job: JobData }>("GET", `/jobs/${id}`),

  acceptJob: (id: string) => request<{ job: JobData }>("POST", `/jobs/${id}/accept`, {}),

  fundEscrow: (id: string, method: "telebirr" | "cbe") =>
    request<{ job: JobData }>("POST", `/jobs/${id}/fund-escrow`, { method }),

  startJob: (id: string) => request<{ job: JobData }>("POST", `/jobs/${id}/start`, {}),

  completeJob: (id: string) => request<{ job: JobData }>("POST", `/jobs/${id}/complete`, {}),

  rateJob: (id: string, score: number, feedback?: string) =>
    request<{ job: JobData }>("POST", `/jobs/${id}/rate`, { score, feedback }),

  // Disputes
  createDispute: (data: CreateDisputeInput) =>
    request<{ dispute: DisputeData }>("POST", "/disputes", data),

  getDisputes: () => request<{ disputes: DisputeData[] }>("GET", "/disputes"),

  // Finance
  getFinanceProducts: () =>
    request<{ trustScore: number; products: FinanceProduct[]; eligibleCount: number }>("GET", "/finance/products"),

  applyForLoan: (productId: string, requestedAmount: number) =>
    request<{ success: boolean; referenceId: string; message: string }>("POST", "/finance/apply", { productId, requestedAmount }),

  // Chat
  getChatRooms: () => request<{ rooms: ChatRoomData[] }>("GET", "/chat/rooms"),

  getMessages: (roomId: string) => request<{ messages: ChatMessageData[] }>("GET", `/chat/rooms/${roomId}/messages`),

  sendMessage: (roomId: string, content: string, type = "text") =>
    request<{ message: ChatMessageData }>("POST", `/chat/rooms/${roomId}/messages`, { content, type }),
};

// ─── Types ───────────────────────────────────────────────────────────────────

export interface UserProfile {
  id: string;
  phone: string;
  role: "worker" | "employer" | "agent";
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
  birthDate?: string;
}

export interface WorkerProfile {
  id: string;
  name: string;
  trustScore: number;
  rating: number;
  completedJobs: number;
  skills: string[];
  location?: { lat: number; lng: number; address: string };
  isAvailable: boolean;
  hourlyRate: number;
}

export interface JobData {
  id: string;
  employerId: string;
  employerName: string;
  workerId?: string;
  workerName?: string;
  title: string;
  description: string;
  category: string;
  status: string;
  price: number;
  workerAmount: number;
  platformFee: number;
  agentCommission: number;
  tax: number;
  location: { lat: number; lng: number; address: string };
  urgency: string;
  workerCount: number;
  escrowStatus: string;
  paymentMethod?: string;
  aiGenerated: number;
  startedAt?: string;
  completedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateJobInput {
  title: string;
  description: string;
  category: string;
  price: number;
  location: { lat: number; lng: number; address: string };
  urgency?: string;
  workerCount?: number;
  aiGenerated?: number;
}

export interface DisputeData {
  id: string;
  referenceId: string;
  jobId: string;
  raisedBy: string;
  disputeType: string;
  description: string;
  preferredResolution: string;
  status: string;
  createdAt: string;
}

export interface CreateDisputeInput {
  jobId: string;
  disputeType: string;
  description: string;
  preferredResolution: string;
  evidenceNotes?: string;
}

export interface FinanceProduct {
  id: string;
  bank: string;
  bankShort: string;
  type: string;
  product: string;
  maxAmount: number;
  ratePercent: number;
  termMonths: number;
  minScore: number;
  color: string;
  features: string[];
  eligible: boolean;
}

export interface ChatRoomData {
  id: string;
  jobId: string;
  participants: string[];
  lastMessage?: ChatMessageData;
  otherUser?: { id: string; name: string };
}

export interface ChatMessageData {
  id: string;
  roomId: string;
  senderId: string;
  content: string;
  type: string;
  createdAt: string;
}
