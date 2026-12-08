import { BERTH_WINDOWS, ReeferStore } from "../js/reefer-data.js";
import { trustedHtml } from "../runtime/trusted-types.js";

class BridgeActions {
  static EVERY_SITE = ["*"];
  static PAGE = new URL("../index.html", import.meta.url).href;

  static registerActions(actions) {
    actions.register(BridgeActions.readStateAction());
    actions.register(BridgeActions.findBaysAction());
  }

  static readStateAction() {
    return {
      name: "get_terminal_state",
      description: "Read public reefer plug catalog, temperature ranges, fees, 6h berth windows, and linked ClearCustoms URL. Never exposes private manifests.",
      effect: "read",
      availability: "bridge",
      callerOrigins: BridgeActions.EVERY_SITE,
      inputSchema: { type: "object", properties: {}, additionalProperties: false },
      execute: BridgeActions.readPublicState,
    };
  }

  static async readPublicState() {
    const summary = await BridgeActions.readPageSummary(BridgeActions.PAGE);
    const fresh = new ReeferStore();
    return fresh.publicCatalogState({
      siteName: "PortPulse Refrigerated Cargo Hub",
      location: "Deepwater Berth 7, Cryo Container Terminal",
      hours: "24/7 continuous shore-power monitoring",
      policiesSummary: summary,
      policiesPage: "./policies.html",
      partnerCustomsOracleUrl: "https://briantrivo.github.io/clearcustoms-tariff-oracle/",
    });
  }

  static findBaysAction() {
    return {
      name: "find_available_bays",
      description: "Find available reefer shore-power bays and open 6-hour windows from PortPulse Reefer Hub.",
      effect: "read",
      availability: "bridge",
      callerOrigins: BridgeActions.EVERY_SITE,
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["date"],
        properties: {
          date: { type: "string", description: "ISO date YYYY-MM-DD." },
          window: { type: "string", enum: BERTH_WINDOWS, description: "6-hour window." },
          targetTempC: { type: "number", minimum: -30, maximum: 20, description: "Target temperature C." },
          maxFeeUsd: { type: "number", minimum: 1, maximum: 500, description: "Max USD fee." },
        },
      },
      execute: (args) => new ReeferStore().findAvailableBays(args),
    };
  }

  static async readPageSummary(url) {
    const fallback = "Deepwater Berth 7 · Free berth cancellation 2+ days ahead; $12.00 late-release demurrage fee within 1 day.";
    try {
      const resp = await fetch(url);
      if (!resp.ok) return fallback;
      const html = await resp.text();
      const doc = new DOMParser().parseFromString(trustedHtml(html), "text/html");
      const el = doc.querySelector("#terminal-policies-summary");
      return el ? el.textContent.trim() : fallback;
    } catch {
      return fallback;
    }
  }
}

export function registerActions(actions) {
  BridgeActions.registerActions(actions);
}
