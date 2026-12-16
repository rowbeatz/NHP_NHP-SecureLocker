# NHP_NHP-SecureLocker

## Build documentation & obfuscation (fleet standard)
- This repo keeps a BUILD.md (docs/BUILD.md if multi-app) per the canon build-doc standard: a from-zero reconstruction record of all services and external config. Secret VALUES never appear — names + purpose only; no patient/customer data or personal emails (Access policies by name and rule type). Any PR touching wrangler config, env vars, data stores, DNS/Access, or the deploy pipeline MUST update BUILD.md in the same PR.
- If this app is public, a demo, or given to others (including behind Access): production builds meet the canon obfuscation baseline (secrets/auth/gating server-side; minify + source-map stripping on shipped builds; heavy obfuscation only for sellable/competitor-facing builds).
- Full text: canon skill `build-standards` (`sh <canon>/scripts/skill.sh get build-standards`).
