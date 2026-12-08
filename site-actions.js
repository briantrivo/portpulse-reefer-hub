import { PortPulseApp, BERTH_WINDOWS } from "./js/reefer-app.js";

class SiteActions {
  static registerActions(actions) {
    actions.register(SiteActions.readStateAction());
    actions.register(SiteActions.findBaysAction());
    actions.register(SiteActions.stageContainerAction());
    actions.register(SiteActions.removeContainerAction());
    actions.register(SiteActions.reserveBayAction());
    actions.register(SiteActions.lookUpShipmentAction());
    actions.register(SiteActions.cancelBookingAction());
  }

  static readStateAction() {
    return {
      name: "get_terminal_state",
      description: "Read reefer bays, thermal ranges, fees, 6h berth windows, upcoming 7 bookable dates, staged container basket, version counter, manifest codes, and partner customs oracle URL.",
      effect: "read",
      inputSchema: { type: "object", properties: {}, additionalProperties: false },
      execute: () => PortPulseApp.page.getState(),
    };
  }

  static findBaysAction() {
    return {
      name: "find_available_bays",
      description: "Find available reefer plug bays for an ISO date filtered by berth window, target cargo temperature (targetTempC), maxFeeUsd, dualPlugOnly, or pharmaGdpOnly.",
      effect: "read",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["date"],
        properties: {
          date: { type: "string", description: "ISO date YYYY-MM-DD." },
          window: { type: "string", enum: BERTH_WINDOWS, description: "Optional 6-hour shore-power window." },
          targetTempC: { type: "number", minimum: -30, maximum: 20, description: "Target cargo hold temperature in Celsius." },
          maxFeeUsd: { type: "number", minimum: 1, maximum: 500, description: "Max USD fee per 6h slot." },
          dualPlugOnly: { type: "boolean", description: "Require dual-plug bay." },
          pharmaGdpOnly: { type: "boolean", description: "Require GDP pharma-certified bay." },
        },
      },
      execute: (args) => PortPulseApp.page.findAvailableBays(args),
    };
  }

  static stageContainerAction() {
    return {
      name: "add_container_to_manifest",
      description: "Stage a reefer container unit into the terminal dispatch basket.",
      effect: "write",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["bayId", "date", "window"],
        properties: {
          bayId: { type: "string", enum: PortPulseApp.page.bayIds(), description: "Reefer bay ID." },
          date: { type: "string", description: "ISO date YYYY-MM-DD." },
          window: { type: "string", enum: BERTH_WINDOWS, description: "6-hour berth window." },
          hsCode: { type: "string", description: "Cargo HS code (e.g. HS-030617)." },
          containers: { type: "integer", minimum: 1, maximum: 2, description: "Number of units (1-2)." },
        },
      },
      execute: (args) => PortPulseApp.page.addContainer(args),
    };
  }

  static removeContainerAction() {
    return {
      name: "remove_container_from_manifest",
      description: "Remove a staged reefer container slot from the dispatch basket.",
      effect: "write",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["bayId", "date", "window"],
        properties: {
          bayId: { type: "string", enum: PortPulseApp.page.bayIds(), description: "Reefer bay ID." },
          date: { type: "string", description: "ISO date YYYY-MM-DD." },
          window: { type: "string", enum: BERTH_WINDOWS, description: "6-hour berth window." },
        },
      },
      execute: (args) => PortPulseApp.page.removeContainer(args),
    };
  }

  static reserveBayAction() {
    return {
      name: "reserve_reefer_bay",
      description: "Confirm and reserve all staged reefer bay plugs permanently (irreversible). Call get_terminal_state first to check expectedVersion and expectedTotalUsd.",
      effect: "irreversible",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["dispatcherName", "dispatcherEmail", "expectedVersion", "expectedTotalUsd"],
        properties: {
          dispatcherName: { type: "string", minLength: 2, description: "Dispatcher or fleet lead full name." },
          dispatcherEmail: { type: "string", description: "Confirmation email." },
          expectedVersion: { type: "integer", minimum: 1, description: "State version from get_terminal_state." },
          expectedTotalUsd: { type: "number", minimum: 0, description: "Basket total USD." },
        },
      },
      execute: (args) => PortPulseApp.page.reserveBay(args),
    };
  }

  static lookUpShipmentAction() {
    return {
      name: "look_up_shipment",
      description: "Look up an existing reefer manifest using manifestCode and consigneeLastName to compute cancellation demurrage fees.",
      effect: "read",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["manifestCode", "consigneeLastName"],
        properties: {
          manifestCode: { type: "string", description: "Manifest code (e.g. PP-4082)." },
          consigneeLastName: { type: "string", description: "Dispatcher/consignee last name." },
        },
      },
      execute: (args) => PortPulseApp.page.lookUpShipment(args),
    };
  }

  static cancelBookingAction() {
    return {
      name: "cancel_reefer_slot",
      description: "Cancel a confirmed reefer berth manifest permanently (irreversible). Call look_up_shipment and get_terminal_state first to verify expectedFeeUsd and expectedVersion.",
      effect: "irreversible",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["manifestCode", "consigneeLastName", "expectedVersion", "expectedFeeUsd"],
        properties: {
          manifestCode: { type: "string", description: "Manifest code." },
          consigneeLastName: { type: "string", description: "Consignee last name." },
          expectedVersion: { type: "integer", minimum: 1, description: "State version." },
          expectedFeeUsd: { type: "number", minimum: 0, description: "Demurrage fee USD from look_up_shipment." },
        },
      },
      execute: (args) => PortPulseApp.page.cancelBooking(args),
    };
  }
}

export function registerActions(actions) {
  SiteActions.registerActions(actions);
}
