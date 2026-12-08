# PortPulse Reefer Hub ↔ ClearCustoms Tariff Oracle (Open Agentic Web Mesh)

Built for the **Cognizant Open Agentic Web Challenge** (`$10,000 USD cash + $2,750 Otari`, Devpost).

- **Protocol:** `nsdeploy-link/v1` / Neuro SAN Browser Runtime (`MVP Profile 0.3`) + BYOK LLM Router (`api.otari.ai/api/v1`) + CRUSE Cards
- **Primary Hub (`PortPulse Reefer Hub`):** https://briantrivo.github.io/portpulse-reefer-hub/
- **Linked Partner (`ClearCustoms Tariff Oracle`):** https://briantrivo.github.io/clearcustoms-tariff-oracle/
- **Partner GitHub Repo:** https://github.com/briantrivo/clearcustoms-tariff-oracle
- **Primary GitHub Repo:** https://github.com/briantrivo/portpulse-reefer-hub
- **Public 1080p Demo Video (YouTube):** https://youtu.be/UyImEgWvkkI

## Architecture Highlights
1. **Cross-Origin Agentic Web Mesh (`nsdeploy-link/v1`):**
   `PortPulse` exports `portpulse_reefer` (`reefer_coordinator`) and imports `clearcustoms_oracle` (`customs_advisor`) via `.well-known/nsdeploy.json` and `links.json`. Cross-site customs SLA/FTA reads execute inside `ClearCustoms`'s sandboxed `bridge/action-bridge.html` iframe after explicit visitor consent on a 140-character PII-free preview card.
2. **Irreversible Browser Confirmation Gate (`site.js`):**
   Staging/removing containers (`add_container_to_manifest`, `remove_container_from_manifest`) runs smoothly, while `reserve_reefer_bay` and `cancel_reefer_slot` pause on a custom `<dialog>` displaying exact temperature, berth window, state version, and demurrage fee before commit.
3. **Domain Grounding & Refusal Discipline:**
   Explicitly blocks online card billing, customs quarantine overrides, and physical high-voltage breaker actuation.

## Reproducible Verification
```bash
node --test "tests/*.test.mjs"
```
