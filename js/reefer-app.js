import { BERTH_WINDOWS, REEFER_BAYS, ReeferClock, ReeferStore } from "./reefer-data.js";

export { BERTH_WINDOWS, REEFER_BAYS, ReeferClock };

export class PortPulseApp {
  constructor() {
    this.store = new ReeferStore();
    this.selectedDate = ReeferClock.todayIso();
    this.selectedWindow = BERTH_WINDOWS[1];
  }

  static pageFacts() {
    const el = typeof document !== "undefined" ? document.querySelector("#terminal-policies-summary") : null;
    return {
      siteName: "PortPulse Refrigerated Cargo Hub",
      location: "Deepwater Berth 7, Cryo Container Terminal",
      hours: "24/7 continuous shore-power monitoring (planned breaker audit 03:00-03:45 UTC)",
      paymentAndBilling: "Terminal account invoicing on gate check-in via bill-of-lading reference; online staging reserves plug slots without collecting card numbers.",
      policiesSummary: el ? el.textContent.trim() : "Free berth cancellation 2+ days ahead; $12.00 late-release demurrage fee within 1 day. Pharma GDP bays cap at 1 unit/window.",
      policiesPage: "./policies.html",
      partnerCustomsOracleUrl: "https://briantrivo.github.io/clearcustoms-tariff-oracle/",
      partnerCustomsNetworkUrl: "https://briantrivo.github.io/clearcustoms-tariff-oracle/clearcustoms_oracle",
      notSupported: [
        "Cannot charge corporate Visa/Mastercard cards or settle customs duties online",
        "Cannot issue legally binding Certificates of Origin or override veterinary customs holds",
        "Cannot physically toggle shipboard cranes or reefers' high-voltage breakers without dockside crew authorization",
      ],
    };
  }

  bayIds() {
    return this.store.bayIds();
  }

  getState() {
    return this.store.getState(PortPulseApp.pageFacts());
  }

  findAvailableBays(args) {
    return this.store.findAvailableBays(args);
  }

  addContainer(args) {
    const res = this.store.addContainer(args);
    if (res.ok) this.render();
    return res;
  }

  removeContainer(args) {
    const res = this.store.removeContainer(args);
    if (res.ok) this.render();
    return res;
  }

  checkReserveBay(args) {
    return this.store.checkReserveBay(args);
  }

  reserveBay(args) {
    const res = this.store.reserveBay(args);
    if (res.ok) this.render();
    return res;
  }

  lookUpShipment(args) {
    return this.store.lookUpShipment(args);
  }

  checkCancelBooking(args) {
    return this.store.checkCancelBooking(args);
  }

  cancelBooking(args) {
    const res = this.store.cancelBooking(args);
    if (res.ok) this.render();
    return res;
  }

  mountDom() {
    const dateSel = document.querySelector("#bay-date-select");
    const winSel = document.querySelector("#bay-window-select");
    if (!dateSel || !winSel) return;

    dateSel.innerHTML = "";
    for (const d of ReeferClock.upcomingDays(7)) {
      dateSel.append(new Option(`${d.date} (${d.weekday})`, d.date));
    }
    winSel.innerHTML = "";
    for (const w of BERTH_WINDOWS) {
      winSel.append(new Option(w, w));
    }
    dateSel.value = this.selectedDate;
    winSel.value = this.selectedWindow;

    dateSel.addEventListener("change", () => {
      this.selectedDate = dateSel.value;
      this.render();
    });
    winSel.addEventListener("change", () => {
      this.selectedWindow = winSel.value;
      this.render();
    });

    const checkoutForm = document.querySelector("#checkout-form");
    if (checkoutForm) {
      checkoutForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const fb = document.querySelector("#checkout-feedback");
        const dispatcherName = document.querySelector("#dispatcher-name-input")?.value || "";
        const dispatcherEmail = document.querySelector("#dispatcher-email-input")?.value || "";
        const check = this.checkReserveBay({ dispatcherName, dispatcherEmail, expectedVersion: this.store.version });
        if (!check.ok) {
          if (fb) fb.textContent = check.reason;
          return;
        }
        const res = this.reserveBay({
          dispatcherName: check.dispatcherName,
          dispatcherEmail: check.dispatcherEmail,
          expectedVersion: this.store.version,
          expectedTotalUsd: check.totalUsd,
        });
        if (fb) {
          fb.textContent = res.ok
            ? `Confirmed ${res.reservation.manifestCode} ($${res.reservation.totalUsd.toFixed(2)}).`
            : res.reason;
        }
        if (res.ok) checkoutForm.reset();
      });
    }

    const cancelForm = document.querySelector("#cancel-form");
    if (cancelForm) {
      cancelForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const fb = document.querySelector("#cancel-feedback");
        const manifestCode = document.querySelector("#cancel-code-input")?.value || "";
        const consigneeLastName = document.querySelector("#cancel-lastname-input")?.value || "";
        const check = this.checkCancelBooking({ manifestCode, consigneeLastName, expectedVersion: this.store.version });
        if (!check.ok) {
          if (fb) fb.textContent = check.reason;
          return;
        }
        const res = this.cancelBooking({
          manifestCode: check.manifestCode,
          consigneeLastName: check.consigneeLastName,
          expectedVersion: this.store.version,
          expectedFeeUsd: check.cancellationFeeUsd,
        });
        if (fb) {
          fb.textContent = res.ok
            ? `Cancelled ${res.cancelledManifest.manifestCode} (Demurrage fee: $${res.demurrageFeeUsd.toFixed(2)}).`
            : res.reason;
        }
        if (res.ok) cancelForm.reset();
      });
    }
    this.render();
  }

  render() {
    const cards = document.querySelector("#bay-cards");
    if (cards) {
      cards.innerHTML = "";
      const avail = this.store.findAvailableBays({ date: this.selectedDate, window: this.selectedWindow });
      const freeById = new Map((avail.matches || []).map((m) => [m.id, m.openWindows[0]?.freeContainerPlugs || 0]));
      for (const bay of REEFER_BAYS) {
        const free = freeById.get(bay.id) || 0;
        const card = document.createElement("article");
        card.className = "card";
        card.innerHTML = `
          <div class="card-top">
            <span class="badge">${bay.minTempC}C to ${bay.maxTempC}C</span>
            <span class="zone">${bay.locationZone}</span>
          </div>
          <h3>${bay.name} (${bay.id})</h3>
          <p class="price">$${bay.feePer6hUsd.toFixed(2)} / 6h plug <small>${bay.voltage} · ${bay.pharmaGdp ? "GDP Certified" : "Standard Reef"}</small></p>
          <p class="hint">Free plugs (${this.selectedDate} ${this.selectedWindow}): <strong>${free}/${bay.maxContainers}</strong></p>
        `;
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "btn-secondary";
        btn.textContent = free > 0 ? "Stage 1 Reefer Unit" : "Berth Full";
        btn.disabled = free === 0;
        btn.addEventListener("click", () => {
          this.addContainer({ bayId: bay.id, date: this.selectedDate, window: this.selectedWindow, containers: 1 });
        });
        card.append(btn);
        cards.append(card);
      }
    }

    const bl = document.querySelector("#basket-list");
    if (bl) {
      bl.innerHTML = "";
      for (const it of this.store.stagingBasket) {
        const li = document.createElement("li");
        li.textContent = `${it.bayId} · ${it.date} ${it.window} (${it.containers}x ${it.hsCode}) — $${it.subtotalUsd.toFixed(2)} `;
        const rm = document.createElement("button");
        rm.type = "button";
        rm.className = "btn-link";
        rm.textContent = "Remove";
        rm.addEventListener("click", () => this.removeContainer({ bayId: it.bayId, date: it.date, window: it.window }));
        li.append(rm);
        bl.append(li);
      }
    }

    const tot = document.querySelector("#basket-total");
    if (tot) {
      const sum = this.store.stagingBasket.reduce((s, x) => s + x.subtotalUsd, 0);
      tot.textContent = `$${sum.toFixed(2)}`;
    }

    const ml = document.querySelector("#manifests-list");
    if (ml) {
      ml.innerHTML = "";
      for (const m of this.store.manifests) {
        const li = document.createElement("li");
        li.textContent = `${m.manifestCode} (${m.dispatcherName}) — ${m.status} · $${m.totalUsd.toFixed(2)}`;
        ml.append(li);
      }
    }
  }
}

PortPulseApp.page = new PortPulseApp();
if (typeof document !== "undefined") {
  document.addEventListener("DOMContentLoaded", () => PortPulseApp.page.mountDom());
}
