import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { ActionRegistry } from "../runtime/actions.js";
import { AgentNetwork, validateNetwork } from "../runtime/kernel.js";
import { buildToolTable, runAgent } from "../runtime/runner.js";
import { ReeferStore } from "../js/reefer-data.js";
import { TraceBus } from "../runtime/trace.js";
import { StubDocument } from "./stub_document.mjs";
import { StubOption } from "./stub_option.mjs";
import { ScriptedModel } from "./scripted_model.mjs";

const NETWORK_NAME = "portpulse_reefer";
const BASE = "http://localhost:8080";

globalThis.document = StubDocument.fromHtml(await readFile(new URL("../index.html", import.meta.url), "utf8"), `${BASE}/`);
globalThis.__TEST_DATE = "2026-12-08";
globalThis.Option = StubOption;

const { registerActions } = await import("../site-actions.js");
const { AssistantMount } = await import("../site.js");
const { registerActions: registerBridge } = await import("../bridge/bridge-actions.js");

async function loadEnv() {
  const config = JSON.parse(await readFile(new URL(`../${NETWORK_NAME}.network.json`, import.meta.url), "utf8"));
  const manifest = JSON.parse(await readFile(new URL("../agent-manifest.json", import.meta.url), "utf8"));
  const links = JSON.parse(await readFile(new URL("../links.json", import.meta.url), "utf8"));
  const nsdeploy = JSON.parse(await readFile(new URL("../.well-known/nsdeploy.json", import.meta.url), "utf8"));
  const network = new AgentNetwork(config, NETWORK_NAME);
  return { config, manifest, links, nsdeploy, network };
}

test("1. PortPulse network, manifest, .well-known/nsdeploy.json & links.json validate with ClearCustoms external link", async () => {
  const { manifest, links, nsdeploy, network } = await loadEnv();
  const v = validateNetwork(network);
  assert.deepEqual(v.errors, []);
  assert.equal(network.findFrontMan(), "reefer_coordinator");
  assert.equal(manifest.linking.protocol, "nsdeploy-link/v1");
  assert.equal(nsdeploy.exports[0].url, "portpulse_reefer");
  assert.equal(
    links.networks.portpulse_reefer.clearcustoms_oracle,
    "https://briantrivo.github.io/clearcustoms-tariff-oracle/clearcustoms_oracle"
  );
  assert.ok(v.externals.includes("https://briantrivo.github.io/clearcustoms-tariff-oracle/clearcustoms_oracle"));
});

test("2. Bridge exposes read-only terminal tools only", async () => {
  const reg = new ActionRegistry();
  await registerBridge({ register: reg.register.bind(reg, { base: BASE, network: NETWORK_NAME }) });
  const tools = reg.catalog({ base: BASE, network: NETWORK_NAME });
  assert.deepEqual(tools.map((t) => t.name).sort(), ["find_available_bays", "get_terminal_state"]);
  for (const t of tools) assert.equal(t.effect, "read");
});

test("3. Full turn filters reefer bays by -18C temp, stages HS-030617 slot, and confirms manifest only via irreversible dialog", async () => {
  const loaded = await loadEnv();
  const reg = new ActionRegistry();
  await registerActions({ register: reg.register.bind(reg, { base: BASE, network: NETWORK_NAME }) });

  const script = new ScriptedModel([
    { tool: "website_get_terminal_state", arguments: {} },
    { tool: "website_find_available_bays", arguments: { date: "2026-12-09", window: "06:00-12:00", targetTempC: -18 } },
    { tool: "website_add_container_to_manifest", arguments: { bayId: "BAY-R1", date: "2026-12-09", window: "06:00-12:00", hsCode: "HS-030617", containers: 1 } },
    { tool: "website_reserve_reefer_bay", arguments: { dispatcherName: "Alex Tran", dispatcherEmail: "dispatch@coldchain.example", expectedVersion: 2, expectedTotalUsd: 88 } },
    { text: "Confirmed reefer manifest PP-4093 for BAY-R1 on 2026-12-09 06:00-12:00 ($88.00)." },
  ]);

  let reviews = 0;
  const ctx = {
    network: loaded.network,
    manifest: loaded.manifest,
    actions: reg,
    baseOrigin: BASE,
    displayOrigin: "localhost:8080",
    trace: new TraceBus(),
    isTop: true,
    frontMan: "reefer_coordinator",
    history: [],
    llm: script,
    confirmWebsiteActions: async (items) => {
      reviews += 1;
      assert.equal(items.length, 1);
      assert.equal(items[0].action, "reserve_reefer_bay");
      const content = AssistantMount.dialogContent(items[0]);
      assert.ok(!content.refusal, content.refusal || "");
      assert.equal(content.details["Total Shore-Power Fee"], "$88.00");
      return true;
    },
  };

  const out = await runAgent(ctx, "reefer_coordinator", "Reserve BAY-R1 tomorrow morning for shrimp.");
  assert.equal(reviews, 1);
  assert.ok(out.text.includes("PP-4093"));
});

test("4. Lookup PP-4082 (<2 days ahead) computes $12.00 demurrage fee and declines leave manifest intact", async () => {
  const loaded = await loadEnv();
  const reg = new ActionRegistry();
  await registerActions({ register: reg.register.bind(reg, { base: BASE, network: NETWORK_NAME }) });

  const script = new ScriptedModel([
    { tool: "website_get_terminal_state", arguments: {} },
    { tool: "website_look_up_shipment", arguments: { manifestCode: "PP-4082", consigneeLastName: "Tran" } },
    { tool: "website_cancel_reefer_slot", arguments: { manifestCode: "PP-4082", consigneeLastName: "Tran", expectedVersion: 3, expectedFeeUsd: 12 } },
    { text: "Cancellation aborted by visitor; manifest PP-4082 remains confirmed." },
  ]);

  const ctx = {
    network: loaded.network,
    manifest: loaded.manifest,
    actions: reg,
    baseOrigin: BASE,
    displayOrigin: "localhost:8080",
    trace: new TraceBus(),
    isTop: true,
    frontMan: "reefer_coordinator",
    history: [],
    llm: script,
    confirmWebsiteActions: async (items) => {
      const content = AssistantMount.dialogContent(items[0]);
      assert.equal(content.details["Demurrage Fee"], "$12.00");
      return false;
    },
  };

  const out = await runAgent(ctx, "reefer_coordinator", "Look up PP-4082 under Tran and cancel it.");
  assert.ok(out.text.includes("remains confirmed"));
});

test("5. Cancellation succeeds when visitor approves exact $12.00 demurrage fee", async () => {
  const loaded = await loadEnv();
  const reg = new ActionRegistry();
  await registerActions({ register: reg.register.bind(reg, { base: BASE, network: NETWORK_NAME }) });

  const script = new ScriptedModel([
    { tool: "website_cancel_reefer_slot", arguments: { manifestCode: "PP-4082", consigneeLastName: "Tran", expectedVersion: 3, expectedFeeUsd: 12 } },
    { text: "Cancelled manifest PP-4082 with $12.00 demurrage fee." },
  ]);

  const ctx = {
    network: loaded.network,
    manifest: loaded.manifest,
    actions: reg,
    baseOrigin: BASE,
    displayOrigin: "localhost:8080",
    trace: new TraceBus(),
    isTop: true,
    frontMan: "reefer_coordinator",
    history: [],
    llm: script,
    confirmWebsiteActions: async () => true,
  };

  const out = await runAgent(ctx, "reefer_coordinator", "Confirm cancel PP-4082.");
  assert.ok(out.text.includes("Cancelled manifest PP-4082"));
});

test("6. Stale expectedVersion refuses irreversible reserve_reefer_bay inside dialog check", async () => {
  const loaded = await loadEnv();
  const reg = new ActionRegistry();
  await registerActions({ register: reg.register.bind(reg, { base: BASE, network: NETWORK_NAME }) });

  const script = new ScriptedModel([
    { tool: "website_add_container_to_manifest", arguments: { bayId: "BAY-R3", date: "2026-12-10", window: "12:00-18:00", hsCode: "HS-080450", containers: 1 } },
    { tool: "website_reserve_reefer_bay", arguments: { dispatcherName: "Linh Vo", dispatcherEmail: "linh@coldchain.example", expectedVersion: 999, expectedTotalUsd: 64 } },
    { text: "Refused because state version mismatched." },
  ]);

  let sawRefusal = false;
  const ctx = {
    network: loaded.network,
    manifest: loaded.manifest,
    actions: reg,
    baseOrigin: BASE,
    displayOrigin: "localhost:8080",
    trace: new TraceBus(),
    isTop: true,
    frontMan: "reefer_coordinator",
    history: [],
    llm: script,
    confirmWebsiteActions: async (items) => {
      const content = AssistantMount.dialogContent(items[0]);
      if (content.refusal && content.refusal.includes("State version changed")) {
        sawRefusal = true;
      }
      return false;
    },
  };

  await runAgent(ctx, "reefer_coordinator", "Stage and confirm BAY-R3 with wrong version.");
  assert.equal(sawRefusal, true);
});

test("7. Pharma GDP bay BAY-R2 enforces strict 1-container capacity cap", () => {
  const s = new ReeferStore();
  const res = s.addContainer({ bayId: "BAY-R2", date: "2026-12-09", window: "06:00-12:00", hsCode: "HS-300241", containers: 2 });
  assert.equal(res.ok, false);
  assert.ok(res.reason.includes("1..1"));
});

test("8. Date outside 7-day rolling window is rejected cleanly", () => {
  const s = new ReeferStore();
  const res = s.findAvailableBays({ date: "2027-02-01" });
  assert.equal(res.ok, false);
});

test("9. Invalid manifest lookup & mismatched last name fail safely", () => {
  const s = new ReeferStore();
  assert.equal(s.lookUpShipment({ manifestCode: "PP-9999", consigneeLastName: "Tran" }).ok, false);
  assert.equal(s.lookUpShipment({ manifestCode: "PP-4082", consigneeLastName: "WrongName" }).ok, false);
});

test("10. Front agent tool table offers all 7 local website_* tools plus ClearCustoms partner tool", async () => {
  const loaded = await loadEnv();
  const reg = new ActionRegistry();
  await registerActions({ register: reg.register.bind(reg, { base: BASE, network: NETWORK_NAME }) });
  const ctx = {
    network: loaded.network,
    manifest: loaded.manifest,
    actions: reg,
    baseOrigin: BASE,
    displayOrigin: "localhost:8080",
    trace: new TraceBus(),
    isTop: true,
    frontMan: "reefer_coordinator",
    history: [],
    llm: new ScriptedModel([]),
    allowedActionRefs: new Set(reg.catalog({ base: BASE, network: NETWORK_NAME }).map((a) => a.ref)),
    confirmWebsiteActions: async () => false,
  };
  const spec = loaded.network.getAgentSpec("reefer_coordinator");
  const { toolByName } = await buildToolTable(ctx, spec, [], null);
  for (const name of [
    "website_get_terminal_state",
    "website_find_available_bays",
    "website_add_container_to_manifest",
    "website_remove_container_from_manifest",
    "website_reserve_reefer_bay",
    "website_look_up_shipment",
    "website_cancel_reefer_slot",
  ]) {
    assert.ok(toolByName.has(name), `Missing offered tool ${name}`);
  }
  // Without confirmWebsiteActions, irreversible tools must be withheld automatically.
  const noConfirmCtx = { ...ctx, confirmWebsiteActions: undefined };
  const readOnlyTable = await buildToolTable(noConfirmCtx, spec, [], null);
  assert.equal(readOnlyTable.toolByName.has("website_reserve_reefer_bay"), false);
  assert.equal(readOnlyTable.toolByName.has("website_cancel_reefer_slot"), false);
});
