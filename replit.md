# Workspace

## Overview

pnpm workspace monorepo using TypeScript. Contains the Serategna mobile app (Expo/React Native) and backend API server.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **API framework**: Express 5
- **Database**: PostgreSQL + Drizzle ORM
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec)
- **Build**: esbuild (CJS bundle)

## Artifacts

### Serategna Mobile App (`artifacts/serategna`)
- **Type**: Expo React Native
- **Preview**: `/` (root)
- **Description**: Ethiopian labor marketplace platform

**Features implemented:**
- Role-based auth (Worker / Employer / Agent) with OTP + Fayda ID verification
- Job lifecycle engine: Requested → Matched → Funded → Active → Completed → Rated
- Escrow payment system with Telebirr/CBE mock integration (87/8/2/3% split)
- Real-time chat with in-chat action buttons (Accept, Fund, Complete, SOS)
- Trust score / labor credit scoring (0–1000)
- Agent commission system (2%)
- Worker matching with geo-distance ranking
- Active job tracker with milestone progress
- Multi-language: English, Amharic (አማርኛ), Afaan Oromo, Tigrinya
- Offline-first via AsyncStorage

**Screens:**
- `/onboarding` — Language select, role select, OTP login, Fayda ID verification
- `/(tabs)/index` — Home dashboard (role-aware)
- `/(tabs)/jobs` — Jobs list with status filter tabs
- `/(tabs)/chat` — Chat rooms list
- `/(tabs)/wallet` — Wallet balance, transactions, payment methods
- `/(tabs)/profile` — Profile, trust score, skills, language settings
- `/job-detail` — Full job detail with escrow, worker selection
- `/post-job` — Create new job (employer)
- `/job-feed` — Worker job feed with accept/decline
- `/chat-room` — Real-time chat with in-chat actions
- `/active-job` — Live job tracker with map, milestones, SOS
- `/rate-job` — Star rating + feedback post-completion
- `/register-worker` — Agent worker registration

### API Server (`artifacts/api-server`)
- **Type**: Express 5 + TypeScript
- **Preview**: `/api`

## Key Commands

- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- `pnpm --filter @workspace/api-server run dev` — run API server locally

See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details.
