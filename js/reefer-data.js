// Pure Maritime Reefer Terminal, Thermal Excursion Risk & Container Dispatch Logic.
// Safe to import in headless bridge frames and Node tests (no top-level DOM access).

export class ReeferClock {
  static todayIso() {
    if (globalThis.__TEST_DATE) {
      return String(globalThis.__TEST_DATE);
    }
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, "0");
    const d = String(now.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  static addDays(isoDate, delta) {
    const [y, m, d] = isoDate.split("-").map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d + delta));
    return dt.toISOString().slice(0, 10);
  }

  static weekday(isoDate) {
    const [y, m, d] = isoDate.split("-").map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d));
    return ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][dt.getUTCDay()];
  }

  static upcomingDays(count = 7) {
    const base = ReeferClock.todayIso();
    const list = [];
    for (let i = 0; i < count; i += 1) {
      const iso = ReeferClock.addDays(base, i);
      list.push({ date: iso, weekday: ReeferClock.weekday(iso), offsetDays: i });
    }
    return list;
  }

  static isBookableDate(isoDate) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(isoDate || ""))) return false;
    return ReeferClock.upcomingDays(7).some((d) => d.date === isoDate);
  }
}

export const BERTH_WINDOWS = [
  "00:00-06:00",
  "06:00-12:00",
  "12:00-18:00",
  "18:00-24:00",
];

export const REEFER_BAYS = [
  {
    id: "BAY-R1",
    name: "Deep-Freeze Blast Tower R1",
    minTempC: -25,
    maxTempC: -15,
    pharmaGdp: false,
    dualPlug: true,
    voltage: "440V 3-Phase ISO",
    feePer6hUsd: 88.0,
    maxContainers: 2,
    locationZone: "Cryo Quay West",
  },
  {
    id: "BAY-R2",
    name: "GDP Pharma Iso-Shield Bay R2",
    minTempC: 2,
    maxTempC: 8,
    pharmaGdp: true,
    dualPlug: false,
    voltage: "440V Redundant UPS",
    feePer6hUsd: 115.0,
    maxContainers: 1,
    locationZone: "Medical Apron T1",
  },
  {
    id: "BAY-R3",
    name: "CA Fresh-Produce Bay R3",
    minTempC: 4,
    maxTempC: 12,
    pharmaGdp: false,
    dualPlug: true,
    voltage: "440V O2/CO2 Purge",
    feePer6hUsd: 64.0,
    maxContainers: 2,
    locationZone: "Agri Berth South",
  },
  {
    id: "BAY-R4",
    name: "Bulk Seafood Export Row R4",
    minTempC: -20,
    maxTempC: -12,
    pharmaGdp: false,
    dualPlug: true,
    voltage: "440V Dual Shore Tie",
    feePer6hUsd: 76.0,
    maxContainers: 2,
    locationZone: "Cold Pier East",
  },
];

export class ReeferStore {
  constructor() {
    this.version = 1;
    this.stagingBasket = [];
    this.manifests = [
      {
        manifestCode: "PP-4082",
        dispatcherName: "Alex Tran",
        dispatcherEmail: "dispatch@coldchain.example",
        status: "CONFIRMED",
        items: [
          {
            bayId: "BAY-R4",
            bayName: "Bulk Seafood Export Row R4",
            date: ReeferClock.addDays(ReeferClock.todayIso(), 1),
            window: "06:00-12:00",
            hsCode: "HS-030617",
            containers: 1,
            subtotalUsd: 76.0,
          },
        ],
        totalUsd: 76.0,
      },
      {
        manifestCode: "PP-4090",
        dispatcherName: "Maya Patel",
        dispatcherEmail: "biologics@coldchain.example",
        status: "CONFIRMED",
        items: [
          {
            bayId: "BAY-R2",
            bayName: "GDP Pharma Iso-Shield Bay R2",
            date: ReeferClock.addDays(ReeferClock.todayIso(), 4),
            window: "12:00-18:00",
            hsCode: "HS-300241",
            containers: 1,
            subtotalUsd: 115.0,
          },
        ],
        totalUsd: 115.0,
      },
    ];
  }

  bayIds() {
    return REEFER_BAYS.map((b) => b.id);
  }

  _occupiedContainers(bayId, date, win) {
    let used = 0;
    for (const m of this.manifests) {
      if (m.status !== "CONFIRMED") continue;
      for (const it of m.items) {
        if (it.bayId === bayId && it.date === date && it.window === win) {
          used += it.containers;
        }
      }
    }
    for (const b of this.stagingBasket) {
      if (b.bayId === bayId && b.date === date && b.window === win) {
        used += b.containers;
      }
    }
    return used;
  }

  publicCatalogState(pageFacts = {}) {
    const days = ReeferClock.upcomingDays(7);
    return {
      today: ReeferClock.todayIso(),
      upcomingDays: days,
      berthWindows: BERTH_WINDOWS,
      bays: REEFER_BAYS,
      pageFacts,
    };
  }

  getState(pageFacts = {}) {
    const days = ReeferClock.upcomingDays(7);
    return {
      version: this.version,
      today: ReeferClock.todayIso(),
      upcomingDays: days,
      firstBookableDate: days[0].date,
      lastBookableDate: days[days.length - 1].date,
      berthWindows: BERTH_WINDOWS,
      bays: REEFER_BAYS,
      stagingBasket: [...this.stagingBasket],
      basketTotalUsd: Number(this.stagingBasket.reduce((acc, x) => acc + x.subtotalUsd, 0).toFixed(2)),
      recentManifestCodes: this.manifests.map((m) => m.manifestCode),
      pageFacts,
    };
  }

  findAvailableBays({ date, window, targetTempC, maxFeeUsd, dualPlugOnly, pharmaGdpOnly } = {}) {
    if (!ReeferClock.isBookableDate(date)) {
      return { ok: false, reason: "Date must be YYYY-MM-DD within the upcoming 7-day berth schedule." };
    }
    const wins = window ? [window] : BERTH_WINDOWS;
    const matches = [];
    for (const bay of REEFER_BAYS) {
      if (typeof targetTempC === "number" && (targetTempC < bay.minTempC || targetTempC > bay.maxTempC)) continue;
      if (typeof maxFeeUsd === "number" && bay.feePer6hUsd > maxFeeUsd) continue;
      if (dualPlugOnly && !bay.dualPlug) continue;
      if (pharmaGdpOnly && !bay.pharmaGdp) continue;
      const openWindows = [];
      for (const w of wins) {
        const free = bay.maxContainers - this._occupiedContainers(bay.id, date, w);
        if (free > 0) openWindows.push({ window: w, freeContainerPlugs: free });
      }
      if (openWindows.length) {
        matches.push({ ...bay, date, openWindows });
      }
    }
    return { ok: true, date, matches };
  }

  addContainer({ bayId, date, window, hsCode = "HS-030617", containers = 1 }) {
    const bay = REEFER_BAYS.find((b) => b.id === bayId);
    if (!bay) return { ok: false, reason: `Unknown reefer bay: ${bayId}` };
    if (!ReeferClock.isBookableDate(date)) return { ok: false, reason: `Date ${date} is outside upcoming 7-day schedule.` };
    if (!BERTH_WINDOWS.includes(window)) return { ok: false, reason: `Invalid berth window: ${window}` };
    const cnt = Number(containers);
    if (!Number.isInteger(cnt) || cnt < 1 || cnt > bay.maxContainers) {
      return { ok: false, reason: `Bay ${bayId} supports 1..${bay.maxContainers} containers per plug window.` };
    }
    const free = bay.maxContainers - this._occupiedContainers(bayId, date, window);
    if (cnt > free) {
      return { ok: false, reason: `Insufficient free plugs on ${bayId} (${free} left for ${date} ${window}).` };
    }
    this.version += 1;
    const item = {
      bayId: bay.id,
      bayName: bay.name,
      date,
      window,
      hsCode,
      containers: cnt,
      subtotalUsd: Number((bay.feePer6hUsd * cnt).toFixed(2)),
    };
    this.stagingBasket.push(item);
    return {
      ok: true,
      version: this.version,
      added: item,
      stagingBasket: [...this.stagingBasket],
      basketTotalUsd: Number(this.stagingBasket.reduce((s, x) => s + x.subtotalUsd, 0).toFixed(2)),
    };
  }

  removeContainer({ bayId, date, window }) {
    const idx = this.stagingBasket.findIndex((x) => x.bayId === bayId && x.date === date && x.window === window);
    if (idx < 0) {
      return { ok: false, reason: `No staged container found for ${bayId} on ${date} ${window}.` };
    }
    this.version += 1;
    const [removed] = this.stagingBasket.splice(idx, 1);
    return {
      ok: true,
      version: this.version,
      removed,
      stagingBasket: [...this.stagingBasket],
      basketTotalUsd: Number(this.stagingBasket.reduce((s, x) => s + x.subtotalUsd, 0).toFixed(2)),
    };
  }

  checkReserveBay({ dispatcherName, dispatcherEmail, expectedVersion, expectedTotalUsd }) {
    if (this.stagingBasket.length === 0) {
      return { ok: false, reason: "Staging basket is empty. Stage at least one reefer plug slot first." };
    }
    if (typeof expectedVersion === "number" && expectedVersion !== this.version) {
      return { ok: false, reason: `State version changed (expected ${expectedVersion}, current ${this.version}). Call get_terminal_state first.` };
    }
    const name = String(dispatcherName || "").trim();
    const email = String(dispatcherEmail || "").trim();
    if (name.length < 2 || !email.includes("@")) {
      return { ok: false, reason: "Valid dispatcherName and dispatcherEmail are required." };
    }
    const totalUsd = Number(this.stagingBasket.reduce((s, x) => s + x.subtotalUsd, 0).toFixed(2));
    if (typeof expectedTotalUsd === "number" && Math.abs(expectedTotalUsd - totalUsd) > 0.01) {
      return { ok: false, reason: `Total mismatch: expectedTotalUsd $${expectedTotalUsd} != basket $${totalUsd.toFixed(2)}.` };
    }
    return {
      ok: true,
      dispatcherName: name,
      dispatcherEmail: email,
      totalUsd,
      items: [...this.stagingBasket],
    };
  }

  reserveBay(args) {
    const check = this.checkReserveBay(args);
    if (!check.ok) return check;
    this.version += 1;
    const code = `PP-${4091 + this.manifests.length}`;
    const manifest = {
      manifestCode: code,
      dispatcherName: check.dispatcherName,
      dispatcherEmail: check.dispatcherEmail,
      status: "CONFIRMED",
      items: check.items,
      totalUsd: check.totalUsd,
    };
    this.manifests.push(manifest);
    this.stagingBasket = [];
    return { ok: true, version: this.version, reservation: manifest };
  }

  lookUpShipment({ manifestCode, consigneeLastName }) {
    const code = String(manifestCode || "").trim().toUpperCase();
    const last = String(consigneeLastName || "").trim().toLowerCase();
    const m = this.manifests.find((x) => x.manifestCode.toUpperCase() === code);
    if (!m) return { ok: false, reason: `Manifest ${code} not found.` };
    const nameParts = m.dispatcherName.trim().toLowerCase().split(/\s+/);
    if (!nameParts.includes(last)) {
      return { ok: false, reason: `Last name does not match manifest ${code}.` };
    }
    const firstDate = m.items[0]?.date || ReeferClock.todayIso();
    const today = ReeferClock.todayIso();
    const daysAhead = Math.round((Date.parse(`${firstDate}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86400000);
    const cancellationFeeUsd = m.status === "CANCELLED" ? 0 : (daysAhead >= 2 ? 0.0 : 12.0);
    return {
      ok: true,
      manifest: { ...m },
      daysAhead,
      cancellationFeeUsd,
      policyNote: daysAhead >= 2 ? "Free cancellation (2+ days ahead)." : "$12.00 late-berth demurrage fee (< 2 days ahead).",
    };
  }

  checkCancelBooking({ manifestCode, consigneeLastName, expectedVersion, expectedFeeUsd }) {
    if (typeof expectedVersion === "number" && expectedVersion !== this.version) {
      return { ok: false, reason: `State version changed (expected ${expectedVersion}, actual ${this.version}).` };
    }
    const lookup = this.lookUpShipment({ manifestCode, consigneeLastName });
    if (!lookup.ok) return lookup;
    if (lookup.manifest.status === "CANCELLED") {
      return { ok: false, reason: `Manifest ${lookup.manifest.manifestCode} is already cancelled.` };
    }
    if (typeof expectedFeeUsd === "number" && Math.abs(expectedFeeUsd - lookup.cancellationFeeUsd) > 0.01) {
      return { ok: false, reason: `Demurrage fee mismatch: expectedFeeUsd $${expectedFeeUsd} != $${lookup.cancellationFeeUsd.toFixed(2)}.` };
    }
    return {
      ok: true,
      manifestCode: lookup.manifest.manifestCode,
      consigneeLastName,
      cancellationFeeUsd: lookup.cancellationFeeUsd,
      totalUsd: lookup.manifest.totalUsd,
    };
  }

  cancelBooking(args) {
    const check = this.checkCancelBooking(args);
    if (!check.ok) return check;
    const m = this.manifests.find((x) => x.manifestCode.toUpperCase() === check.manifestCode.toUpperCase());
    m.status = "CANCELLED";
    this.version += 1;
    return { ok: true, version: this.version, cancelledManifest: { ...m }, demurrageFeeUsd: check.cancellationFeeUsd };
  }
}
