/* =========================================================================
       6. STATE & DOM REFERENCES
       ========================================================================= */
    const storage = new RelictStorage();
    const audio = new VaultAudio();
    const $ = id => document.getElementById(id);

    const state = {
      vaultMap: new Map(),
      mediaCache: new Map(),
      sectors: ["SEC-01"],
      activeSector: "SEC-01",
      view: "RACK", // RACK (Translucent Cassettes over Hex Bedrock) | BAY (50-Slot 2D Matrix)
      chainVerified: true,
      activeKey: null,
      activeSide: "A", // A (Shell) | B (Manuscript Writer)
      isNewDraft: false,
      editorDirty: false,
      tagInputOpen: false, previewMode: false, findOpen: false, undoStack: {}, redoStack: {},
      unlockedKeys: new Set(),
      filter: { query: "", domain: "ALL", tags: new Set(), media: false, todo: false, pinned: false, sealed: false },
      sortBy: "updated",
      cdInterval: null,
      batchMode: false,
      selectedKeys: new Set()
    };

    const dom = {
      bootOverlay: $("bootOverlay"), bootChainLine: $("bootChainLine"),
      btnPrtsMenu: $("btnPrtsMenu"), btnQuickSector: $("btnQuickSector"), topVital: $("topVital"),
      btnAudio: $("btnAudio"), audioWave: $("audioWave"),
      vaultChamber: $("vaultChamber"), hexBedrockCanvas: $("hexBedrockCanvas"), cryptoPulseVeil: $("cryptoPulseVeil"),
      paneRack: $("paneRack"), rackGrid: $("rackGrid"), paneBay: $("paneBay"), bayMatrix: $("bayMatrix"),
      emptyState: $("emptyState"), btnResetEmpty: $("btnResetEmpty"),
      dockSearch: $("dockSearch"), dockSearchJp: $("dockSearchJp"), dockSearchEn: $("dockSearchEn"),
      dockSearchCount: $("dockSearchCount"), btnDockClear: $("btnDockClear"),
      dockNew: $("dockNew"), dockView: $("dockView"), dockViewJp: $("dockViewJp"), dockViewEn: $("dockViewEn"),
      hudCoords: $("hudCoords"), hudComment: $("hudComment"),
      chamberModal: $("chamberModal"), flipCard: $("flipCard"), frostVeilA: $("frostVeilA"), frostVeilB: $("frostVeilB"),
      sideACode: $("sideACode"), sideBCode: $("sideBCode"), sideAContent: $("sideAContent"), sideBInner: $("sideBInner"),
      btnFlipToB: $("btnFlipToB"), btnFlipToA: $("btnFlipToA"),
      toolTask: $("toolTask"), toolPhoto: $("toolPhoto"), toolSeal: $("toolSeal"),
      toolPin: $("toolPin"), toolExport: $("toolExport"), toolDelete: $("toolDelete"),
      drawerBackdrop: $("drawerBackdrop"), searchDrawer: $("searchDrawer"), searchInput: $("searchInput"),
      btnClearQuery: $("btnClearQuery"), drawerCount: $("drawerCount"), drawerDomains: $("drawerDomains"),
      drawerTags: $("drawerTags"), btnResetDrawer: $("btnResetDrawer"), btnCloseDrawer: $("btnCloseDrawer"),
      sheetBackdrop: $("sheetBackdrop"), sheetSeal: $("sheetSeal"), btnCloseSealSheet: $("btnCloseSealSheet"),
      sealPassIn: $("sealPassIn"), btnDoAes: $("btnDoAes"), sealTimeIn: $("sealTimeIn"), btnDoTime: $("btnDoTime"),
      prtsModal: $("prtsModal"), btnClosePrts: $("btnClosePrts"), settingsStats: $("settingsStats"),
      prtsSectorList: $("prtsSectorList"), btnSetAudio: $("btnSetAudio"), btnSetRandom: $("btnSetRandom"),
      btnOpenIngest: $("btnOpenIngest"), btnExportJson: $("btnExportJson"), btnExportMd: $("btnExportMd"),
      gistToken: $("gistToken"), gistId: $("gistId"), btnGistPush: $("btnGistPush"), btnGistPull: $("btnGistPull"),
      ingestModal: $("ingestModal"), btnCloseIngest: $("btnCloseIngest"), ingestInput: $("ingestInput"), btnDoIngest: $("btnDoIngest"),
      exportModal: $("exportModal"), btnCloseExport: $("btnCloseExport"), exportOut: $("exportOut"),
      btnExpMdMode: $("btnExpMdMode"), btnExpJsonMode: $("btnExpJsonMode"), btnCopyExport: $("btnCopyExport"),
      lightboxModal: $("lightboxModal"), lightboxImg: $("lightboxImg"),
      salvageScan: $("salvageScan"), photoFileInput: $("photoFileInput"), toastBox: $("toastBox")
    };

    const bedrock = new HexBedrockEngine(dom.hexBedrockCanvas);
    const escapeHtml = s => String(s || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    const escapeAttr = s => escapeHtml(s).replace(/"/g, "&quot;");

    let toastTimer = null;
    function showToast(msg) {
      dom.toastBox.textContent = msg;
      dom.toastBox.classList.add("is-visible");
      window.clearTimeout(toastTimer);
      toastTimer = window.setTimeout(() => dom.toastBox.classList.remove("is-visible"), 2400);
    }

    let pulseTimer = null;
    function triggerCryptoPulse(opName, hashHex) {
      const h = hashHex || "0".repeat(64);
      dom.cryptoPulseVeil.textContent =
`java.security.MessageDigest.getInstance("SHA-256") // ${opName}
HEX  : ${h}
BITS : ${hexToBinaryPreview(h, 64)}
STATE: FIXITY_VERIFIED // ${state.activeSector} // -18.4°C`;
      dom.cryptoPulseVeil.classList.add("is-pulsing");
      window.clearTimeout(pulseTimer);
      pulseTimer = window.setTimeout(() => dom.cryptoPulseVeil.classList.remove("is-pulsing"), 320);
    }

    function getAliceVital() {
      const h = new Date().getHours(), night = h >= 1 && h < 5;
      return { bpm: night ? 54 : 62, core: night ? "36.2" : "36.5", status: night ? "DROWSY" : "NOMINAL", line: night ? "ALice · 54bpm · DROWSY" : "ALice · 62bpm · UV_ARRAY NOMINAL" };
    }
    function setFooterLog(text, isDiary = false) { dom.hudComment.textContent = text; dom.hudComment.classList.toggle("is-diary", isDiary); }

    /* =========================================================================
       7. FILTERING, SORTING & TRANSLUCENT CASSETTE RENDERER
       ========================================================================= */
    function getAllVaultTags() {
      const map = new Map();
      for (const it of state.vaultMap.values()) for (const t of (it.tags || [])) map.set(t, (map.get(t) || 0) + 1);
      return Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
    }
    function countFilters() {
      let n = 0;
      if (state.filter.query.trim()) n++;
      if (state.filter.domain !== "ALL") n++;
      n += state.filter.tags.size;
      if (state.filter.media) n++;
      if (state.filter.todo) n++;
      if (state.filter.pinned) n++;
      if (state.filter.sealed) n++;
      return n;
    }
    function matchesFilters(item) {
      if (!item) return false;
      if (state.filter.domain !== "ALL" && item.domain !== state.filter.domain) return false;
      for (const t of state.filter.tags) if (!(item.tags || []).includes(t)) return false;
      if (state.filter.media && !(item.media || []).length) return false;
      if (state.filter.todo && !/- \[ \]/.test(item.body || "")) return false;
      if (state.filter.pinned && !item.pinned) return false;
      if (state.filter.sealed && item.crypto.flag !== "E" && item.crypto.flag !== "T") return false;
      const raw = state.filter.query.trim();
      if (raw) {
        const tokens = raw.toLowerCase().split(/\s+/).filter(Boolean);
        const hay = `${item.id} ${item.sector} ${item.bay} ${item.domain} ${item.title} ${item.body} ${(item.tags || []).join(" ")}`.toLowerCase();
        for (const tok of tokens) {
          if (tok.startsWith("-") && tok.length > 1) { if (hay.includes(tok.slice(1))) return false; }
          else if (!hay.includes(tok)) return false;
        }
      }
      return true;
    }
    function sortSpecimens(list) {
      return [...list].sort((a, b) => {
        if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
        if (state.sortBy === "created") return b.created.localeCompare(a.created);
        if (state.sortBy === "bay") return a.key.localeCompare(b.key);
        if (state.sortBy === "title") return (getDisplayHeadline(a) || a.id).localeCompare(getDisplayHeadline(b) || b.id, "ja");
        return b.updated.localeCompare(a.updated);
      });
    }
    function resetAllFilters() {
      state.filter.query = ""; state.filter.domain = "ALL"; state.filter.tags.clear();
      state.filter.media = false; state.filter.todo = false; state.filter.pinned = false; state.filter.sealed = false;
      dom.searchInput.value = "";
      audio.playClick();
      bedrock.triggerWave(bedrock.w * 0.3, bedrock.h * 0.85, 13, 0.7);
      renderAll();
    }

    function buildCassetteHtml(item) {
      const info = DOMAINS[item.domain] || DOMAINS.EP;
      const spineCls = item.domain === "AR" ? "cassette-spine cassette-spine--AR" : item.domain === "AP" ? "cassette-spine cassette-spine--AP" : "cassette-spine";
      const spineStyle = (item.domain === "AR" || item.domain === "AP") ? "" : `style="background:${info.color};"`;
      const isLocked = (item.crypto.flag === "E" && !state.unlockedKeys.has(item.key)) ||
                       (item.crypto.flag === "T" && Date.parse(item.crypto.unlock_after || 0) > Date.now());
      const headline = getDisplayHeadline(item) || item.codeMain;
      const mediaArr = !isLocked ? (item.media || []) : [];
      const pinMedia = mediaArr.length && !item.cover_hidden ? (mediaArr.find(m => m.pin_front) || mediaArr[0]) : null;
      const pinSrc = pinMedia ? (state.mediaCache.get(pinMedia.id) || pinMedia.thumb_webp) : null;
      const mediaCount = mediaArr.length;
      const scrawl = getAliceCryoNote(item);

      let innerBody = "";
      if (isLocked) {
        const sealLabel = item.crypto.flag === "T" ? `TIME-LOCK · ${item.crypto.unlock_after.slice(0, 10)}` : "AES-256-GCM SEALED";
        innerBody = `
          <div class="cassette-seal-veil">
            <span>${sealLabel}</span>
            <span class="cassette-seal-bits">${hexToBinaryPreview(item.crypto.hash || "0", 28)}</span>
          </div>`;
      } else {
        const excerpt = maskRedacted(item.body || "").replace(/^#+\s*/gm, "").replace(/\s+/g, " ").trim();
        innerBody = excerpt && excerpt !== headline ? `<div class="cassette-excerpt">${escapeHtml(excerpt)}</div>` : "";
      }

      const isSel = state.batchMode && state.selectedKeys.has(item.key);
      return `
        <article class="cassette ${isSel ? "is-batch-selected" : ""}" data-skey="${item.key}" role="button" tabindex="0" aria-label="${escapeAttr(headline)}">
          ${state.batchMode ? `<span class="cassette-batch-check" aria-hidden="true">${isSel ? "✓" : ""}</span>` : ""}
          <!-- Internal Silver PCB Traces & Optical Crystal Ring Visible Through Quartz Shell -->
          <img class="cassette-math-field" src="${getMathFieldUrl(item.crypto?.hash || item.key, info.color, 210, 310)}" alt="" aria-hidden="true" />

          <div class="${spineCls}" ${spineStyle}></div>

          <div class="cassette-body">
            <div class="cassette-top">
              <span class="cassette-code">${item.codeMain}<span class="cassette-code-tail">${item.codeTail}</span></span>
              <span class="cassette-bay">${item.pinned ? "★ " : ""}${item.bay}</span>
            </div>

            <div class="cassette-window">
              <div class="cassette-dom-row">
                <span style="color:${info.color};font-weight:400;font-family:var(--font-display);letter-spacing:0.16em;">${item.domain} · ${info.label}</span>
                <span style="font-family:var(--font-serif);font-size:10px;font-weight:800;color:var(--prts-ink);letter-spacing:0.12em;">${info.kanji}</span>
              </div>
              <div class="cassette-title">${escapeHtml(headline)}</div>
              ${innerBody}
              <div class="cassette-tags">${(item.tags || []).slice(0, 3).map(t => `<span>#${escapeHtml(t)}</span>`).join("")}</div>
            </div>

            ${pinSrc
              ? `<div class="cassette-sticker ${mediaCount > 1 ? "is-stack" : ""}" style="transform:rotate(${pinMedia.angle || -1.5}deg);">${mediaCount > 1 ? `<span class="cassette-sticker-count">01/${String(mediaCount).padStart(2, "0")}</span>` : ""}<img src="${pinSrc}" alt="" /></div>`
              : ""}
            ${scrawl ? `<div class="cassette-scrawl ${pinSrc ? "cassette-scrawl--under-photo" : ""}" style="transform:rotate(${scrawl.tilt}deg);">${scrawl.html}</div>` : ""}
          </div>
        </article>`;
    }

    function renderAll() {
      const all = Array.from(state.vaultMap.values());
      const hits = sortSpecimens(all.filter(matchesFilters));
      const fCount = countFilters();

      dom.btnQuickSector.textContent = state.activeSector;
      dom.drawerCount.textContent = `${hits.length} 件一致`;

      dom.paneRack.classList.toggle("is-active", state.view === "RACK");
      dom.paneBay.classList.toggle("is-active", state.view === "BAY");

      // Floating Dock Block 1 (Zero Truncation)
      dom.dockSearch.classList.toggle("has-filter", fCount > 0);
      dom.btnDockClear.classList.toggle("is-visible", fCount > 0);
      if (fCount > 0) {
        const tagFirst = state.filter.domain !== "ALL" ? state.filter.domain : (Array.from(state.filter.tags)[0] ? `#${Array.from(state.filter.tags)[0]}` : "絞込中");
        dom.dockSearchJp.textContent = tagFirst;
        dom.dockSearchEn.textContent = `MATCH // ${String(hits.length).padStart(2, "0")}`;
        dom.dockSearchCount.textContent = String(hits.length).padStart(2, "0");
        dom.dockSearchCount.style.display = "inline-block";
      } else {
        dom.dockSearchJp.textContent = "検索";
        dom.dockSearchEn.textContent = "SEARCH // FILTER";
        dom.dockSearchCount.style.display = "none";
      }

      // Floating Dock Block 3 (Clear 2-Way Toggle: RACK ⇄ 50-BAY)
      if (state.view === "RACK") {
        dom.dockViewJp.textContent = "区画";
        dom.dockViewEn.textContent = "50-BAY";
      } else {
        dom.dockViewJp.textContent = "標本";
        dom.dockViewEn.textContent = "RACK";
      }

      renderSearchDrawer();
      const secHits = hits.filter(it => it.sector === state.activeSector);
      if (state.view === "RACK") renderRackView(fCount > 0 ? hits : secHits);
      else renderBayView(fCount > 0);

      dom.emptyState.classList.toggle("is-visible", fCount > 0 && hits.length === 0);

      const vital = getAliceVital();
      dom.topVital.innerHTML = `<span class="ext-led" title="EXT_LINK: ONE-WAY OBSERVER"></span><strong>ALice</strong><span class="hide-sm">// ${vital.bpm}bpm</span>`;
      dom.hudCoords.textContent = `${state.activeSector} · ${String(all.length).padStart(2, "0")} RELICS · ${state.chainVerified ? "VERIFIED" : "CHECK"}`;
      if (typeof renderBatchBar === "function") renderBatchBar();
    }

    function bindCassetteClicks(container) {
      container.querySelectorAll("[data-skey]").forEach(el => {
        el.addEventListener("click", e => {
          if (dragMoved) return;
          e.stopPropagation();
          if (state.batchMode && typeof toggleBatchSelect === "function") {
            toggleBatchSelect(el.dataset.skey);
            return;
          }
          const rect = el.getBoundingClientRect();
          const cRect = dom.vaultChamber.getBoundingClientRect();
          bedrock.triggerWave(rect.left + rect.width / 2 - cRect.left, rect.top + rect.height / 2 - cRect.top, 18, 0.9);
          extractAndOpen(el.dataset.skey, el, "A");
        });
      });
    }

    function renderRackView(list) {
      dom.rackGrid.innerHTML = list.map(buildCassetteHtml).join("");
      bindCassetteClicks(dom.rackGrid);
    }

    function renderBayView(hasFilter) {
      let html = "";
      for (let r = 1; r <= ROWS; r++) {
        const rowStr = String(r).padStart(2, "0");
        for (let c = 0; c < COLS.length; c++) {
          const bay = `${COLS[c]}-${rowStr}`;
          const key = `${state.activeSector}:${bay}`;
          const item = state.vaultMap.get(key);
          if (item) {
            const cls = hasFilter ? (matchesFilters(item) ? "bay-slot is-match" : "bay-slot is-dimmed") : "bay-slot";
            html += `<div class="${cls}">${buildCassetteHtml(item)}</div>`;
          } else {
            const cls = hasFilter ? "bay-slot is-dimmed" : "bay-slot";
            html += `<div class="${cls}"><button type="button" class="bay-empty" data-empty-bay="${bay}"><span class="bay-empty__cross">+</span><span class="bay-empty__coord">${bay}</span></button></div>`;
          }
        }
      }
      dom.bayMatrix.innerHTML = html;
      bindCassetteClicks(dom.bayMatrix);
      dom.bayMatrix.querySelectorAll("[data-empty-bay]").forEach(b => b.addEventListener("click", e => {
        if (!dragMoved) {
          const cRect = dom.vaultChamber.getBoundingClientRect();
          bedrock.triggerWave(e.clientX - cRect.left, e.clientY - cRect.top, 16, 0.85);
          createNewAt(state.activeSector, b.dataset.emptyBay);
        }
      }));
    }

    function renderSearchDrawer() {
      let dHtml = `<button type="button" class="dom-choice ${state.filter.domain === "ALL" ? "is-active" : ""}" data-dd="ALL" style="${state.filter.domain === "ALL" ? "border-bottom-color:var(--uv-core);" : ""}"><span class="dom-choice__en">ALL</span><span class="dom-choice__gr">ΠΑΝ</span></button>`;
      for (const [c, inf] of Object.entries(DOMAINS)) {
        const act = state.filter.domain === c;
        dHtml += `<button type="button" class="dom-choice ${act ? "is-active" : ""}" data-dd="${c}" style="${act ? `border-bottom-color:${inf.color};` : ""}"><span class="dom-choice__en" style="font-family:var(--font-serif);font-size:12px;font-weight:800;letter-spacing:0.12em;">${inf.kanji}</span><span class="dom-choice__gr" style="font-family:var(--font-display);letter-spacing:0.08em;">${c} · ${inf.label}</span></button>`;
      }
      dom.drawerDomains.innerHTML = dHtml;
      dom.drawerDomains.querySelectorAll("[data-dd]").forEach(b => b.addEventListener("click", () => {
        state.filter.domain = b.dataset.dd; audio.playClick();
        bedrock.triggerWave(bedrock.w * 0.5, bedrock.h * 0.65, 14, 0.75);
        renderAll();
      }));

      const tags = getAllVaultTags();
      dom.drawerTags.innerHTML = tags.length
        ? tags.map(([t, cnt]) => `<button type="button" class="tag-toggle ${state.filter.tags.has(t) ? "is-active" : ""}" data-dt="${escapeAttr(t)}">#${escapeHtml(t)} (${cnt})</button>`).join("")
        : `<span style="font-size:10.5px;color:var(--prts-dim);">タグなし</span>`;
      dom.drawerTags.querySelectorAll("[data-dt]").forEach(b => b.addEventListener("click", () => {
        const t = b.dataset.dt;
        if (state.filter.tags.has(t)) state.filter.tags.delete(t); else state.filter.tags.add(t);
        audio.playClick(); renderAll();
      }));

      document.querySelectorAll("[data-attr]").forEach(b => b.classList.toggle("is-active", Boolean(state.filter[b.dataset.attr])));
      document.querySelectorAll("[data-sort]").forEach(b => b.classList.toggle("is-active", state.sortBy === b.dataset.sort));
    }
