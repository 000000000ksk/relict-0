/* =========================================================================
       9. ACTIONS, PRTS SYSTEM PANEL, GIST SYNC & INTERACTION RIPPLES
       ========================================================================= */
    function findFreeBay() {
      for (const sec of state.sectors) {
        for (let r = 1; r <= ROWS; r++) {
          for (let c = 0; c < COLS.length; c++) {
            const bay = `${COLS[c]}-${String(r).padStart(2, "0")}`;
            if (!state.vaultMap.has(`${sec}:${bay}`)) return { sector: sec, bay };
          }
        }
      }
      const next = `SEC-${String(state.sectors.length + 1).padStart(2, "0")}`;
      state.sectors.push(next);
      return { sector: next, bay: "A-01" };
    }

    async function createNewAt(sector, bay) {
      const item = normalizeSpecimen({ sector, bay, domain: "EP", source: "QUICK_MEMO", title: "", body: "" });
      state.vaultMap.set(item.key, item);
      state.activeSector = sector;
      await recalculateChain(); await storage.saveSpecimen(item);
      openChamber(item.key, "B", true);
      window.setTimeout(() => $("ltTitle")?.focus(), 200);
    }

    function specimenToMarkdown(it) {
      return `---\nid: "${it.id}"\ndomain: "${it.domain}"\nbay: "${it.sector} ${it.bay}"\ntags: [${(it.tags || []).map(t => `"${t}"`).join(", ")}]\nmaster_hash: "${it.crypto.master_hash}"\nstate_hash: "${it.crypto.hash}"\n---\n\n# ${getDisplayHeadline(it) || it.codeMain}\n\n${it.body || ""}\n`;
    }

    function specimenToPlainText(it) {
      const info = DOMAINS[it.domain] || DOMAINS.EP;
      return `PROJECT HYPERBOREA // RELICT-0\n${it.id}  [${info.kanji} / ${it.domain}·${info.label}]  ${it.sector} ${it.bay}\nUPDATED: ${it.updated}\n========================================\n${getDisplayHeadline(it) || it.codeMain}\n\n${it.body || ""}\n\n----------------------------------------\nMASTER_SHA256: ${it.crypto.master_hash}\nSTATE_SHA256 : ${it.crypto.hash}\n`;
    }

    function specimenToHtmlDossier(it) {
      const info = DOMAINS[it.domain] || DOMAINS.EP;
      const title = escapeHtml(getDisplayHeadline(it) || it.codeMain);
      const body = escapeHtml(it.body || "").replace(/\n/g, "<br/>");
      return `<!DOCTYPE html><html lang="ja"><head><meta charset="UTF-8"/><title>${title} — RELICT-0</title><style>body{font-family:sans-serif;max-width:740px;margin:32px auto;padding:0 20px;color:#111520;line-height:1.8;}header{border-top:3px solid #111520;border-bottom:1px solid #111520;padding:12px 0;margin-bottom:20px;display:flex;justify-content:space-between;font-family:monospace;font-size:12px;}h1{font-family:serif;font-size:26px;margin:0 0 12px;}footer{margin-top:28px;padding-top:12px;border-top:1px dashed #8a95a8;font-family:monospace;font-size:11px;color:#475266;word-break:break-all;}</style></head><body><header><span>PROJECT HYPERBOREA // RELICT-0</span><span>${escapeHtml(it.id)} · ${info.kanji}</span></header><h1>${title}</h1><div>${body}</div><footer>BAGIT RFC 8493 // MASTER: ${escapeHtml(it.crypto.master_hash)}<br/>STATE: ${escapeHtml(it.crypto.hash)}</footer></body></html>`;
    }

    function formatInlineMd(escapedLine) {
      return escapedLine
        .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
        .replace(/`([^`]+)`/g, "<code>$1</code>")
        .replace(/\|\|([^|]+)\|\|/g, (_, inner) => {
          const mask = "█".repeat(Math.max(4, Math.min(18, inner.length)));
          return `<span class="redact-block" data-raw="${escapeAttr(inner)}" data-mask="${mask}" data-revealed="0" title="タップで復号開示">${mask}</span>`;
        })
        .replace(/\[\[([^\]]+)\]\]/g, (_, target) => {
          return `<button type="button" class="resonance-link" data-reslink="${escapeAttr(target.trim())}">[[${target}]]</button>`;
        })
        .replace(/(https?:\/\/[^\s<]+)/g, `<a href="$1" target="_blank" rel="noopener noreferrer" style="color:var(--uv-ink);">$1</a>`);
    }

    function renderMarkdownPreview(raw) {
      const lines = String(raw || "").split("\n");
      const out = [];
      const isTableRow = l => /^\|.+\|$/.test(l.trim());
      const isTableSep = l => /^\|[\s:\-|]+\|$/.test(l.trim()) && l.includes("-");
      const splitCells = l => {
        const saved = [];
        const safe = l.trim().replace(/^\|/, "").replace(/\|$/, "").replace(/\|\|([^|]+)\|\|/g, m => { saved.push(m); return `\x00RD${saved.length - 1}\x00`; });
        return safe.split("|").map(c => formatInlineMd(escapeHtml(c.trim().replace(/\x00RD(\d+)\x00/g, (_, idx) => saved[Number(idx)]))));
      };

      for (let i = 0; i < lines.length; i++) {
        const ln = lines[i];
        if (isTableRow(ln) && i + 1 < lines.length && isTableSep(lines[i + 1])) {
          const headers = splitCells(ln);
          i += 2;
          const bodyRows = [];
          while (i < lines.length && isTableRow(lines[i])) {
            bodyRows.push(splitCells(lines[i]));
            i++;
          }
          i--;
          out.push(
            `<div class="md-table-wrap"><table class="md-table"><thead><tr>${headers.map(h => `<th>${h}</th>`).join("")}</tr></thead><tbody>${bodyRows.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`
          );
          continue;
        }
        const s = escapeHtml(ln);
        if (/^###\s+/.test(ln)) { out.push(`<h3>${formatInlineMd(s.replace(/^###\s+/, ""))}</h3>`); continue; }
        if (/^##\s+/.test(ln)) { out.push(`<h2>${formatInlineMd(s.replace(/^##\s+/, ""))}</h2>`); continue; }
        if (/^#\s+/.test(ln)) { out.push(`<h1>${formatInlineMd(s.replace(/^#\s+/, ""))}</h1>`); continue; }
        if (/^>\s?/.test(ln)) { out.push(`<blockquote>${formatInlineMd(s.replace(/^&gt;\s?/, ""))}</blockquote>`); continue; }
        if (/^---+$/.test(ln.trim())) { out.push(`<hr style="border:none;border-top:1px solid rgba(15,20,32,0.16);margin:10px 0;"/>`); continue; }
        const fmt = formatInlineMd(s);
        out.push(fmt ? `<p style="margin:3px 0;">${fmt}</p>` : `<div style="height:8px;"></div>`);
      }
      return out.join("");
    }

    function findCrossRefs(item) {
      const refs = new Map();
      const body = String(item.body || "");
      const m = body.matchAll(/\[\[([^\]]+)\]\]/g);
      for (const hit of m) {
        const q = hit[1].trim().toLowerCase();
        const qClean = q.replace(/^#/, "");
        for (const other of state.vaultMap.values()) {
          if (other.key === item.key) continue;
          const shortCode = `${other.domain}-${other.seq}`.toLowerCase();
          if (other.id.toLowerCase().includes(qClean) || shortCode === qClean || (other.title || "").toLowerCase().includes(qClean) || other.bay.toLowerCase() === qClean) {
            refs.set(other.key, { item: other, dir: "→" });
          }
        }
      }
      const myTitle = (item.title || "").trim().toLowerCase();
      const myShort = `${item.domain}-${item.seq}`.toLowerCase();
      const myIdLow = (item.id || "").toLowerCase();
      for (const other of state.vaultMap.values()) {
        if (other.key === item.key) continue;
        const ob = String(other.body || "").toLowerCase();
        if ((myIdLow && ob.includes(`[[${myIdLow}]]`)) || (myIdLow && ob.includes(`[[#${myIdLow}]]`)) || ob.includes(`[[#${myShort}]]`) || ob.includes(`[[${myShort}]]`) || (myTitle && ob.includes(`[[${myTitle}]]`))) {
          if (!refs.has(other.key)) refs.set(other.key, { item: other, dir: "←" });
        }
      }
      return Array.from(refs.values());
    }

    function triggerDownloadFile(filename, content, mime) {
      const blob = new Blob([content], { type: mime });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url; a.download = filename;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }

    function printSpecimenDossier(it) {
      const el = $("printDossier");
      if (!el || !it) return;
      const info = DOMAINS[it.domain] || DOMAINS.EP;
      const photos = (it.media || []).map(m => {
        const src = state.mediaCache.get(m.id) || m.thumb_webp;
        return src ? `<figure style="margin:0;"><img src="${src}" alt="${escapeAttr(m.caption || "specimen")}"/><figcaption style="font-size:8pt;color:#555;margin-top:3px;">${escapeHtml(m.caption || "")}</figcaption></figure>` : "";
      }).join("");
      el.innerHTML = `
        <div class="pd-head">
          <div>
            <div style="font-size:14pt;font-weight:800;letter-spacing:0.06em;">PROJECT HYPERBOREA // RELICT-0</div>
            <div style="font-family:monospace;font-size:8pt;color:#475266;">SVALBARD CRYOGENIC ARCHIVE · 78°14'N · -18.4°C</div>
          </div>
          <div style="text-align:right;font-family:monospace;font-size:9pt;">
            <strong style="font-family:serif;font-size:13pt;">[${info.kanji}]</strong> ${it.domain}·${info.label}<br/>
            ${escapeHtml(it.id)} · ${it.sector} ${it.bay}
          </div>
        </div>
        <div class="pd-title">${escapeHtml(getDisplayHeadline(it) || it.codeMain)}</div>
        <div class="pd-meta">CREATED: ${it.created.slice(0, 16).replace("T", " ")} // UPDATED: ${it.updated.slice(0, 16).replace("T", " ")} // TAGS: ${(it.tags || []).map(t => "#" + t).join(" ") || "NONE"}</div>
        <div class="pd-body">${escapeHtml(it.body || "")}</div>
        ${photos ? `<div class="pd-photos">${photos}</div>` : ""}
        <div class="pd-rosetta">
          <strong>OAIS / BagIt RFC 8493 // FIXITY VERIFICATION</strong><br/>
          MASTER_ROOT: ${escapeHtml(it.crypto.master_hash)}<br/>
          STATE_HASH : ${escapeHtml(it.crypto.hash)}<br/>
          ALice CRYO MARGIN: ${escapeHtml(getAliceCryoNote(it))}
        </div>`;
      window.print();
    }

    function toggleAudio() {
      const next = !audio.enabled;
      audio.setEnabled(next);
      dom.btnAudio.classList.toggle("is-active", next);
      dom.audioWave.setAttribute("opacity", next ? "1" : "0.25");
      dom.btnSetAudio.textContent = next ? "AUDIO: ON" : "AUDIO: OFF";
      if (next) audio.playClick();
    }

    function openPrtsModal() {
      const v = getAliceVital();
      dom.settingsStats.innerHTML =
        `OPERATOR: ALice // HR: ${v.bpm}bpm // CORE: ${v.core}°C // ${v.status}<br/>` +
        `GOV_LINK: DISCONNECTED (ORPHANED SECTOR)<br/>` +
        `LAST_AUDIT: 14,820 DAYS AGO // BUDGET_TIER: LEGACY_AUTO<br/>` +
        `UNIQUE_VISITORS (10 YRS): 0001 // CHAIN: ${state.chainVerified ? "VERIFIED" : "CHECK"}`;

      dom.prtsSectorList.innerHTML = state.sectors.map(s =>
        `<button type="button" class="sec-btn ${s === state.activeSector ? "is-active" : ""}" data-psec="${s}">${s}</button>`
      ).join("") + `<button type="button" class="sec-btn" id="btnPrtsAddSec">+ 増設 (+50区画)</button>`;

      dom.prtsSectorList.querySelectorAll("[data-psec]").forEach(b => b.addEventListener("click", () => {
        state.activeSector = b.dataset.psec; audio.playClick();
        bedrock.triggerWave(bedrock.w * 0.5, bedrock.h * 0.2, 16, 0.8);
        renderAll(); openPrtsModal();
      }));
      $("btnPrtsAddSec")?.addEventListener("click", () => {
        const next = `SEC-${String(state.sectors.length + 1).padStart(2, "0")}`;
        state.sectors.push(next); state.activeSector = next;
        audio.playClick(); renderAll(); openPrtsModal(); showToast(`セクター ${next} を増設しました`);
      });

      try { const cfg = JSON.parse(localStorage.getItem(GIST_CFG_KEY) || "{}"); dom.gistToken.value = cfg.token || ""; dom.gistId.value = cfg.id || ""; } catch (_) {}
      const rTok = $("repoToken"), rSlug = $("repoSlug");
      try { const rcfg = JSON.parse(localStorage.getItem("relict_repo_cfg_v1") || "{}"); if (rTok) rTok.value = rcfg.token || ""; if (rSlug) rSlug.value = rcfg.repo || ""; } catch (_) {}
      dom.gistToken.disabled = false;
      if (rTok) rTok.disabled = false;
      const updateLocalStorageLabel = st => {
        const el = $("localStorageStatus");
        if (!el) return;
        const mCount = Array.from(state.vaultMap.values()).reduce((a, x) => a + (x.media || []).length, 0);
        const modeTxt = st?.persisted ? "PERSISTED (保護済)" : (st?.backend === "LOCAL_FALLBACK" ? "FALLBACK" : "LOCAL (IndexedDB)");
        const mbTxt = (st && typeof st.usageMB === "number") ? `${st.usageMB} MB USED` : "LOCAL READY";
        el.textContent = `STORAGE: ${modeTxt} · ${mbTxt} · ${mCount} PHOTOS`;
      };
      if (typeof storage.getStorageStatus === "function") {
        storage.getStorageStatus().then(updateLocalStorageLabel).catch(() => updateLocalStorageLabel(null));
      } else {
        updateLocalStorageLabel(null);
      }
      dom.prtsModal.classList.add("is-open");
      audio.playClick();
    }

    // Trigger Bedrock Ripple on Any Chamber Pointer Down
    dom.vaultChamber.addEventListener("pointerdown", e => {
      const r = dom.vaultChamber.getBoundingClientRect();
      bedrock.triggerWave(e.clientX - r.left, e.clientY - r.top, 14, 0.75);
    });

    // 50-Bay Drag-to-Pan (Mouse only — touch uses native smooth 2D scroll so taps never lock)
    let isDragging = false, dragMoved = false, sx = 0, sy = 0, sl = 0, st = 0;
    dom.paneBay.addEventListener("pointerdown", e => {
      if (e.pointerType !== "mouse" || e.button !== 0) return;
      isDragging = true; dragMoved = false; sx = e.clientX; sy = e.clientY; sl = dom.paneBay.scrollLeft; st = dom.paneBay.scrollTop;
      dom.paneBay.classList.add("is-dragging");
    });
    window.addEventListener("pointercancel", () => {
      isDragging = false; dragMoved = false; dom.paneBay.classList.remove("is-dragging");
    });
    window.addEventListener("pointermove", e => {
      if (!isDragging) return;
      const dx = e.clientX - sx, dy = e.clientY - sy;
      if (Math.abs(dx) > 6 || Math.abs(dy) > 6) dragMoved = true;
      if (dragMoved) { dom.paneBay.scrollLeft = sl - dx; dom.paneBay.scrollTop = st - dy; }
    });
    window.addEventListener("pointerup", () => {
      if (!isDragging) return;
      isDragging = false; dom.paneBay.classList.remove("is-dragging");
      window.setTimeout(() => { dragMoved = false; }, 40);
    });

    // Floating Dock Actions (Each Triggers a Bedrock Hex Wave!)
    const toggleDrawer = (force = null) => {
      const open = force !== null ? force : !dom.searchDrawer.classList.contains("is-open");
      dom.searchDrawer.classList.toggle("is-open", open);
      dom.drawerBackdrop.classList.toggle("is-open", open);
      if (open) window.setTimeout(() => dom.searchInput.focus(), 80);
    };
    dom.dockSearch.addEventListener("click", e => {
      if (e.target === dom.btnDockClear) return;
      audio.playClick();
      bedrock.triggerWave(bedrock.w * 0.25, bedrock.h * 0.9, 16, 0.8);
      toggleDrawer();
    });
    dom.btnDockClear.addEventListener("click", e => { e.stopPropagation(); resetAllFilters(); });
    dom.dockNew.addEventListener("click", () => {
      toggleDrawer(false);
      bedrock.triggerWave(bedrock.w * 0.6, bedrock.h * 0.9, 19, 0.95);
      const loc = findFreeBay();
      createNewAt(loc.sector, loc.bay);
    });
    dom.dockView.addEventListener("click", () => {
      state.view = state.view === "RACK" ? "BAY" : "RACK";
      audio.playClick();
      bedrock.triggerWave(bedrock.w * 0.85, bedrock.h * 0.9, 17, 0.85);
      renderAll();
    });

    dom.drawerBackdrop.addEventListener("click", () => toggleDrawer(false));
    dom.btnCloseDrawer.addEventListener("click", () => { audio.playClick(); toggleDrawer(false); });
    dom.btnResetDrawer.addEventListener("click", resetAllFilters);
    dom.btnResetEmpty.addEventListener("click", resetAllFilters);
    dom.searchInput.addEventListener("input", () => {
      state.filter.query = dom.searchInput.value;
      triggerCryptoPulse("LIVE_QUERY", Array.from(state.vaultMap.values())[0]?.crypto?.hash);
      renderAll();
    });
    dom.btnClearQuery.addEventListener("click", () => { state.filter.query = ""; dom.searchInput.value = ""; dom.searchInput.focus(); renderAll(); });
    document.querySelectorAll("[data-attr]").forEach(b => b.addEventListener("click", () => { state.filter[b.dataset.attr] = !state.filter[b.dataset.attr]; audio.playClick(); renderAll(); }));
    document.querySelectorAll("[data-sort]").forEach(b => b.addEventListener("click", () => { state.sortBy = b.dataset.sort; audio.playClick(); renderAll(); }));

    dom.btnPrtsMenu.addEventListener("click", openPrtsModal);
    dom.btnQuickSector.addEventListener("click", openPrtsModal);
    const closePrtsModal = () => { dom.prtsModal.classList.remove("is-open"); dom.gistToken.disabled = true; const rTok = $("repoToken"); if (rTok) rTok.disabled = true; };
    dom.btnClosePrts.addEventListener("click", closePrtsModal);
    dom.prtsModal.addEventListener("click", e => { if (e.target === dom.prtsModal) closePrtsModal(); });
    dom.btnAudio.addEventListener("click", toggleAudio);
    dom.btnSetAudio.addEventListener("click", toggleAudio);

    dom.btnSetRandom.addEventListener("click", () => {
      dom.prtsModal.classList.remove("is-open");
      const keys = Array.from(state.vaultMap.keys());
      if (keys.length) openChamber(keys[Math.floor(Math.random() * keys.length)], "A", false);
    });
    dom.btnExportJson.addEventListener("click", () => {
      const blob = new Blob([JSON.stringify(Array.from(state.vaultMap.values()), null, 2)], { type: "application/json" });
      const u = URL.createObjectURL(blob); const a = document.createElement("a"); a.href = u; a.download = "relict-vault.json"; a.click(); URL.revokeObjectURL(u);
      showToast("relict-vault.json を書き出しました");
    });
    dom.btnExportMd.addEventListener("click", () => {
      const md = Array.from(state.vaultMap.values()).map(specimenToMarkdown).join("\n---\n\n");
      const blob = new Blob([md], { type: "text/markdown" });
      const u = URL.createObjectURL(blob); const a = document.createElement("a"); a.href = u; a.download = "relict-athenaeum-export.md"; a.click(); URL.revokeObjectURL(u);
      showToast("ATHENAEUM Markdown を書き出しました");
    });

    // Local Storage Persistence & Full Local Backup (with Original High-Res Photos)
    $("btnPersistStorage")?.addEventListener("click", async () => {
      const el = $("localStorageStatus");
      if (el) el.textContent = "STORAGE: REQUESTING PERSISTENCE...";
      const ok = typeof storage.requestPersistence === "function" ? await storage.requestPersistence() : false;
      const st = typeof storage.getStorageStatus === "function" ? await storage.getStorageStatus() : null;
      if (el) {
        const mCount = Array.from(state.vaultMap.values()).reduce((a, x) => a + (x.media || []).length, 0);
        const modeTxt = (ok || st?.persisted) ? "PERSISTED (保護済)" : "LOCAL (IndexedDB)";
        const mbTxt = (st && typeof st.usageMB === "number") ? `${st.usageMB} MB USED` : "LOCAL READY";
        el.textContent = `STORAGE: ${modeTxt} · ${mbTxt} · ${mCount} PHOTOS`;
      }
      showToast(ok ? "端末ローカル領域を永続保護しました" : "ブラウザ方針により自動管理中（ローカル保存は有効です）");
    });

    $("btnFullBackupExport")?.addEventListener("click", async () => {
      showToast("原画込みバックアップを生成中...");
      const specimens = Array.from(state.vaultMap.values());
      const mediaPayload = {};
      for (const sp of specimens) {
        for (const m of (sp.media || [])) {
          const du = await storage.loadMediaDataUrl(m.id);
          if (du) mediaPayload[m.id] = du;
        }
      }
      const bundle = {
        format: "RELICT-0-FULL-ARCHIVE-V1",
        exported_at: new Date().toISOString(),
        specimens,
        media: mediaPayload
      };
      const blob = new Blob([JSON.stringify(bundle)], { type: "application/json" });
      const u = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = u;
      a.download = `relict-0-full-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(u);
      showToast(`完全バックアップ保存完了（標本${specimens.length}件・原画${Object.keys(mediaPayload).length}枚）`);
    });

    $("btnFullBackupImport")?.addEventListener("click", () => $("vaultBackupInput")?.click());
    $("vaultBackupInput")?.addEventListener("change", async () => {
      const inp = $("vaultBackupInput");
      const f = inp?.files?.[0];
      if (!f) return;
      try {
        const text = await f.text();
        const data = JSON.parse(text);
        const list = Array.isArray(data) ? data : (Array.isArray(data.specimens) ? data.specimens : []);
        if (!list.length) throw new Error("NO_SPECIMENS");
        const mediaMap = (data && typeof data.media === "object" && data.media) ? data.media : {};
        for (const [mid, dataUrl] of Object.entries(mediaMap)) {
          try {
            const res = await fetch(dataUrl);
            const blob = await res.blob();
            await storage.saveMedia(mid, blob);
          } catch (_) {
            await storage.saveMedia(mid, dataUrl);
          }
        }
        state.vaultMap.clear();
        if (typeof storage.clearSpecimens === "function") await storage.clearSpecimens();
        const secSet = new Set(["SEC-01"]);
        for (const raw of list) {
          const it = normalizeSpecimen(raw);
          secSet.add(it.sector);
          state.vaultMap.set(it.key, it);
          await storage.saveSpecimen(it);
        }
        state.sectors = Array.from(secSet).sort();
        await recalculateChain();
        renderAll();
        closePrtsModal();
        showToast(`バックアップを復元しました（標本${list.length}件・原画${Object.keys(mediaMap).length}枚）`);
      } catch (_) {
        showToast("バックアップ復元エラー（ファイル形式を確認）");
      }
      inp.value = "";
    });

    // Private GitHub Repository Sync (Incremental Original Media + Vault JSON + Local QR Pairing)
    function toBase64Utf8(str) {
      const bytes = new TextEncoder().encode(str);
      let bin = "";
      for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
      return btoa(bin);
    }
    function fromBase64Utf8(b64) {
      const bin = atob(String(b64 || "").replace(/\s/g, ""));
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      return new TextDecoder().decode(bytes);
    }
    function normalizeRepoSlug(raw) {
      let s = String(raw || "").trim();
      s = s.replace(/^https?:\/\/github\.com\//i, "").replace(/\.git$/i, "").replace(/^\/+|\/+$/g, "");
      return s;
    }
    function setRepoStatus(msg, isErr = false) {
      const el = $("repoSyncStatus");
      if (!el) return;
      el.textContent = msg;
      el.style.color = isErr ? "#b42336" : "var(--prts-dim)";
    }
    async function ghJsonError(res) {
      let detail = "";
      try { const j = await res.json(); detail = j?.message || ""; } catch (_) {}
      if (res.status === 401) return `ERR 401 (${detail || "Bad credentials"}) — Token が無効または期限切れです`;
      if (res.status === 403) return `ERR 403 (${detail || "Forbidden"}) — Token に repo / Contents 読み書き権限がありません`;
      if (res.status === 404) return `ERR 404 (${detail || "Not Found"}) — リポジトリ名(owner/repo)または権限を確認してください`;
      if (res.status === 409) return `ERR 409 (${detail || "Conflict"}) — リポジトリが空の場合はGitHub側でREADMEを追加して初期化してください`;
      if (res.status === 422) return `ERR 422 (${detail || "Unprocessable"}) — ブランチまたはSHA競合`;
      return `ERR ${res.status}${detail ? ` (${detail})` : ""}`;
    }
    async function ghPutFile(repo, token, path, contentBase64, msg) {
      const headers = { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json" };
      let sha = undefined;
      const head = await fetch(`https://api.github.com/repos/${repo}/contents/${path}`, { headers });
      if (head.ok) { const j = await head.json(); sha = j.sha; }
      else if (head.status !== 404) { throw new Error(await ghJsonError(head)); }
      const put = await fetch(`https://api.github.com/repos/${repo}/contents/${path}`, {
        method: "PUT",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify({ message: msg, content: contentBase64, ...(sha ? { sha } : {}) })
      });
      if (!put.ok) throw new Error(await ghJsonError(put));
    }

    async function pushToPrivateRepo(token, rawRepo) {
      const repo = normalizeRepoSlug(rawRepo);
      if (!token || !repo || !repo.includes("/")) {
        setRepoStatus("Token と owner/repo（例: 000000000ksk/0369tomo）を入力してください", true);
        showToast("Token と owner/repo を入力してください");
        return;
      }
      if ($("repoSlug")) $("repoSlug").value = repo;
      try { localStorage.setItem("relict_repo_cfg_v1", JSON.stringify({ token, repo })); } catch (_) {}
      try {
        setRepoStatus("SYNCING // Private Repo へ送信中...");
        showToast("Private Repo へ同期送信中...");
        const headers = { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json" };
        // Verify repo access first for clear diagnostics
        const check = await fetch(`https://api.github.com/repos/${repo}`, { headers });
        if (!check.ok) throw new Error(await ghJsonError(check));

        const specimens = Array.from(state.vaultMap.values());
        let uploaded = 0;
        const existingMedia = new Set();
        const listRes = await fetch(`https://api.github.com/repos/${repo}/contents/media`, { headers });
        if (listRes.ok) {
          const arr = await listRes.json();
          if (Array.isArray(arr)) arr.forEach(f => existingMedia.add(f.name));
        }
        for (const sp of specimens) {
          for (const m of (sp.media || [])) {
            const fname = `${m.id}.txt`;
            if (existingMedia.has(fname)) continue;
            const du = await storage.loadMediaDataUrl(m.id);
            if (!du) continue;
            setRepoStatus(`UPLOADING MEDIA // ${m.id}...`);
            await ghPutFile(repo, token, `media/${fname}`, toBase64Utf8(du), `sync media ${m.id}`);
            uploaded++;
          }
        }
        await ghPutFile(repo, token, "relict-vault.json", toBase64Utf8(JSON.stringify(specimens, null, 2)), "sync relict-vault.json");
        const okMsg = `SYNC OK // 標本${specimens.length}件・新規原画${uploaded}枚を送信しました`;
        setRepoStatus(okMsg, false);
        showToast(`Repo 同期完了（標本${specimens.length}件・新規原画${uploaded}枚）`);
      } catch (err) {
        const msg = err?.message || "通信エラー（オフラインまたは権限を確認）";
        setRepoStatus(msg, true);
        showToast(msg);
      }
    }

    async function pullFromPrivateRepo(token, rawRepo, closeOnDone = true) {
      const repo = normalizeRepoSlug(rawRepo);
      if (!token || !repo || !repo.includes("/")) {
        setRepoStatus("Token と owner/repo（例: 000000000ksk/0369tomo）を入力してください", true);
        showToast("Token と owner/repo を入力してください");
        return;
      }
      if ($("repoSlug")) $("repoSlug").value = repo;
      try { localStorage.setItem("relict_repo_cfg_v1", JSON.stringify({ token, repo })); } catch (_) {}
      try {
        setRepoStatus("SYNCING // Private Repo から取得中...");
        showToast("Private Repo から同期取得中...");
        const headers = { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json" };
        const res = await fetch(`https://api.github.com/repos/${repo}/contents/relict-vault.json`, { headers });
        if (!res.ok) throw new Error(await ghJsonError(res));
        const meta = await res.json();
        let jsonText = "";
        if (meta.content) jsonText = fromBase64Utf8(meta.content);
        else if (meta.sha) {
          const blobRes = await fetch(`https://api.github.com/repos/${repo}/git/blobs/${meta.sha}`, { headers });
          if (!blobRes.ok) throw new Error(await ghJsonError(blobRes));
          const bMeta = await blobRes.json();
          jsonText = fromBase64Utf8(bMeta.content || "");
        }
        const arr = JSON.parse(jsonText);
        state.vaultMap.clear();
        const secSet = new Set(["SEC-01"]);
        let downloaded = 0;
        for (const raw of arr) {
          const it = normalizeSpecimen(raw);
          secSet.add(it.sector);
          state.vaultMap.set(it.key, it);
          await storage.saveSpecimen(it);
          for (const m of (it.media || [])) {
            const exists = typeof storage.hasFullMedia === "function" ? await storage.hasFullMedia(m.id) : Boolean(await storage.loadMedia(m.id));
            if (exists) continue;
            const mRes = await fetch(`https://api.github.com/repos/${repo}/contents/media/${m.id}.txt`, { headers });
            if (!mRes.ok) continue;
            const mMeta = await mRes.json();
            let dataUrl = "";
            if (mMeta.content) dataUrl = fromBase64Utf8(mMeta.content);
            else if (mMeta.sha) {
              // Use Git Blobs API for files > 1MB (avoids raw.githubusercontent.com CORS block)
              const bRes = await fetch(`https://api.github.com/repos/${repo}/git/blobs/${mMeta.sha}`, { headers });
              if (bRes.ok) {
                const bMeta = await bRes.json();
                dataUrl = fromBase64Utf8(bMeta.content || "");
              }
            }
            if (dataUrl) {
              try {
                const fRes = await fetch(dataUrl);
                await storage.saveMedia(m.id, await fRes.blob());
              } catch (_) {
                await storage.saveMedia(m.id, dataUrl);
              }
              downloaded++;
            }
          }
        }
        state.sectors = Array.from(secSet).sort();
        await recalculateChain();
        renderAll();
        const okMsg = `SYNC OK // 標本${arr.length}件・新規原画${downloaded}枚を取得しました`;
        setRepoStatus(okMsg, false);
        if (closeOnDone) closePrtsModal();
        showToast(`Repo 同期完了（標本${arr.length}件・新規原画${downloaded}枚取得）`);
      } catch (err) {
        const msg = err?.message || "通信エラー（Token / owner/repo を確認）";
        setRepoStatus(msg, true);
        showToast(msg);
      }
    }

    // Compact pure-JS local QR Code Encoder (Byte mode, EC Level L, Ver 1..12)
    function makeQrMatrix(text) {
      const bytes = Array.from(new TextEncoder().encode(text));
      const VINFO = [
        null,
        [1, 26, 7, 1, []], [2, 44, 10, 1, [6, 18]], [3, 70, 15, 1, [6, 22]],
        [4, 100, 20, 1, [6, 26]], [5, 134, 26, 1, [6, 30]], [6, 172, 18, 2, [6, 34]],
        [7, 196, 20, 2, [6, 22, 38]], [8, 242, 24, 2, [6, 24, 42]], [9, 292, 30, 2, [6, 26, 46]],
        [10, 346, 18, 4, [6, 28, 50]], [11, 404, 20, 4, [6, 30, 54]], [12, 466, 24, 4, [6, 32, 58]]
      ];
      let info = null;
      for (let v = 1; v <= 12; v++) {
        const [, total, ec, nb] = VINFO[v];
        const dataCap = total - ec * nb;
        const lenBits = v < 10 ? 8 : 16;
        if (Math.ceil((4 + lenBits + bytes.length * 8) / 8) <= dataCap) { info = VINFO[v]; break; }
      }
      if (!info) throw new Error("QR_TOO_LONG");
      const [ver, totalCW, ecPerBlock, numBlocks, align] = info;
      const size = ver * 4 + 17;
      const dataCW = totalCW - ecPerBlock * numBlocks;

      const bits = [];
      const pushBits = (val, n) => { for (let i = n - 1; i >= 0; i--) bits.push((val >>> i) & 1); };
      pushBits(4, 4); pushBits(bytes.length, ver < 10 ? 8 : 16);
      for (const b of bytes) pushBits(b, 8);
      const maxBits = dataCW * 8;
      for (let i = 0; i < 4 && bits.length < maxBits; i++) bits.push(0);
      while (bits.length % 8) bits.push(0);
      const data = [];
      for (let i = 0; i < bits.length; i += 8) { let v = 0; for (let j = 0; j < 8; j++) v = (v << 1) | bits[i + j]; data.push(v); }
      let padT = 0; while (data.length < dataCW) { data.push(padT ? 0x11 : 0xec); padT ^= 1; }

      const gfExp = new Uint8Array(512), gfLog = new Uint8Array(256);
      let x = 1;
      for (let i = 0; i < 255; i++) { gfExp[i] = x; gfLog[x] = i; x <<= 1; if (x & 0x100) x ^= 0x11d; }
      for (let i = 255; i < 512; i++) gfExp[i] = gfExp[i - 255];
      const gfMul = (a, b) => (a && b) ? gfExp[gfLog[a] + gfLog[b]] : 0;
      let gen = [1];
      for (let i = 0; i < ecPerBlock; i++) {
        const next = new Array(gen.length + 1).fill(0), root = gfExp[i];
        for (let j = 0; j < gen.length; j++) { next[j] ^= gen[j]; next[j + 1] ^= gfMul(gen[j], root); }
        gen = next;
      }
      const rsEncode = block => {
        const rem = new Array(ecPerBlock).fill(0);
        for (const b of block) {
          const factor = b ^ rem.shift(); rem.push(0);
          for (let i = 0; i < ecPerBlock; i++) rem[i] ^= gfMul(gen[i + 1], factor);
        }
        return rem;
      };

      const shortCount = numBlocks - (dataCW % numBlocks), shortLen = Math.floor(dataCW / numBlocks);
      const blocks = [], ecs = []; let pos = 0;
      for (let b = 0; b < numBlocks; b++) {
        const len = shortLen + (b >= shortCount ? 1 : 0);
        const blk = data.slice(pos, pos + len); pos += len;
        blocks.push(blk); ecs.push(rsEncode(blk));
      }
      const codewords = [], maxLen = shortLen + (shortCount < numBlocks ? 1 : 0);
      for (let i = 0; i < maxLen; i++) for (const blk of blocks) if (i < blk.length) codewords.push(blk[i]);
      for (let i = 0; i < ecPerBlock; i++) for (const ec of ecs) codewords.push(ec[i]);

      const mat = Array.from({ length: size }, () => new Int8Array(size).fill(-1));
      const isFunc = Array.from({ length: size }, () => new Uint8Array(size));
      const setMod = (r, c, v, fn = 1) => { if (r >= 0 && r < size && c >= 0 && c < size) { mat[r][c] = v ? 1 : 0; if (fn) isFunc[r][c] = 1; } };
      const drawFinder = (r0, c0) => {
        for (let dr = -1; dr <= 7; dr++) for (let dc = -1; dc <= 7; dc++) {
          const r = r0 + dr, c = c0 + dc;
          if (r < 0 || r >= size || c < 0 || c >= size) continue;
          const on = (dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6) && (dr === 0 || dr === 6 || dc === 0 || dc === 6 || (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4));
          setMod(r, c, on ? 1 : 0, 1);
        }
      };
      drawFinder(0, 0); drawFinder(0, size - 7); drawFinder(size - 7, 0);
      for (let i = 8; i < size - 8; i++) { setMod(6, i, (i % 2 === 0) ? 1 : 0, 1); setMod(i, 6, (i % 2 === 0) ? 1 : 0, 1); }
      setMod(size - 8, 8, 1, 1);
      for (const r of align) for (const c of align) {
        if ((r <= 8 && c <= 8) || (r <= 8 && c >= size - 9) || (r >= size - 9 && c <= 8)) continue;
        for (let dr = -2; dr <= 2; dr++) for (let dc = -2; dc <= 2; dc++) setMod(r + dr, c + dc, (Math.max(Math.abs(dr), Math.abs(dc)) !== 1) ? 1 : 0, 1);
      }
      for (let i = 0; i <= 8; i++) {
        if (i !== 6) { isFunc[8][i] = 1; isFunc[i][8] = 1; }
        if (i < 8) { isFunc[8][size - 1 - i] = 1; isFunc[size - 1 - i][8] = 1; }
      }
      if (ver >= 7) {
        let d = ver << 12;
        for (let i = 17; i >= 12; i--) if ((d >>> i) & 1) d ^= 0x1f25 << (i - 12);
        const vbits = (ver << 12) | d;
        for (let i = 0; i < 18; i++) {
          const bit = (vbits >>> i) & 1, a = size - 11 + (i % 3), b = Math.floor(i / 3);
          setMod(a, b, bit, 1); setMod(b, a, bit, 1);
        }
      }
      const bitStream = [];
      for (const cw of codewords) for (let i = 7; i >= 0; i--) bitStream.push((cw >>> i) & 1);
      let bi = 0, up = true;
      for (let right = size - 1; right >= 1; right -= 2) {
        if (right === 6) right = 5;
        for (let k = 0; k < size; k++) {
          const r = up ? (size - 1 - k) : k;
          for (let j = 0; j < 2; j++) {
            const c = right - j;
            if (!isFunc[r][c]) {
              const bit = bi < bitStream.length ? bitStream[bi++] : 0;
              mat[r][c] = ((r + c) % 2 === 0) ? (bit ^ 1) : bit;
            }
          }
        }
        up = !up;
      }
      const fmt = 0x77c4;
      for (let i = 0; i < 6; i++) setMod(8, i, (fmt >>> (14 - i)) & 1, 1);
      setMod(8, 7, (fmt >>> 8) & 1, 1); setMod(8, 8, (fmt >>> 7) & 1, 1); setMod(7, 8, (fmt >>> 6) & 1, 1);
      for (let i = 0; i < 6; i++) setMod(5 - i, 8, (fmt >>> (5 - i)) & 1, 1);
      for (let i = 0; i < 8; i++) setMod(8, size - 1 - i, (fmt >>> i) & 1, 1);
      for (let i = 0; i < 7; i++) setMod(size - 1 - i, 8, (fmt >>> (14 - i)) & 1, 1);
      return mat;
    }

    function drawQrToCanvas(canvas, text) {
      const mat = makeQrMatrix(text);
      const n = mat.length, quiet = 4, total = n + quiet * 2;
      const scale = Math.max(3, Math.floor(240 / total));
      const px = total * scale;
      canvas.width = px; canvas.height = px;
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, px, px);
      ctx.fillStyle = "#111622";
      for (let r = 0; r < n; r++) {
        for (let c = 0; c < n; c++) {
          if (mat[r][c]) ctx.fillRect((c + quiet) * scale, (r + quiet) * scale, scale, scale);
        }
      }
    }

    $("btnRepoPush")?.addEventListener("click", () => {
      pushToPrivateRepo(($("repoToken")?.value || "").trim(), ($("repoSlug")?.value || "").trim());
    });
    $("btnRepoPull")?.addEventListener("click", () => {
      pullFromPrivateRepo(($("repoToken")?.value || "").trim(), ($("repoSlug")?.value || "").trim(), true);
    });
    $("btnRepoQr")?.addEventListener("click", () => {
      const token = ($("repoToken")?.value || "").trim();
      const repo = normalizeRepoSlug(($("repoSlug")?.value || "").trim());
      if (!token || !repo || !repo.includes("/")) {
        setRepoStatus("先に Token と owner/repo を入力してください", true);
        showToast("先に Token と owner/repo を入力してください");
        return;
      }
      try { localStorage.setItem("relict_repo_cfg_v1", JSON.stringify({ token, repo })); } catch (_) {}
      const payload = toBase64Utf8(JSON.stringify({ r: repo, t: token })).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
      const pairUrl = `${location.origin}${location.pathname}#pair=${payload}`;
      try {
        drawQrToCanvas($("pairQrCanvas"), pairUrl);
        const box = $("pairQrBox");
        if (box) box.style.display = "flex";
        setRepoStatus("QR READY // スマホカメラで読み取って連携できます", false);
      } catch (_) {
        setRepoStatus("QR生成エラー（Token文字列が長すぎます）", true);
      }
    });
    $("btnClosePairQr")?.addEventListener("click", () => {
      const box = $("pairQrBox"); if (box) box.style.display = "none";
    });

    dom.btnGistPush.addEventListener("click", async () => {
      const token = dom.gistToken.value.trim(), id = dom.gistId.value.trim();
      if (!token || !id) { showToast("Token と Gist ID を入力してください"); return; }
      try { localStorage.setItem(GIST_CFG_KEY, JSON.stringify({ token, id })); } catch (_) {}
      try {
        const res = await fetch(`https://api.github.com/gists/${id}`, {
          method: "PATCH",
          headers: { Authorization: `token ${token}`, "Content-Type": "application/json" },
          body: JSON.stringify({ files: { "relict-vault.json": { content: JSON.stringify(Array.from(state.vaultMap.values()), null, 2) } } })
        });
        if (!res.ok) throw new Error();
        showToast("非公開Gistへ送信しました");
      } catch (_) { showToast("Gist送信エラー（Token/IDを確認）"); }
    });
    dom.btnGistPull.addEventListener("click", async () => {
      const token = dom.gistToken.value.trim(), id = dom.gistId.value.trim();
      if (!token || !id) { showToast("Token と Gist ID を入力してください"); return; }
      try { localStorage.setItem(GIST_CFG_KEY, JSON.stringify({ token, id })); } catch (_) {}
      try {
        const res = await fetch(`https://api.github.com/gists/${id}`, { headers: { Authorization: `token ${token}` } });
        if (!res.ok) throw new Error();
        const data = await res.json();
        const content = data.files?.["relict-vault.json"]?.content;
        if (!content) throw new Error();
        const arr = JSON.parse(content);
        state.vaultMap.clear();
        for (const raw of arr) { const it = normalizeSpecimen(raw); state.vaultMap.set(it.key, it); await storage.saveSpecimen(it); }
        await recalculateChain(); renderAll(); dom.prtsModal.classList.remove("is-open");
        showToast("非公開Gistから同期しました");
      } catch (_) { showToast("Gist取得エラー"); }
    });

    dom.btnOpenIngest.addEventListener("click", () => { dom.prtsModal.classList.remove("is-open"); dom.ingestInput.value = ""; dom.ingestModal.classList.add("is-open"); dom.ingestInput.focus(); });
    dom.btnCloseIngest.addEventListener("click", () => dom.ingestModal.classList.remove("is-open"));
    dom.btnDoIngest.addEventListener("click", async () => {
      const raw = dom.ingestInput.value.trim(); if (!raw) return;
      let list = [];
      try { const p = JSON.parse(raw); list = Array.isArray(p) ? p : [p]; }
      catch (_) { list = [{ title: raw.split("\n")[0].slice(0, 40), body: raw, domain: "EP", source: "INGEST_STREAM" }]; }
      let lastKey = null;
      for (const obj of list) {
        const loc = findFreeBay();
        const it = normalizeSpecimen({ ...obj, sector: loc.sector, bay: loc.bay });
        state.vaultMap.set(it.key, it); lastKey = it.key;
      }
      await recalculateChain();
      for (const it of state.vaultMap.values()) await storage.saveSpecimen(it);
      dom.ingestModal.classList.remove("is-open"); renderAll();
      if (lastKey) openChamber(lastKey, "B", false);
    });

    // Chamber Flip & Store Controls
    document.querySelectorAll("[data-store-cassette]").forEach(b => b.addEventListener("click", storeCassette));
    dom.chamberModal.addEventListener("click", e => { if (e.target === dom.chamberModal) storeCassette(); });
    dom.btnFlipToB.addEventListener("click", () => flipToSide("B"));
    dom.btnFlipToA.addEventListener("click", () => flipToSide("A"));

    dom.toolPin.addEventListener("click", async () => {
      const item = state.vaultMap.get(state.activeKey); if (!item) return;
      item.pinned = !item.pinned; state.editorDirty = true; await storage.saveSpecimen(item); audio.playClick(); renderSideB(item); renderAll();
    });
    let delPending = false, delTimer = null;
    dom.toolDelete.addEventListener("click", async () => {
      const key = state.activeKey; if (!key) return;
      const delSpan = dom.toolDelete.querySelector("span");
      const drawDel = $("btnDrawDel");
      if (!delPending) {
        delPending = true;
        if (delSpan) delSpan.textContent = "CONFIRM?";
        if (drawDel) drawDel.textContent = "CONFIRM DEL?";
        showToast("もう一度 DEL を押すと標本を削除します");
        window.clearTimeout(delTimer);
        delTimer = window.setTimeout(() => {
          delPending = false;
          if (delSpan) delSpan.textContent = "DEL";
          if (drawDel) drawDel.textContent = "DEL";
        }, 3500);
        return;
      }
      delPending = false;
      window.clearTimeout(delTimer);
      if (delSpan) delSpan.textContent = "DEL";
      if (drawDel) drawDel.textContent = "DEL";
      const target = state.vaultMap.get(key);
      for (const m of (target?.media || [])) { await storage.deleteMedia(m.id); }
      state.vaultMap.delete(key); await storage.deleteSpecimen(key); await recalculateChain();
      state.isNewDraft = false; state.editorDirty = false;
      renderAll();
      showToast("標本を削除しました");
      storeCassette();
    });

    // Batch Select & Bulk Delete Mode (RACK & 50-BAY)
    let batchDelConfirm = false, batchDelTimer = null;
    function resetBatchConfirm() {
      batchDelConfirm = false;
      window.clearTimeout(batchDelTimer);
      const delBtn = $("btnBatchDelete");
      if (delBtn) {
        delBtn.classList.remove("is-confirm");
        const n = state.selectedKeys.size;
        delBtn.textContent = n ? `一括削除 (${n})` : "一括削除";
      }
    }
    function renderBatchBar() {
      const bar = $("batchBar"), cnt = $("batchCount"), delBtn = $("btnBatchDelete"), trig = $("btnBatchSelect");
      if (trig) trig.classList.toggle("is-active", state.batchMode);
      if (!bar) return;
      bar.hidden = !state.batchMode;
      const n = state.selectedKeys.size;
      if (cnt) cnt.textContent = `${n} 件選択`;
      if (delBtn) {
        delBtn.disabled = n === 0;
        if (!batchDelConfirm) delBtn.textContent = n ? `一括削除 (${n})` : "一括削除";
      }
    }
    function setBatchMode(on) {
      state.batchMode = Boolean(on);
      state.selectedKeys.clear();
      resetBatchConfirm();
      audio.playClick();
      renderAll();
    }
    function toggleBatchSelect(key) {
      if (!key) return;
      if (state.selectedKeys.has(key)) state.selectedKeys.delete(key);
      else state.selectedKeys.add(key);
      resetBatchConfirm();
      audio.playClick();
      renderAll();
    }
    $("btnBatchSelect")?.addEventListener("click", () => setBatchMode(!state.batchMode));
    $("btnBatchCancel")?.addEventListener("click", () => setBatchMode(false));
    $("btnBatchAll")?.addEventListener("click", () => {
      const visible = Array.from(state.vaultMap.values()).filter(it => {
        if (!matchesFilters(it)) return false;
        return countFilters() > 0 ? true : it.sector === state.activeSector;
      });
      const allSel = visible.length > 0 && visible.every(it => state.selectedKeys.has(it.key));
      if (allSel) visible.forEach(it => state.selectedKeys.delete(it.key));
      else visible.forEach(it => state.selectedKeys.add(it.key));
      resetBatchConfirm();
      audio.playClick();
      renderAll();
    });
    $("btnBatchDelete")?.addEventListener("click", async () => {
      const keys = Array.from(state.selectedKeys);
      if (!keys.length) return;
      const delBtn = $("btnBatchDelete");
      if (!batchDelConfirm) {
        batchDelConfirm = true;
        if (delBtn) { delBtn.classList.add("is-confirm"); delBtn.textContent = `本当に削除? (${keys.length})`; }
        showToast(`もう一度押すと ${keys.length} 件の標本を一括削除します`);
        window.clearTimeout(batchDelTimer);
        batchDelTimer = window.setTimeout(resetBatchConfirm, 3500);
        return;
      }
      resetBatchConfirm();
      for (const k of keys) {
        const it = state.vaultMap.get(k);
        for (const m of (it?.media || [])) { await storage.deleteMedia(m.id); }
        state.vaultMap.delete(k);
        await storage.deleteSpecimen(k);
      }
      state.selectedKeys.clear();
      state.batchMode = false;
      await recalculateChain();
      audio.playGachan(0.8);
      renderAll();
      showToast(`${keys.length} 件の標本を一括削除しました`);
    });

    let expMode = "md";
    const refreshExportModal = () => {
      const it = state.vaultMap.get(state.activeKey); if (!it) return;
      if (expMode === "md") dom.exportOut.value = specimenToMarkdown(it);
      else if (expMode === "txt") dom.exportOut.value = specimenToPlainText(it);
      else if (expMode === "html") dom.exportOut.value = specimenToHtmlDossier(it);
      else dom.exportOut.value = JSON.stringify(it, null, 2);
    };
    dom.toolExport.addEventListener("click", () => { expMode = "md"; refreshExportModal(); dom.exportModal.classList.add("is-open"); });
    dom.btnCloseExport.addEventListener("click", () => dom.exportModal.classList.remove("is-open"));
    dom.btnExpMdMode.addEventListener("click", () => { expMode = "md"; refreshExportModal(); });
    $("btnExpTxtMode")?.addEventListener("click", () => { expMode = "txt"; refreshExportModal(); });
    dom.btnExpJsonMode.addEventListener("click", () => { expMode = "json"; refreshExportModal(); });
    $("btnExpHtmlMode")?.addEventListener("click", () => { expMode = "html"; refreshExportModal(); });
    $("btnExpDownload")?.addEventListener("click", () => {
      const it = state.vaultMap.get(state.activeKey); if (!it) return;
      const extMap = { md: ["md", "text/markdown"], txt: ["txt", "text/plain"], json: ["json", "application/json"], html: ["html", "text/html"] };
      const [ext, mime] = extMap[expMode] || extMap.md;
      triggerDownloadFile(`RELICT-${it.domain}-${String(it.seq).padStart(4,"0")}.${ext}`, dom.exportOut.value, mime);
      showToast(`.${ext} ファイルを保存しました`);
    });
    $("btnExpPrint")?.addEventListener("click", () => {
      const it = state.vaultMap.get(state.activeKey); if (!it) return;
      dom.exportModal.classList.remove("is-open");
      printSpecimenDossier(it);
    });
    $("btnExpClone")?.addEventListener("click", async () => {
      const it = state.vaultMap.get(state.activeKey); if (!it) return;
      const loc = findFreeBay();
      const copy = normalizeSpecimen({
        ...JSON.parse(JSON.stringify(it)),
        sector: loc.sector, bay: loc.bay, seq: nextSeq(),
        title: (it.title || getDisplayHeadline(it)) + " (Copy)",
        created: new Date().toISOString(), updated: new Date().toISOString(),
        crypto: { ...it.crypto, master_hash: "", hash: "" }
      });
      state.vaultMap.set(copy.key, copy);
      await recalculateChain(); await storage.saveSpecimen(copy);
      dom.exportModal.classList.remove("is-open");
      renderAll(); showToast(`区画 ${copy.bay} へ複製しました`);
      openChamber(copy.key, "B", false);
    });
    $("btnExpSnap")?.addEventListener("click", async () => {
      const it = state.vaultMap.get(state.activeKey); if (!it) return;
      it.snapshots = it.snapshots || [];
      it.snapshots.unshift({ ts: new Date().toISOString(), title: it.title, body: it.body, hash: it.crypto.hash || "00000000" });
      if (it.snapshots.length > 10) it.snapshots.pop();
      await storage.saveSpecimen(it);
      dom.exportModal.classList.remove("is-open");
      renderSideB(it); showToast("現在の版をスナップショット保存しました");
    });
    dom.btnCopyExport.addEventListener("click", () => {
      dom.exportOut.select();
      try { document.execCommand("copy"); showToast("クリップボードにコピーしました"); } catch (_) { showToast("コピーに失敗しました"); }
    });

    dom.toolTask.addEventListener("click", () => {
      const ta = $("ltBody"), item = state.vaultMap.get(state.activeKey);
      if (!ta || !item) return;
      const p = ta.selectionStart, ins = p > 0 && ta.value[p - 1] !== "\n" ? "\n- [ ] " : "- [ ] ";
      ta.value = ta.value.slice(0, p) + ins + ta.value.slice(p);
      item.body = ta.value; updateRuler(ta); scheduleSave(item); audio.playClick(); ta.focus();
    });
    dom.toolPhoto.addEventListener("click", () => { if (state.activeKey) dom.photoFileInput.click(); });
    dom.toolSeal.addEventListener("click", openSealSheet);
    dom.sheetBackdrop.addEventListener("click", closeSealSheet);
    dom.btnCloseSealSheet.addEventListener("click", closeSealSheet);

    dom.btnDoAes.addEventListener("click", async () => {
      const item = state.vaultMap.get(state.activeKey), pass = dom.sealPassIn.value.trim();
      if (!item || !pass) { showToast("パスフレーズを入力してください"); return; }
      await encryptBody(item, item.body, pass);
      item.domain = "AP"; state.unlockedKeys.delete(item.key); state.editorDirty = true;
      await recalculateChain(); await storage.saveSpecimen(item);
      audio.playGachan(0.85); closeSealSheet(); showToast("AES-256-GCM で封印しました"); renderSideA(item); renderSideB(item);
    });
    dom.btnDoTime.addEventListener("click", async () => {
      const item = state.vaultMap.get(state.activeKey), dt = dom.sealTimeIn.value;
      if (!item || !dt) { showToast("解除日時を選択してください"); return; }
      item.crypto.flag = "T"; item.crypto.unlock_after = new Date(dt).toISOString(); item.domain = "AP"; state.editorDirty = true;
      await recalculateChain(); await storage.saveSpecimen(item);
      audio.playGachan(0.85); closeSealSheet(); showToast("時限封印を設定しました"); renderSideA(item); renderSideB(item);
    });

    dom.photoFileInput.addEventListener("change", () => {
      const files = dom.photoFileInput.files, item = state.activeKey ? state.vaultMap.get(state.activeKey) : null;
      if (files && files.length && item) attachImageFiles(item, files);
      dom.photoFileInput.value = "";
    });
    window.addEventListener("paste", e => {
      if (!dom.chamberModal.classList.contains("is-open") || !state.activeKey) return;
      const imgs = [];
      for (const clip of (e.clipboardData?.items || [])) {
        if (clip.type.startsWith("image/")) {
          const f = clip.getAsFile();
          if (f) imgs.push(f);
        }
      }
      const item = state.vaultMap.get(state.activeKey);
      if (imgs.length && item) { e.preventDefault(); attachImageFiles(item, imgs); }
    });

    // Multi-Photo Lightbox with Filmstrip + Swipe + Down-Swipe Close + Double-Tap Zoom + SIDE A Sync
    let lbList = [], lbIdx = 0;
    let lbScale = 1, lbPanX = 0, lbPanY = 0;
    let lbTouchStartX = null, lbTouchStartY = null, lbDragAxis = null, lbLastTapTime = 0, lbPanOriginX = 0, lbPanOriginY = 0;

    function applyLightboxTransform(dragging = false, dragX = 0, dragY = 0) {
      if (!dom.lightboxImg) return;
      dom.lightboxImg.classList.toggle("is-dragging", dragging);
      dom.lightboxImg.classList.toggle("is-zoomed", lbScale > 1.05);
      const tx = lbScale > 1.05 ? lbPanX : dragX;
      const ty = lbScale > 1.05 ? lbPanY : dragY;
      dom.lightboxImg.style.transform = `translate3d(${tx}px, ${ty}px, 0) scale(${lbScale})`;
    }
    function resetLightboxZoom() {
      lbScale = 1; lbPanX = 0; lbPanY = 0;
      applyLightboxTransform(false, 0, 0);
    }
    function closeLightbox() {
      resetLightboxZoom();
      dom.lightboxModal.classList.remove("is-open", "is-clean");
    }
    function toggleLightboxClean() {
      dom.lightboxModal.classList.toggle("is-clean");
    }
    function renderLightboxStrip() {
      const strip = $("lightboxStrip");
      if (!strip) return;
      const multi = lbList.length > 1;
      strip.hidden = !multi;
      if (!multi) { strip.innerHTML = ""; return; }
      strip.innerHTML = lbList.map((m, i) => {
        const s = m.thumb_webp || state.mediaCache.get(m.id) || "";
        return `<button type="button" class="lightbox-thumb ${i === lbIdx ? "is-selected" : ""}" data-lbthumb="${i}" aria-label="画像 ${i + 1}"><img src="${s}" alt="" /><span class="lightbox-thumb-idx">${String(i + 1).padStart(2, "0")}</span></button>`;
      }).join("");
      strip.querySelectorAll("[data-lbthumb]").forEach(btn => {
        btn.addEventListener("click", e => {
          e.stopPropagation();
          const idx = Number(btn.dataset.lbthumb);
          if (idx === lbIdx) return;
          lbIdx = idx;
          audio.playClick();
          renderLightboxFrame(true);
        });
      });
    }
    function renderLightboxFrame(smoothCenter = false) {
      const m = lbList[lbIdx];
      if (!m) return;
      resetLightboxZoom();
      const fullSrc = state.mediaCache.get(m.id) || "";
      const isFull = Boolean(fullSrc);
      const src = fullSrc || m.thumb_webp || "";
      const resEl = $("lightboxRes");
      if (resEl) {
        resEl.classList.toggle("is-thumb", !isFull);
        resEl.textContent = isFull ? "原画" : "サムネのみ";
      }
      dom.lightboxImg.onload = () => {
        if (resEl && dom.lightboxImg.naturalWidth) {
          resEl.textContent = `${dom.lightboxImg.naturalWidth}×${dom.lightboxImg.naturalHeight} · ${isFull ? "原画" : "サムネ"}`;
        }
      };
      dom.lightboxImg.src = src;
      const c = $("lightboxCounter"), cap = $("lightboxCaption");
      if (c) c.textContent = `${String(lbIdx + 1).padStart(2, "0")} / ${String(lbList.length).padStart(2, "0")}`;
      if (cap) cap.textContent = m.caption || "OPTICAL PLATE";
      const multi = lbList.length > 1;
      const prevBtn = $("lightboxPrev"), nextBtn = $("lightboxNext");
      if (prevBtn) prevBtn.hidden = !multi;
      if (nextBtn) nextBtn.hidden = !multi;
      const strip = $("lightboxStrip");
      if (strip && !strip.hidden) {
        strip.querySelectorAll("[data-lbthumb]").forEach(b => {
          const isSel = Number(b.dataset.lbthumb) === lbIdx;
          b.classList.toggle("is-selected", isSel);
          if (isSel && typeof b.scrollIntoView === "function") {
            b.scrollIntoView({ behavior: smoothCenter ? "smooth" : "instant", inline: "center", block: "nearest" });
          }
        });
      }
      if (typeof state.syncSideAMediaInPlace === "function" && state.activeSide === "A") {
        state.syncSideAMediaInPlace(lbIdx, true);
      }
    }
    function openLightbox(mediaArr, startIdx = 0) {
      lbList = Array.isArray(mediaArr) ? mediaArr : [];
      if (!lbList.length) return;
      lbIdx = Math.max(0, Math.min(startIdx, lbList.length - 1));
      renderLightboxStrip();
      renderLightboxFrame(false);
      dom.lightboxModal.classList.add("is-open");
      requestAnimationFrame(() => {
        const sel = $("lightboxStrip")?.querySelector(".lightbox-thumb.is-selected");
        if (sel && typeof sel.scrollIntoView === "function") {
          sel.scrollIntoView({ behavior: "instant", inline: "center", block: "nearest" });
        }
      });
    }
    function stepLightbox(delta) {
      if (lbList.length <= 1) return;
      lbIdx = (lbIdx + delta + lbList.length) % lbList.length;
      audio.playClick();
      renderLightboxFrame(true);
    }
    $("lightboxPrev")?.addEventListener("click", e => { e.stopPropagation(); stepLightbox(-1); });
    $("lightboxNext")?.addEventListener("click", e => { e.stopPropagation(); stepLightbox(1); });
    $("lightboxClose")?.addEventListener("click", e => { e.stopPropagation(); closeLightbox(); });
    $("lightboxCleanBtn")?.addEventListener("click", e => { e.stopPropagation(); toggleLightboxClean(); });
    $("lightboxSave")?.addEventListener("click", async e => {
      e.stopPropagation();
      const m = lbList[lbIdx]; if (!m) return;
      const du = await storage.loadMediaDataUrl(m.id);
      const url = du || state.mediaCache.get(m.id) || m.thumb_webp;
      if (!url) { showToast("保存できる画像データがありません"); return; }
      const extMatch = String(url).match(/^data:image\/([a-zA-Z0-9+]+);/);
      const ext = extMatch ? (extMatch[1] === "jpeg" ? "jpg" : extMatch[1]) : "png";
      const a = document.createElement("a");
      a.href = url;
      a.download = `RELICT-${m.id}.${ext}`;
      document.body.appendChild(a); a.click(); a.remove();
      showToast(du ? "原寸画像を保存しました" : "表示画像を保存しました");
    });
    let lbSingleTapTimer = null;
    dom.lightboxModal.addEventListener("click", e => {
      if (e.target === dom.lightboxModal || e.target === $("lightboxViewport")) {
        if (dom.lightboxModal.classList.contains("is-clean")) toggleLightboxClean();
        else closeLightbox();
      } else if (e.target === dom.lightboxImg) {
        if (lbSingleTapTimer) { window.clearTimeout(lbSingleTapTimer); lbSingleTapTimer = null; return; }
        lbSingleTapTimer = window.setTimeout(() => {
          lbSingleTapTimer = null;
          if (lbScale <= 1.05) toggleLightboxClean();
        }, 230);
      }
    });
    const lbViewport = $("lightboxViewport") || dom.lightboxModal;
    lbViewport.addEventListener("dblclick", e => {
      e.stopPropagation();
      if (lbScale > 1.05) { resetLightboxZoom(); }
      else { lbScale = 2.2; lbPanX = 0; lbPanY = 0; applyLightboxTransform(false, 0, 0); }
    });
    lbViewport.addEventListener("touchstart", e => {
      if (e.touches.length !== 1) return;
      const t = e.touches[0];
      lbTouchStartX = t.clientX;
      lbTouchStartY = t.clientY;
      lbDragAxis = null;
      lbPanOriginX = lbPanX;
      lbPanOriginY = lbPanY;
    }, { passive: true });
    lbViewport.addEventListener("touchmove", e => {
      if (lbTouchStartX === null || e.touches.length !== 1) return;
      const dx = e.touches[0].clientX - lbTouchStartX;
      const dy = e.touches[0].clientY - lbTouchStartY;
      if (lbScale > 1.05) {
        lbPanX = Math.max(-240, Math.min(240, lbPanOriginX + dx));
        lbPanY = Math.max(-240, Math.min(240, lbPanOriginY + dy));
        applyLightboxTransform(true, 0, 0);
        return;
      }
      if (!lbDragAxis && (Math.abs(dx) > 10 || Math.abs(dy) > 10)) {
        lbDragAxis = Math.abs(dx) >= Math.abs(dy) ? "x" : "y";
      }
      if (lbDragAxis === "x" && lbList.length > 1) {
        applyLightboxTransform(true, dx * 0.45, 0);
      } else if (lbDragAxis === "y" && dy > 0) {
        applyLightboxTransform(true, 0, dy * 0.55);
      }
    }, { passive: true });
    lbViewport.addEventListener("touchend", e => {
      if (lbTouchStartX === null) return;
      const endX = e.changedTouches?.[0]?.clientX ?? lbTouchStartX;
      const endY = e.changedTouches?.[0]?.clientY ?? lbTouchStartY;
      const dx = endX - lbTouchStartX;
      const dy = endY - lbTouchStartY;
      const axis = lbDragAxis;
      lbTouchStartX = null; lbTouchStartY = null; lbDragAxis = null;

      // Double-tap zoom on mobile
      if (Math.abs(dx) < 10 && Math.abs(dy) < 10) {
        const now = Date.now();
        if (now - lbLastTapTime < 280) {
          lbLastTapTime = 0;
          if (lbSingleTapTimer) { window.clearTimeout(lbSingleTapTimer); lbSingleTapTimer = null; }
          if (lbScale > 1.05) resetLightboxZoom();
          else { lbScale = 2.2; lbPanX = 0; lbPanY = 0; applyLightboxTransform(false, 0, 0); }
        } else {
          lbLastTapTime = now;
        }
        return;
      }
      if (lbScale > 1.05) {
        applyLightboxTransform(false, 0, 0);
        return;
      }
      if (axis === "x" && Math.abs(dx) > 42 && lbList.length > 1) {
        stepLightbox(dx < 0 ? 1 : -1);
      } else if (axis === "y" && dy > 80) {
        closeLightbox();
      } else {
        applyLightboxTransform(false, 0, 0);
      }
    }, { passive: true });

    window.addEventListener("keydown", e => {
      const typing = ["INPUT", "TEXTAREA"].includes(document.activeElement?.tagName);
      if (dom.lightboxModal.classList.contains("is-open")) {
        if (e.key === "ArrowLeft") { e.preventDefault(); stepLightbox(-1); return; }
        if (e.key === "ArrowRight") { e.preventDefault(); stepLightbox(1); return; }
      }
      if (e.key === "Escape") {
        if (dom.lightboxModal.classList.contains("is-open")) closeLightbox();
        else if (dom.sheetSeal.classList.contains("is-open")) closeSealSheet();
        else if (dom.prtsModal.classList.contains("is-open")) closePrtsModal();
        else if (dom.ingestModal.classList.contains("is-open")) dom.ingestModal.classList.remove("is-open");
        else if (dom.exportModal.classList.contains("is-open")) dom.exportModal.classList.remove("is-open");
        else if (dom.searchDrawer.classList.contains("is-open")) toggleDrawer(false);
        else if (dom.chamberModal.classList.contains("is-open")) storeCassette();
      } else if (!typing && e.key === "/" && !dom.chamberModal.classList.contains("is-open")) {
        e.preventDefault(); toggleDrawer(true);
      } else if (!typing && (e.key === "n" || e.key === "N") && !dom.chamberModal.classList.contains("is-open")) {
        e.preventDefault(); const loc = findFreeBay(); createNewAt(loc.sector, loc.bay);
      }
    });

    /* =========================================================================
       10. BOOT & INITIALIZATION
       ========================================================================= */
    function runBoot() {
      const lines = dom.bootOverlay.querySelectorAll("[data-boot]");
      let done = false;
      const finish = () => {
        if (!done) {
          done = true;
          dom.bootOverlay.classList.add("is-hidden");
          bedrock.triggerWave(bedrock.w * 0.5, bedrock.h * 0.45, 22, 0.95);
        }
      };
      dom.bootOverlay.addEventListener("pointerdown", () => { audio.init(); finish(); }, { once: true });
      lines.forEach((ln, i) => window.setTimeout(() => ln.classList.add("is-visible"), 30 + i * 95));
      window.setTimeout(finish, 650);
    }

    (async function init() {
      bedrock.start();
      runBoot();
      setFooterLog(getAliceVital().line, false);
      window.setInterval(() => {
        if (dom.chamberModal.classList.contains("is-open")) return;
        if (Math.random() < 0.16) setFooterLog(ALICE_DIARY[Math.floor(Math.random() * ALICE_DIARY.length)], true);
        else setFooterLog(getAliceVital().line, false);
      }, 22000);

      await storage.open();
      storage.requestPersistence().catch(() => {});
      const loaded = await storage.loadAll();
      const list = loaded.length ? loaded.map(normalizeSpecimen) : buildDefaultSpecimens().map(normalizeSpecimen);

      const secSet = new Set(["SEC-01"]);
      for (const item of list) {
        secSet.add(item.sector);
        if (item.domain === "AP" && item.crypto.flag === "E" && !item.body) {
          await encryptBody(item, CIPHER_SECRET, "ice");
        }
        for (const m of (item.media || [])) {
          if (m.full_data) { await storage.saveMedia(m.id, m.full_data); delete m.full_data; }
        }
        state.vaultMap.set(item.key, item);
      }
      state.sectors = Array.from(secSet).sort();

      const ok = await recalculateChain();
      dom.bootChainLine.innerHTML = ok
        ? `&gt; <span class="uv">CHAIN INTEGRITY: VERIFIED</span>`
        : `&gt; <span style="color:var(--dom-AP);">CHAIN INTEGRITY: WARNING</span>`;
      for (const item of state.vaultMap.values()) await storage.saveSpecimen(item);

      renderAll();

      // Auto-pair from QR hash (#pair=...) and immediately wipe hash from URL history
      if (location.hash && location.hash.startsWith("#pair=")) {
        try {
          const b64u = location.hash.slice(6).replace(/-/g, "+").replace(/_/g, "/");
          const pad = b64u.length % 4 ? "=".repeat(4 - (b64u.length % 4)) : "";
          const parsed = JSON.parse(fromBase64Utf8(b64u + pad));
          try { history.replaceState(null, "", location.pathname + location.search); } catch (_) {}
          if (parsed && parsed.r && parsed.t) {
            try { localStorage.setItem("relict_repo_cfg_v1", JSON.stringify({ token: parsed.t, repo: parsed.r })); } catch (_) {}
            showToast("QRペアリング完了 — Repoから自動同期します");
            pullFromPrivateRepo(parsed.t, parsed.r, false);
          }
        } catch (_) {}
      }
    })();

    // Register Offline PWA Service Worker (GitHub Pages Flat-Root)
    if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
      window.addEventListener("load", () => {
        navigator.serviceWorker.register("./sw.js", { updateViaCache: "none" }).then(reg => {
          reg.update().catch(() => {});
        }).catch(() => {});
      });
    }
