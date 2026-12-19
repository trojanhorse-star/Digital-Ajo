# Digital Ajo

A trust-first platform for rotating savings groups (ajo, esusu, isusu and adashe), built for Nigerian communities and low-end Android devices.

## Product principles

- Customer funds must remain with an appropriately licensed financial partner; the app does not custody pooled funds.
- Every financial movement has a visible, timestamped, traceable ledger record.
- Money is represented as integer kobo. Never use floating-point arithmetic for money.
- Ledger entries are append-only; corrections are recorded as reversals.
- Payment webhooks and payout instructions must be idempotent.
- No public shaming, hidden fees, or silent movement of money.
- Real-money launch is blocked on written partner confirmation and Nigerian legal review.

## Monorepo

- `apps/api` — versioned API and application services.
- `packages/core` — pure domain rules and money calculations.
- `packages/database` — PostgreSQL migrations and persistence adapters.
- `apps/mobile` — planned React Native Android client.
- `apps/web` — planned invite/join PWA and admin dashboard.

## Development

Requirements: Node.js 22+, pnpm 9+.

```bash
pnpm install
pnpm test
pnpm typecheck
```

## Phase 1 scope

The first implementation slice establishes the domain engine: group validation, cycle math, contribution and payout calculations, default policies, and ledger invariants. Payment execution is simulated only. No real customer funds are moved.

## Status

Phase 1 foundation in progress. Payment provider, KYC, SMS/WhatsApp and custody integrations are not connected.
