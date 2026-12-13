# AIBOSX Locale Preview

This repository is the permanent, isolated, zero-cost GitHub Pages fallback for reviewing AIBOSX web previews when the primary preview host is unavailable.

## Safety boundaries

- Preview and translation-review assets only; never merge this repository into production.
- Draft locale packs are for review only. Their presence does not authorize production enablement.
- Do not publish customer data, credentials, service-role keys, or production secrets.
- Use only the dedicated preview backend and synthetic test accounts/data.
- Do not modify production transaction recording, journal posting, accounting formulas, inventory, offline outbox, synchronization, or idempotency logic as part of preview hosting.

## Publishing

GitHub Pages should be configured for this repository only, from `main` at `/(root)`. Keep the main `jadookay/ai-merchant-os` Pages configuration unchanged.

The preview is not considered available until its Pages deployment completes and the published page is tested.