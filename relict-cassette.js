/* =========================================================================
       8. 3D EXTRACTION CHAMBER (SIDE A SHELL ⇄ SIDE B QUARTZ WRITER)
       ========================================================================= */
    function extractAndOpen(key, el, initialSide = "A") {
      el?.classList.add("is-acking");
      audio.playClick();
      const item = state.vaultMap.get(key);
      setFooterLog(`REQ_FETCH -> ACK // ${key}`, false);
      triggerCryptoPulse("CLAMP_EXTRACT", item?.crypto?.hash);
      window.setTimeout(() => {
        el?.classList.remove("is-acking");
        dom.vaultChamber.classList.remove("is-jolting");
        void dom.vaultChamber.offsetWidth;
        dom.vaultChamber.classList.add("is-jolting");
        audio.playGachan(0.9);
        openChamber(key, initialSide, false);
      }, 170);
    }

    async function openChamber(key, side = "A", isNewDraft = false) {
      const item = state.vaultMap.get(key);
      if (!item) return;
      window.clearInterval(state.cdInterval);
      state.activeKey = key;
      state.activeSide = side;
      state.sideAMediaIdx = null;
      state.metaDrawerOpen = false;
      state.isNewDraft = isNewDraft;
      state.editorDirty = false;
      state.tagInputOpen = false;

      for (const m of (item.media || [])) {
        if (!state.mediaCache.has(m.id)) {
          const d = await storage.loadMedia(m.id);
          if (d) state.mediaCache.set(m.id, d);
        }
      }

      window.clearTimeout(state.flipTimer);
      dom.flipCard.classList.add("is-settled");
      dom.flipCard.classList.toggle("is-side-b", side === "B");
      renderSideA(item);
      renderSideB(item);
      renderAll();
      bedrock.setPaused(true);

      // Frost Sublimation (360ms clearing from -18.4°C chamber)
      dom.frostVeilA.classList.add("is-frosted");
      dom.frostVeilB.classList.add("is-frosted");
      dom.chamberModal.classList.add("is-open");
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          dom.frostVeilA.classList.remove("is-frosted");
          dom.frostVeilB.classList.remove("is-frosted");
        });
      });
    }

    function flipToSide(targetSide) {
      const item = state.vaultMap.get(state.activeKey);
      if (!item) return;
      state.activeSide = targetSide;
      window.clearTimeout(state.flipTimer);
      dom.flipCard.classList.remove("is-settled");
      void dom.flipCard.offsetWidth;
      dom.flipCard.classList.toggle("is-side-b", targetSide === "B");
      audio.playFlip();
      if (targetSide === "A") renderSideA(item);
      else renderSideB(item);
      state.flipTimer = window.setTimeout(() => {
        dom.flipCard.classList.add("is-settled");
      }, 440);
    }

    async function storeCassette() {
      window.clearInterval(state.cdInterval);
      closeSealSheet();
      const key = state.activeKey;
      const item = key ? state.vaultMap.get(key) : null;
      let discarded = false;

      if (item && state.isNewDraft) {
        const empty = !item.title.trim() && !item.body.trim() && !(item.tags || []).length && !(item.media || []).length;
        if (empty) {
          state.vaultMap.delete(key);
          await storage.deleteSpecimen(key);
          await recalculateChain();
          discarded = true;
          showToast("未入力の下書きを破棄しました");
        }
      }

      const shouldSalvage = !discarded && state.editorDirty;
      window.clearTimeout(state.flipTimer);
      dom.chamberModal.classList.remove("is-open");
      dom.flipCard.classList.remove("is-settled");
      bedrock.setPaused(false);
      state.activeKey = null;
      state.isNewDraft = false;
      state.editorDirty = false;
      bedrock.triggerWave(bedrock.w * 0.5, bedrock.h * 0.5, 16, 0.85);

      if (shouldSalvage) {
        dom.salvageScan.classList.add("is-active");
        triggerCryptoPulse("CHAIN_COMMIT", item?.crypto?.hash);
        audio.playGachan(0.85);
        window.setTimeout(() => {
          dom.salvageScan.classList.remove("is-active");
          if (item && (item.media || []).length > 0 && Math.random() < 0.45) {
            setFooterLog("// 廃棄キューから回収。…こういうの、けっこう好き。", true);
          } else {
            setFooterLog("OVERRIDE // SALVAGED BY ALice", false);
          }
        }, 380);
      } else {
        audio.playGachan(0.55);
      }
      renderAll();
    }


    /* =========================================================================
       OPTICAL CALIBRATION RETICLE GENERATOR (v2.8)
       Zero PCB/circuit lines or dot matrices. Renders ultra-delicate (0.14–0.22)
       optical calibration scales (1px ticks + 5-step major ticks), corner
       fiduciary crosshairs (+), and translucent polycarbonate reinforcement ribs.
       ========================================================================= */
    const mathFieldCache = new Map();
    function getMathFieldUrl(seedStr, hexColor, w, h) {
      const cacheKey = `opt210|${w}x${h}`;
      if (mathFieldCache.has(cacheKey)) return mathFieldCache.get(cacheKey);
      const dpr = 2;
      const canvas = document.createElement("canvas");
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      const ctx = canvas.getContext("2d");
      if (!ctx) return "";
      ctx.scale(dpr, dpr);

      // 1) Whisper-soft UV-C (254nm) cleanroom edge refraction wash
      const uvWash = ctx.createLinearGradient(0, h * 0.48, w, h);
      uvWash.addColorStop(0, "rgba(108, 76, 245, 0)");
      uvWash.addColorStop(1, "rgba(108, 76, 245, 0.055)");
      ctx.fillStyle = uvWash;
      ctx.fillRect(0, 0, w, h);

      // 2) Parallel polycarbonate structural reinforcement hairlines (ultra-thin)
      ctx.lineWidth = 0.5;
      const ribOffsets = [10, 14, w - 14, w - 10];
      for (const rx of ribOffsets) {
        ctx.strokeStyle = "rgba(15, 23, 42, 0.075)";
        ctx.beginPath();
        ctx.moveTo(rx, 16);
        ctx.lineTo(rx, h - 22);
        ctx.stroke();
        ctx.strokeStyle = "rgba(255, 255, 255, 0.42)";
        ctx.beginPath();
        ctx.moveTo(rx + 0.6, 16);
        ctx.lineTo(rx + 0.6, h - 22);
        ctx.stroke();
      }

      // 3) Bottom Optical Calibration Scale (1px short ticks + 5-step longer reference ticks)
      const scaleY = h - 16;
      const padX = 18;
      const spanX = w - padX * 2;
      ctx.strokeStyle = "rgba(15, 23, 42, 0.16)";
      ctx.lineWidth = 0.6;
      ctx.beginPath();
      ctx.moveTo(padX, scaleY);
      ctx.lineTo(w - padX, scaleY);
      const step = 5;
      for (let i = 0; i * step <= spanX; i++) {
        const x = padX + i * step;
        const isMajor = i % 5 === 0;
        ctx.moveTo(x, scaleY);
        ctx.lineTo(x, scaleY - (isMajor ? 6 : 2.8));
      }
      ctx.stroke();

      // 4) Right-edge Vertical Optical Calibration Scale (lower third)
      const rvX = w - 8;
      const rvStart = Math.floor(h * 0.56);
      const rvEnd = h - 24;
      ctx.strokeStyle = "rgba(15, 23, 42, 0.14)";
      ctx.lineWidth = 0.55;
      ctx.beginPath();
      for (let i = 0; rvStart + i * 5 <= rvEnd; i++) {
        const y = rvStart + i * 5;
        const isMajor = i % 5 === 0;
        ctx.moveTo(rvX, y);
        ctx.lineTo(rvX - (isMajor ? 5 : 2.2), y);
      }
      ctx.stroke();

      // 5) Micro Corner Fiduciary Crosshairs (+)
      const drawCross = (cx, cy, sz, col) => {
        ctx.strokeStyle = col;
        ctx.lineWidth = 0.6;
        ctx.beginPath();
        ctx.moveTo(cx - sz, cy); ctx.lineTo(cx + sz, cy);
        ctx.moveTo(cx, cy - sz); ctx.lineTo(cx, cy + sz);
        ctx.stroke();
      };
      drawCross(14, h - 24, 3.2, "rgba(108, 76, 245, 0.22)");
      drawCross(w - 14, h - 24, 3.2, "rgba(15, 23, 42, 0.18)");
      drawCross(14, Math.floor(h * 0.56), 2.8, "rgba(15, 23, 42, 0.14)");
      drawCross(w - 14, Math.floor(h * 0.56), 2.8, "rgba(108, 76, 245, 0.18)");

      const url = canvas.toDataURL("image/png");
      if (mathFieldCache.size > 120) mathFieldCache.clear();
      mathFieldCache.set(cacheKey, url);
      return url;
    }

    function renderSideA(item) {
      const info = DOMAINS[item.domain] || DOMAINS.EP;
      const sideAMathBg = document.getElementById("sideAMathBg");
      if (sideAMathBg) sideAMathBg.src = getMathFieldUrl(item.crypto?.hash || item.key, info.color, 480, 640);
      dom.sideACode.textContent = `#${item.domain}·${String(item.seq).padStart(4, "0")} // ${item.bay}`;
      const headline = getDisplayHeadline(item) || item.codeMain;
      const isLocked = (item.crypto.flag === "E" && !state.unlockedKeys.has(item.key)) ||
                       (item.crypto.flag === "T" && Date.parse(item.crypto.unlock_after || 0) > Date.now());
      const mediaArr = !isLocked ? (item.media || []) : [];
      let activeMediaIdx = mediaArr.findIndex(m => m.pin_front);
      if (activeMediaIdx < 0) activeMediaIdx = 0;
      if (typeof state.sideAMediaIdx === "number" && state.sideAMediaIdx >= 0 && state.sideAMediaIdx < mediaArr.length) {
        activeMediaIdx = state.sideAMediaIdx;
      }
      const pinMedia = mediaArr[activeMediaIdx] || null;
      const pinSrc = pinMedia ? (state.mediaCache.get(pinMedia.id) || pinMedia.thumb_webp) : null;
      const cryoNote = getAliceCryoNote(item);

      dom.sideAContent.innerHTML = `
        <div class="wille-index-plate" style="border-left-color:${info.color};">
          <div class="wille-plate-meta">
            <span style="display:inline-flex;align-items:center;gap:6px;"><span style="display:inline-block;padding:1px 6px;background:${info.color};color:#fff;font-family:var(--font-serif);font-size:11px;font-weight:800;letter-spacing:0.14em;">${info.kanji}</span><strong style="color:${info.color};font-family:var(--font-display);letter-spacing:0.1em;">${item.domain} // ${info.label}</strong></span>
            <span>${item.sector} // BAY ${item.bay}</span>
          </div>
          <div class="wille-plate-title">${escapeHtml(headline)}</div>
          <div class="wille-plate-excerpt">${isLocked ? "[SEALED ARCHIVAL PAYLOAD — FLIP TO SIDE B TO UNLOCK]" : escapeHtml(maskRedacted(item.body || "").slice(0, 260))}</div>
          <div class="lt-tag-line" style="margin-top:4px;">
            ${(item.tags || []).map(t => `<span class="lt-tag-chip">#${escapeHtml(t)}</span>`).join("")}
          </div>
        </div>

        ${pinSrc ? `
          <div class="media-card--sticker" style="align-self:flex-end;width:min(340px,92%);">
            <span class="sticker-tape"></span>
            <div class="media-img-box" id="sideAZoom"><img id="sideAMainImg" src="${pinSrc}" alt="" draggable="false" /></div>
            <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;font-family:var(--font-mono);font-size:8.5px;color:var(--prts-dim);">
              <span id="sideAMediaLabel">${String(activeMediaIdx + 1).padStart(2, "0")}/${String(mediaArr.length).padStart(2, "0")} // ${escapeHtml(pinMedia.caption || "OPTICAL PLATE")}</span>
              ${mediaArr.length > 1 ? `<button type="button" id="sideAPromoteCover" class="mini-act ${pinMedia.pin_front ? "is-active" : ""}" style="font-size:8px;padding:2px 6px;">${pinMedia.pin_front ? "★ COVER" : "SET COVER"}</button>` : ""}
            </div>
            ${mediaArr.length > 1 ? `
              <div class="side-a-contact-strip" id="sideAContactStrip">
                ${mediaArr.map((m, i) => {
                  const s = m.thumb_webp || state.mediaCache.get(m.id);
                  return `<button type="button" class="side-a-thumb ${i === activeMediaIdx ? "is-selected" : ""}" data-sathumb="${i}" title="${escapeAttr(m.caption || "IMG " + (i + 1))}"><img src="${s}" alt="" /><span class="side-a-thumb-idx">${String(i + 1).padStart(2, "0")}</span></button>`;
                }).join("")}
              </div>` : ""}
          </div>` : ""}

        ${cryoNote ? `
          <div class="biobank-cryo-label" style="transform:rotate(${cryoNote.tilt}deg);">
            <span class="cryo-label-spec">CRYO-TAG SATIN // -18.4°C // ${item.sector}:${item.bay}</span>
            <span class="cryo-label-hand">${cryoNote.html}</span>
          </div>` : ""}

        ${(() => {
          const bl = findCrossRefs(item).filter(x => x.dir === "←");
          if (!bl.length) return "";
          return `<div class="xref-bar"><span style="opacity:0.72;letter-spacing:0.12em;">RESONANCE (被参照) //</span>${bl.map(x => `<button type="button" class="xref-chip" data-sares="${escapeAttr(x.item.key)}">← #${x.item.domain}-${x.item.seq} ${escapeHtml(getDisplayHeadline(x.item) || x.item.codeMain)}</button>`).join("")}</div>`;
        })()}
        <div class="rosetta-block">
          <div><span class="rosetta-kw">java.security.MessageDigest</span>.getInstance("SHA-256") // BagIt RFC 8493</div>
          <div><strong>MASTER_ROOT</strong> : <span class="rosetta-hash">${(item.crypto.master_hash || "").slice(0, 32)}...</span></div>
          <div><strong>STATE_HASH </strong> : <span class="rosetta-hash">${item.crypto.hash}</span></div>
          <div><strong>PREMIS_LOG </strong> : INGESTED ${item.created.slice(0, 16).replace("T", " ")} · FIXITY VERIFIED</div>
          <div class="rosetta-bin">BIN // ${hexToBinaryPreview(item.crypto.hash, 56)}</div>
        </div>
      `;

      const syncSideAMediaInPlace = (nextIdx, scrollCenter = true) => {
        if (!mediaArr.length) return;
        const clamped = ((nextIdx % mediaArr.length) + mediaArr.length) % mediaArr.length;
        activeMediaIdx = clamped;
        state.sideAMediaIdx = clamped;
        const m = mediaArr[clamped];
        const nextSrc = state.mediaCache.get(m.id) || m.thumb_webp || "";
        const imgEl = $("sideAMainImg");
        if (imgEl && nextSrc) imgEl.src = nextSrc;
        const lblEl = $("sideAMediaLabel");
        if (lblEl) lblEl.textContent = `${String(clamped + 1).padStart(2, "0")}/${String(mediaArr.length).padStart(2, "0")} // ${m.caption || "OPTICAL PLATE"}`;
        const coverBtn = $("sideAPromoteCover");
        if (coverBtn) {
          coverBtn.classList.toggle("is-active", !!m.pin_front);
          coverBtn.textContent = m.pin_front ? "★ COVER" : "SET COVER";
        }
        dom.sideAContent.querySelectorAll("[data-sathumb]").forEach(b => {
          const isSel = Number(b.dataset.sathumb) === clamped;
          b.classList.toggle("is-selected", isSel);
          if (isSel && scrollCenter && typeof b.scrollIntoView === "function") {
            b.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
          }
        });
      };
      state.syncSideAMediaInPlace = syncSideAMediaInPlace;

      // Center initial selected thumb without jumping page
      const initSel = dom.sideAContent.querySelector(".side-a-thumb.is-selected");
      if (initSel && typeof initSel.scrollIntoView === "function") {
        requestAnimationFrame(() => initSel.scrollIntoView({ behavior: "instant", inline: "center", block: "nearest" }));
      }

      // SIDE A main image: tap to open Lightbox, horizontal swipe to flip photos
      const zoomBox = $("sideAZoom");
      if (zoomBox) {
        let saTouchX = null, saTouchY = null, saSwiped = false;
        zoomBox.addEventListener("touchstart", e => {
          if (e.touches.length !== 1) return;
          saTouchX = e.touches[0].clientX;
          saTouchY = e.touches[0].clientY;
          saSwiped = false;
        }, { passive: true });
        zoomBox.addEventListener("touchend", e => {
          if (saTouchX === null) return;
          const endX = e.changedTouches?.[0]?.clientX ?? saTouchX;
          const endY = e.changedTouches?.[0]?.clientY ?? saTouchY;
          const dx = endX - saTouchX, dy = endY - saTouchY;
          saTouchX = null; saTouchY = null;
          if (mediaArr.length > 1 && Math.abs(dx) > 36 && Math.abs(dx) > Math.abs(dy) * 1.15) {
            saSwiped = true;
            audio.playClick();
            syncSideAMediaInPlace(activeMediaIdx + (dx < 0 ? 1 : -1), true);
            window.setTimeout(() => { saSwiped = false; }, 220);
          }
        }, { passive: true });
        zoomBox.addEventListener("click", () => {
          if (saSwiped) return;
          if (mediaArr.length) openLightbox(mediaArr, activeMediaIdx);
        });
      }

      dom.sideAContent.querySelectorAll("[data-sathumb]").forEach(btn => {
        btn.addEventListener("click", () => {
          audio.playClick();
          syncSideAMediaInPlace(Number(btn.dataset.sathumb), true);
        });
      });
      dom.sideAContent.querySelectorAll("[data-sares]").forEach(btn => {
        btn.addEventListener("click", () => { audio.playClick(); openChamber(btn.dataset.sares, "A"); });
      });
      $("sideAPromoteCover")?.addEventListener("click", async () => {
        (item.media || []).forEach((m, i) => { m.pin_front = (i === activeMediaIdx); });
        item.cover_hidden = false;
        await storage.saveSpecimen(item);
        syncSideAMediaInPlace(activeMediaIdx, false);
        renderAll();
        showToast("カセット表紙画像を更新しました");
      });
    }

    let _rulerMirror = null;
    function updateRuler(ta) {
      const ruler = $("manuscriptRuler");
      if (!ta || !ruler) return;
      ta.style.height = "auto";
      const h = Math.max(260, ta.scrollHeight + 8);
      ta.style.height = h + "px";

      const logicalLines = (ta.value || "").split("\n");
      const width = ta.clientWidth;
      let html = "";

      if (width > 40 && typeof window.getComputedStyle === "function") {
        if (!_rulerMirror) {
          _rulerMirror = document.createElement("div");
          _rulerMirror.style.cssText = "position:fixed;left:-9999px;top:0;visibility:hidden;pointer-events:none;white-space:pre-wrap;word-wrap:break-word;overflow-wrap:break-word;box-sizing:border-box;padding:0;border:none;";
          document.body.appendChild(_rulerMirror);
        }
        const cs = window.getComputedStyle(ta);
        _rulerMirror.style.width = width + "px";
        _rulerMirror.style.fontFamily = cs.fontFamily;
        _rulerMirror.style.fontSize = cs.fontSize;
        _rulerMirror.style.lineHeight = "28px";
        _rulerMirror.style.letterSpacing = cs.letterSpacing;

        for (let i = 0; i < logicalLines.length; i++) {
          _rulerMirror.textContent = logicalLines[i] || "\u200b";
          const rows = Math.max(1, Math.round(_rulerMirror.scrollHeight / 28));
          html += `<button type="button" class="ruler-ln" data-ln="${i}" style="height:${rows * 28}px;" title="タップしてマーカー/時刻を切替">${String(i + 1).padStart(2, "0")}</button>`;
        }
        const minTotal = Math.max(9, logicalLines.length);
        for (let i = logicalLines.length; i < minTotal; i++) {
          html += `<button type="button" class="ruler-ln" data-ln="${i}" style="height:28px;" title="タップしてマーカー/時刻を切替">${String(i + 1).padStart(2, "0")}</button>`;
        }
      } else {
        const lineCount = Math.max(9, logicalLines.length);
        for (let i = 0; i < lineCount; i++) {
          html += `<button type="button" class="ruler-ln" data-ln="${i}" style="height:28px;" title="タップしてマーカー/時刻を切替">${String(i + 1).padStart(2, "0")}</button>`;
        }
      }
      ruler.innerHTML = html;
    }

    function renderSideB(item) {
      window.clearInterval(state.cdInterval);
      dom.sideBCode.textContent = `#${item.domain}·${String(item.seq).padStart(4, "0")} // ${item.bay}`;
      const pinLbl = $("toolPinLabel"); if (pinLbl) pinLbl.textContent = item.pinned ? "★ PIN" : "PIN";
      dom.toolPin.classList.toggle("is-active", item.pinned);

      const isLockedE = item.crypto.flag === "E" && !state.unlockedKeys.has(item.key);
      const unlockTs = item.crypto.unlock_after ? Date.parse(item.crypto.unlock_after) : 0;
      const isLockedT = item.crypto.flag === "T" && unlockTs > Date.now();

      if (isLockedE) {
        dom.sideBInner.innerHTML = `
          <div class="sealed-chamber">
            <div class="sealed-header">
              <span>AES-256-GCM SEALED // APOCRYPHA</span>
              <span>${item.sector}:${item.bay}</span>
            </div>
            <div style="font-family:var(--font-serif);font-size:22px;font-weight:900;">${escapeHtml(getDisplayHeadline(item) || item.codeMain)}</div>
            <div style="font-family:var(--font-mono);font-size:9.5px;color:var(--prts-dim);word-break:break-all;line-height:1.6;">
              GCMParameterSpec(128, iv) // CIPHERTEXT<br/>
              ${escapeHtml(item.body.slice(0, 108))}...
            </div>
            <div class="seal-row">
              <input id="apPassIn" class="seal-input secret-mask" type="text" placeholder="パスフレーズ (ヒント: ice)" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" data-lpignore="true" />
              <button id="btnApDec" class="prts-btn prts-btn--dark" type="button">復号する</button>
            </div>
            <div id="apMsg" style="font-family:var(--font-mono);font-size:9.5px;color:var(--prts-sub);">PBKDF2WithHmacSHA256 / AES-256-GCM</div>
          </div>`;
        const run = async () => {
          const p = $("apPassIn")?.value.trim(); if (!p) return;
          try {
            item.body = await decryptBody(item, p);
            item.crypto.flag = "O"; state.unlockedKeys.add(item.key);
            await recalculateChain(); await storage.saveSpecimen(item);
            audio.playDecryptChime(); showToast("復号しました"); renderSideA(item); renderSideB(item);
          } catch (_) {
            audio.playClick();
            const m = $("apMsg"); if (m) { m.style.color = "var(--dom-AP)"; m.textContent = "パスフレーズ不一致 (ヒント: ice)"; }
          }
        };
        $("btnApDec")?.addEventListener("click", run);
        $("apPassIn")?.addEventListener("keydown", e => { if (e.key === "Enter") run(); });
        return;
      }

      if (isLockedT) {
        dom.sideBInner.innerHTML = `
          <div class="sealed-chamber">
            <div class="sealed-header">
              <span>TIME-LOCK SEALED // APOCRYPHA</span>
              <span>UNLOCK: ${item.crypto.unlock_after.replace("T", " ").slice(0, 16)}</span>
            </div>
            <div style="font-family:var(--font-serif);font-size:22px;font-weight:900;">${escapeHtml(getDisplayHeadline(item) || item.codeMain)}</div>
            <div id="tlCd" style="font-family:var(--font-mono);font-size:20px;font-weight:600;text-align:center;padding:12px;background:#fff;border:1px solid var(--line-hud);font-variant-numeric:tabular-nums;">--D --:--:--</div>
          </div>`;
        const tick = () => {
          const el = $("tlCd"); if (!el) return;
          const diff = unlockTs - Date.now();
          if (diff <= 0) { window.clearInterval(state.cdInterval); renderSideB(item); return; }
          const d = Math.floor(diff / 86400000), h = String(Math.floor((diff % 86400000) / 3600000)).padStart(2, "0"),
                m = String(Math.floor((diff % 3600000) / 60000)).padStart(2, "0"), s = String(Math.floor((diff % 60000) / 1000)).padStart(2, "0");
          el.textContent = `${d}D ${h}:${m}:${s}`;
        };
        tick(); state.cdInterval = window.setInterval(tick, 1000);
        return;
      }

      const suggestTags = getAllVaultTags().map(([t]) => t).filter(t => !(item.tags || []).includes(t)).slice(0, 12);
      const lines = (item.body || "").split("\n");
      const headings = [], tasks = [];
      lines.forEach((ln, i) => {
        const hm = ln.match(/^(#{1,2})\s+(.+)$/); if (hm) headings.push({ i, text: hm[2] });
        const tm = ln.match(/^\s*-\s*\[( |x|X)\]\s*(.+)$/); if (tm) tasks.push({ i, done: tm[1].toLowerCase() === "x", text: tm[2] });
      });
      const urls = (item.body.match(/https?:\/\/[^\s<>"{}|\\^`[\]]+/g) || []).slice(0, 5).map(r => {
        try { const u = new URL(r); return { href: u.href, label: u.hostname + (u.pathname.length > 1 ? u.pathname.slice(0, 20) : "") }; } catch (_) { return null; }
      }).filter(Boolean);

      const mediaHtml = (item.media || []).map((m, idx) => {
        const src = state.mediaCache.get(m.id) || m.thumb_webp;
        const isSt = m.mode === "sticker";
        return `
          <div class="${isSt ? "media-card--sticker" : "media-card--archive"}" ${isSt ? `style="transform:rotate(${m.angle}deg);"` : ""}>
            ${isSt ? '<span class="sticker-tape"></span>' : ""}
            <div class="media-img-box" data-zoom="${idx}"><img src="${src}" alt="添付画像" /></div>
            <input type="text" class="media-cap" data-mcap="${idx}" value="${escapeAttr(m.caption || "")}" placeholder="キャプション..." autocomplete="off" data-lpignore="true" />
            <div class="media-ctrl">
              <div style="display:flex;gap:4px;">
                <button type="button" class="mini-act ${!isSt ? "is-active" : ""}" data-mm="${idx}:archive">ARCHIVE</button>
                <button type="button" class="mini-act ${isSt ? "is-active" : ""}" data-mm="${idx}:sticker">STICKER</button>
                <button type="button" class="mini-act ${m.pin_front ? "is-active" : ""}" data-mcov="${idx}">PIN FRONT</button>
              </div>
              <button type="button" class="mini-act" data-mrm="${idx}">削除</button>
            </div>
          </div>`;
      }).join("");

      const sortedKeys = Array.from(state.vaultMap.keys()).sort();
      const myIdx = sortedKeys.indexOf(item.key);
      const prevIt = myIdx > 0 ? state.vaultMap.get(sortedKeys[myIdx - 1]) : null;
      const nextIt = myIdx >= 0 && myIdx < sortedKeys.length - 1 ? state.vaultMap.get(sortedKeys[myIdx + 1]) : null;
      const related = Array.from(state.vaultMap.values())
        .filter(x => x.key !== item.key && (x.tags || []).some(t => (item.tags || []).includes(t))).slice(0, 4);

      const byteLen = enc.encode(item.body || "").length;
      const domInfo = DOMAINS[item.domain] || DOMAINS.EP;
      const hash5 = (item.crypto.hash || "00000").slice(0, 5).toUpperCase();
      const xrefs = findCrossRefs(item);
      const backlinks = xrefs.filter(x => x.dir === "←");
      const outlinks = xrefs.filter(x => x.dir === "→");

      dom.sideBInner.innerHTML = `
        <div class="folio-title-wrap">
          <input id="ltTitle" class="folio-title" type="text" value="${escapeAttr(item.title)}" placeholder="表題（空欄時は本文1行目を自動採用）" autocomplete="off" data-lpignore="true" />
        </div>

        <!-- 2nd Row: Single Compact Meta Line + META / TOOLS Drawer Toggle -->
        <div class="side-b-meta-row">
          <span class="meta-dom-badge" style="border-left-color:${domInfo.color};">${domInfo.kanji} ${item.domain}</span>
          <div class="meta-tags-scroll">
            ${(item.tags || []).map(t => `<span class="lt-tag-chip">#${escapeHtml(t)} <button type="button" class="lt-tag-rm" data-rmt="${escapeAttr(t)}">×</button></span>`).join("")}
            ${!(item.tags || []).length ? `<span style="font-family:var(--font-mono);font-size:9px;color:rgba(15,23,42,0.34);letter-spacing:0.1em;">NO TAGS</span>` : ""}
          </div>
          <button type="button" id="btnMetaDrawer" class="meta-drawer-toggle ${state.metaDrawerOpen ? "is-open" : ""}">META / TOOLS ${state.metaDrawerOpen ? "▴" : "▾"}</button>
        </div>

        <!-- Collapsible META / TOOLS Drawer (Closed by Default) -->
        <div id="metaDrawer" class="meta-drawer ${state.metaDrawerOpen ? "is-open" : ""}">
          <div class="inline-domain-strip">
            ${Object.entries(DOMAINS).map(([c, inf]) =>
              `<button type="button" class="idom-btn ${item.domain === c ? "is-active" : ""}" data-idom="${c}" style="border-bottom-color:${item.domain === c ? inf.color : "transparent"};"><span class="idom-kanji">${inf.kanji}</span><span class="idom-sub" style="color:${item.domain === c ? inf.color : "inherit"};">${c}</span></button>`
            ).join("")}
          </div>
          <div class="lt-tag-rail">
            <div class="lt-tag-line">
              ${state.tagInputOpen
                ? `<input id="ltTagInline" class="lt-tag-inline-in" type="text" placeholder="tag + Enter" autocomplete="off" data-lpignore="true" />`
                : `<button id="btnOpenTagIn" class="lt-tag-trigger" type="button">+ TAG</button>`}
            </div>
            ${suggestTags.length ? `<div class="lt-suggest-line"><span style="font-family:var(--font-mono);font-size:8.5px;color:var(--prts-dim);letter-spacing:0.1em;">RECENT:</span>${suggestTags.map(t => `<button type="button" class="lt-suggest-btn" data-addt="${escapeAttr(t)}">+#${escapeHtml(t)}</button>`).join("")}</div>` : ""}
          </div>
          <div class="meta-drawer-actions">
            <button type="button" id="btnTogglePreview" class="mdraw-btn ${state.previewMode ? "is-active" : ""}">${state.previewMode ? "EDIT" : "READ"}</button>
            <button type="button" id="btnToggleFind" class="mdraw-btn ${state.findOpen ? "is-active" : ""}">FIND</button>
            <button type="button" id="btnUndo" class="mdraw-btn" title="元に戻す">↩</button>
            <button type="button" id="btnRedo" class="mdraw-btn" title="やり直す">↪</button>
            <button type="button" id="btnInsH" class="mdraw-btn"># 見出し</button>
            <button type="button" id="btnInsQ" class="mdraw-btn">&gt; 引用</button>
            <button type="button" id="btnDrawSeal" class="mdraw-btn">SEAL</button>
            <button type="button" id="btnDrawPin" class="mdraw-btn ${item.pinned ? "is-active" : ""}">${item.pinned ? "★ PIN" : "PIN"}</button>
            <button type="button" id="btnDrawOut" class="mdraw-btn">OUT</button>
            <button type="button" id="btnDrawDel" class="mdraw-btn mdraw-btn--danger">DEL</button>
            <span class="util-meta" style="margin-left:auto;">${(item.body || "").length}字 · ${lines.length}行</span>
          </div>
        </div>

        <div id="findBar" class="find-bar ${state.findOpen ? "is-open" : ""}">
          <input id="findQueryIn" class="find-in" type="text" placeholder="本文内を検索..." autocomplete="off" data-lpignore="true" />
          <input id="findReplaceIn" class="find-in" type="text" placeholder="置換後..." autocomplete="off" data-lpignore="true" />
          <button type="button" id="btnDoReplaceOne" class="util-pill">置換</button>
          <button type="button" id="btnDoReplaceAll" class="util-pill is-on">全置換</button>
        </div>

        ${headings.length ? `<div class="toc-bar">${headings.map(h => `<button type="button" class="toc-link" data-toci="${h.i}">§ ${escapeHtml(h.text)}</button>`).join("")}</div>` : ""}

        <!-- Hard Liquid Optical Glass Specimen Plate (Preparat) -->
        <div class="writing-bed" id="writingBed">
          <div class="plate-specular" aria-hidden="true"></div>
          <span class="plate-clamp plate-clamp--tl" aria-hidden="true">+</span>
          <span class="plate-clamp plate-clamp--tr" aria-hidden="true">+</span>
          <span class="plate-clamp plate-clamp--bl" aria-hidden="true">+</span>
          <span class="plate-clamp plate-clamp--br" aria-hidden="true">+</span>

          <div class="bed-telemetry">
            <span>FOLIO // ${item.sector}:${item.bay}</span>
            <span id="bedFixity"><strong>SHA #${hash5}</strong> · SYNCED</span>
          </div>

          ${state.previewMode
            ? `<div class="md-preview" id="mdPreviewArea">${renderMarkdownPreview(item.body)}</div>`
            : `<div class="manuscript-wrap">
                <div id="manuscriptRuler" class="manuscript-ruler" title="行番号タップで観測マーカー・時刻刻印を切替"></div>
                <textarea id="ltBody" class="lt-body" placeholder="標本プレートへ記録（行番号タップで時刻/マーカー刻印 · [[ でカセットリンク · ||伏せ字||）">${escapeHtml(item.body)}</textarea>
              </div>
              <div id="linkSuggestPop" class="link-suggest-pop"></div>`
          }

          <!-- Ultra-Thin 32px Plate Bottom Glass Action Bar -->
          <div class="plate-action-bar">
            <button type="button" id="barPhoto" class="plate-act-btn">PHOTO</button>
            <button type="button" id="btnInsTime" class="plate-act-btn">TIME</button>
            <button type="button" id="barTask" class="plate-act-btn">TASK</button>
            <button type="button" id="barRedact" class="plate-act-btn">REDACT</button>
            <button type="button" id="barRead" class="plate-act-btn ${state.previewMode ? "is-on" : ""}">${state.previewMode ? "EDIT" : "READ"}</button>
          </div>
        </div>

        ${backlinks.length ? `<div class="xref-bar"><span style="opacity:0.72;letter-spacing:0.12em;">RESONANCE (被参照) //</span>${backlinks.map(x => `<button type="button" class="xref-chip" data-xref="${escapeAttr(x.item.key)}">← #${x.item.domain}-${x.item.seq} ${escapeHtml(getDisplayHeadline(x.item) || x.item.codeMain)}</button>`).join("")}</div>` : ""}
        ${outlinks.length ? `<div class="xref-bar"><span style="opacity:0.65;letter-spacing:0.12em;">LINKS (参照先) //</span>${outlinks.map(x => `<button type="button" class="xref-chip" data-xref="${escapeAttr(x.item.key)}">→ #${x.item.domain}-${x.item.seq} ${escapeHtml(getDisplayHeadline(x.item) || x.item.codeMain)}</button>`).join("")}</div>` : ""}

        ${(item.snapshots && item.snapshots.length)
          ? `<div class="snap-list"><div style="opacity:0.65;margin-bottom:2px;">SNAPSHOTS // 保存版 (${item.snapshots.length})</div>${item.snapshots.slice(0, 4).map((sn, idx) => `<div class="snap-row"><span>${sn.ts.slice(0, 16).replace("T", " ")} · ${sn.hash.slice(0, 8)}</span><button type="button" class="util-pill" data-snapr="${idx}">復元</button></div>`).join("")}</div>`
          : ""}

        ${(state.previewMode && tasks.length) ? `<div class="checklist-box">${tasks.map(c => `<button type="button" class="chk-row ${c.done ? "is-done" : ""}" data-chkl="${c.i}"><span class="chk-box">${c.done ? "✓" : ""}</span><span>${escapeHtml(maskRedacted(c.text))}</span></button>`).join("")}</div>` : ""}

        ${mediaHtml ? `<div class="media-grid">${mediaHtml}</div>` : ""}

        <div class="rosetta-block">
          <div><span class="rosetta-kw">java.security.MessageDigest</span>.getInstance("SHA-256") // BagIt RFC 8493 · Domain.${item.domain}</div>
          <div><strong>STATE_HASH</strong> : <span id="rosettaStateHash" class="rosetta-hash">${item.crypto.hash}</span></div>
          <div class="rosetta-bin" id="rosettaBin">BIN // ${hexToBinaryPreview(item.crypto.hash, 52)}</div>
          <div class="rel-list">
            ${prevIt ? `<button type="button" class="rel-link" data-jump="${prevIt.key}">← PREV: ${escapeHtml(getDisplayHeadline(prevIt) || prevIt.codeMain)}</button>` : ""}
            ${nextIt ? `<button type="button" class="rel-link" data-jump="${nextIt.key}">NEXT: ${escapeHtml(getDisplayHeadline(nextIt) || nextIt.codeMain)} →</button>` : ""}
            ${related.map(r => `<button type="button" class="rel-link" data-jump="${r.key}">LINK: ${escapeHtml(getDisplayHeadline(r) || r.codeMain)}</button>`).join("")}
          </div>
        </div>
      `;

      bindSideBEvents(item, lines);
    }

    let saveTimer = null;
    function scheduleSave(item) {
      state.editorDirty = true;
      item.updated = new Date().toISOString();
      const bf = $("bedFixity");
      if (bf) bf.innerHTML = `<strong>${enc.encode(item.body || "").length} B</strong> · HASHING...`;
      window.clearTimeout(saveTimer);
      saveTimer = window.setTimeout(async () => {
        await recalculateChain();
        await storage.saveSpecimen(item);
        dom.sideACode.textContent = item.id;
        dom.sideBCode.textContent = item.id;
        const sh = $("rosettaStateHash"); if (sh) sh.textContent = item.crypto.hash;
        const bn = $("rosettaBin"); if (bn) bn.textContent = `BIN // ${hexToBinaryPreview(item.crypto.hash, 56)}`;
        if (bf) bf.innerHTML = `<strong>${enc.encode(item.body || "").length} B</strong> · SHA-256 SYNCED`;
        renderAll();
      }, 200);
    }

    function bindSideBEvents(item, lines) {
      const tIn = $("ltTitle"), bIn = $("ltBody");
      updateRuler(bIn);
      tIn?.addEventListener("input", () => { item.title = tIn.value; scheduleSave(item); });
      const pushUndo = prevBody => {
        const st = state.undoStack[item.key] || (state.undoStack[item.key] = []);
        if (st[st.length - 1] !== prevBody) { st.push(prevBody); if (st.length > 40) st.shift(); }
        state.redoStack[item.key] = [];
      };
      // Meta / Tools drawer toggle & forwarded drawer actions
      $("btnMetaDrawer")?.addEventListener("click", () => {
        state.metaDrawerOpen = !state.metaDrawerOpen;
        audio.playClick();
        $("metaDrawer")?.classList.toggle("is-open", state.metaDrawerOpen);
        const btn = $("btnMetaDrawer");
        if (btn) { btn.classList.toggle("is-open", state.metaDrawerOpen); btn.textContent = `META / TOOLS ${state.metaDrawerOpen ? "▴" : "▾"}`; }
      });
      $("btnDrawSeal")?.addEventListener("click", () => dom.toolSeal?.click());
      $("btnDrawPin")?.addEventListener("click", () => dom.toolPin?.click());
      $("btnDrawOut")?.addEventListener("click", () => dom.toolExport?.click());
      $("btnDrawDel")?.addEventListener("click", () => dom.toolDelete?.click());

      // Plate Bottom 32px Glass Action Bar: PHOTO / TIME / TASK / REDACT / READ
      $("barPhoto")?.addEventListener("click", () => dom.toolPhoto?.click());
      $("barTask")?.addEventListener("click", () => dom.toolTask?.click());
      $("barRead")?.addEventListener("click", () => {
        state.previewMode = !state.previewMode; audio.playClick(); renderSideB(item); renderAll();
      });
      $("btnInsTime")?.addEventListener("click", () => {
        if (state.previewMode) { state.previewMode = false; renderSideB(item); }
        const ta = $("ltBody"); if (!ta) return;
        const d = new Date();
        const stamp = `[${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}] `;
        const s = ta.selectionStart ?? ta.value.length;
        pushUndo(item.body);
        ta.value = ta.value.slice(0, s) + stamp + ta.value.slice(ta.selectionEnd ?? s);
        item.body = ta.value; updateRuler(ta); scheduleSave(item); audio.playClick();
        ta.focus(); ta.setSelectionRange(s + stamp.length, s + stamp.length);
      });
      $("barRedact")?.addEventListener("click", () => {
        if (state.previewMode) { state.previewMode = false; renderSideB(item); return; }
        const ta = $("ltBody"); if (!ta) return;
        const s = ta.selectionStart ?? ta.value.length;
        const e = ta.selectionEnd ?? s;
        const sel = ta.value.slice(s, e) || "伏せ字テキスト";
        const wrapped = `||${sel}||`;
        pushUndo(item.body);
        ta.value = ta.value.slice(0, s) + wrapped + ta.value.slice(e);
        item.body = ta.value; updateRuler(ta); scheduleSave(item); audio.playClick();
        ta.focus(); ta.setSelectionRange(s + 2, s + 2 + sel.length);
        showToast("黒塗り伏せ字を挿入しました（READモードで開示可能）");
      });

      // Feature 1: Line-Number Tap -> Cycle Observation Markers & Timestamp
      $("manuscriptRuler")?.addEventListener("click", e => {
        const lnBtn = e.target.closest(".ruler-ln");
        if (!lnBtn || !bIn) return;
        const lnIdx = Number(lnBtn.dataset.ln);
        const arr = (bIn.value || "").split("\n");
        while (arr.length <= lnIdx) arr.push("");
        const cur = arr[lnIdx];
        const d = new Date();
        const hhmm = `[${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}]`;
        const patterns = [
          { re: /^\[\d{2}:\d{2}\]\s*/, next: "- [ ] " },
          { re: /^-\s*\[\s\]\s*/, next: "- [x] " },
          { re: /^-\s*\[[xX]\]\s*/, next: "> " },
          { re: /^>\s*/, next: "[!] " },
          { re: /^\[!\]\s*/, next: "[?] " },
          { re: /^\[\?\]\s*/, next: "" }
        ];
        let matched = false;
        for (const p of patterns) {
          if (p.re.test(cur)) {
            arr[lnIdx] = p.next + cur.replace(p.re, "");
            matched = true;
            break;
          }
        }
        if (!matched) arr[lnIdx] = `${hhmm} ${cur}`;
        pushUndo(item.body);
        bIn.value = arr.join("\n");
        item.body = bIn.value;
        updateRuler(bIn);
        scheduleSave(item);
        audio.playClick();
      });

      // Feature 2: READ-mode Redacted Blackout 0.2s Scramble Reveal
      $("mdPreviewArea")?.querySelectorAll(".redact-block").forEach(el => {
        el.addEventListener("click", () => {
          const raw = el.dataset.raw || "";
          const mask = el.dataset.mask || "████";
          if (el.dataset.revealed === "1") {
            el.dataset.revealed = "0";
            el.classList.remove("is-revealed", "is-scrambling");
            el.textContent = mask;
            audio.playClick();
            return;
          }
          const glyphs = "▓▒░█";
          el.classList.add("is-scrambling");
          let step = 0;
          const iv = window.setInterval(() => {
            step++;
            if (step >= 5) {
              window.clearInterval(iv);
              el.classList.remove("is-scrambling");
              el.classList.add("is-revealed");
              el.dataset.revealed = "1";
              el.textContent = raw;
              audio.playClick();
            } else {
              let scr = "";
              for (let i = 0; i < Math.max(4, raw.length); i++) scr += glyphs[Math.floor(Math.random() * glyphs.length)];
              el.textContent = scr;
            }
          }, 40);
        });
      });

      // Feature 3a: READ-mode Clickable [[#ID]] Resonance Links -> Extract Target Cassette
      $("mdPreviewArea")?.querySelectorAll(".resonance-link").forEach(btn => {
        btn.addEventListener("click", () => {
          const q = (btn.dataset.reslink || "").toLowerCase().replace(/^#/, "");
          for (const other of state.vaultMap.values()) {
            const shortCode = `${other.domain}-${other.seq}`.toLowerCase();
            if (other.id.toLowerCase().includes(q) || shortCode === q || (other.title || "").toLowerCase().includes(q)) {
              audio.playClick();
              openChamber(other.key, "B");
              return;
            }
          }
          showToast(`該当標本が見つかりません: ${btn.dataset.reslink}`);
        });
      });

      // Feature 3b: [[ Live Glass Autocomplete Popup while typing
      const linkPop = $("linkSuggestPop");
      const updateLinkSuggest = () => {
        if (!bIn || !linkPop) return;
        const pos = bIn.selectionStart ?? 0;
        const before = bIn.value.slice(0, pos);
        const m = before.match(/\[\[([^\[\]\n]*)$/);
        if (!m) { linkPop.classList.remove("is-open"); linkPop.innerHTML = ""; return; }
        const q = m[1].trim().toLowerCase().replace(/^#/, "");
        const cands = Array.from(state.vaultMap.values())
          .filter(x => x.key !== item.key && (!q || `${x.domain}-${x.seq}`.toLowerCase().includes(q) || (x.title || "").toLowerCase().includes(q) || x.id.toLowerCase().includes(q)))
          .slice(0, 5);
        if (!cands.length) { linkPop.classList.remove("is-open"); return; }
        linkPop.innerHTML = cands.map(c => `<button type="button" class="link-suggest-item" data-inslink="#${c.domain}-${c.seq}"><span>#${c.domain}-${c.seq}</span><span style="opacity:0.68;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(getDisplayHeadline(c) || c.codeMain)}</span></button>`).join("");
        linkPop.classList.add("is-open");
        linkPop.querySelectorAll("[data-inslink]").forEach(btn => {
          btn.addEventListener("click", () => {
            const ins = `[[${btn.dataset.inslink}]]`;
            const curPos = bIn.selectionStart ?? bIn.value.length;
            const prefix = bIn.value.slice(0, curPos).replace(/\[\[[^\[\]\n]*$/, ins);
            const suffix = bIn.value.slice(curPos);
            pushUndo(item.body);
            bIn.value = prefix + suffix;
            item.body = bIn.value;
            linkPop.classList.remove("is-open");
            updateRuler(bIn); scheduleSave(item); audio.playClick();
            bIn.focus(); bIn.setSelectionRange(prefix.length, prefix.length);
          });
        });
      };

      // Subtle liquid specular sheen shift on scroll
      const sideBScroll = dom.sideBInner.closest(".side-b-scroll");
      const bedEl = $("writingBed");
      if (sideBScroll && bedEl) {
        sideBScroll.onscroll = () => {
          const shift = Math.min(14, (sideBScroll.scrollTop || 0) * 0.04);
          bedEl.style.setProperty("--sheen-x", `${shift.toFixed(1)}%`);
        };
      }

      bIn?.addEventListener("input", () => {
        pushUndo(item.body);
        item.body = bIn.value; updateRuler(bIn); updateLinkSuggest(); scheduleSave(item);
      });
      $("btnTogglePreview")?.addEventListener("click", () => {
        state.previewMode = !state.previewMode; audio.playClick(); renderSideB(item); renderAll();
      });
      $("btnToggleFind")?.addEventListener("click", () => {
        state.findOpen = !state.findOpen; audio.playClick();
        $("findBar")?.classList.toggle("is-open", state.findOpen);
        $("btnToggleFind")?.classList.toggle("is-on", state.findOpen);
        if (state.findOpen) $("findQueryIn")?.focus();
      });
      $("btnUndo")?.addEventListener("click", () => {
        const st = state.undoStack[item.key]; if (!st || !st.length) { showToast("元に戻す履歴がありません"); return; }
        (state.redoStack[item.key] || (state.redoStack[item.key] = [])).push(item.body);
        item.body = st.pop(); state.editorDirty = true; scheduleSave(item); audio.playClick(); renderSideB(item); renderAll();
      });
      $("btnRedo")?.addEventListener("click", () => {
        const rd = state.redoStack[item.key]; if (!rd || !rd.length) { showToast("やり直す履歴がありません"); return; }
        (state.undoStack[item.key] || (state.undoStack[item.key] = [])).push(item.body);
        item.body = rd.pop(); state.editorDirty = true; scheduleSave(item); audio.playClick(); renderSideB(item); renderAll();
      });
      const insertAtCursor = snippet => {
        if (state.previewMode) { state.previewMode = false; renderSideB(item); }
        const ta = $("ltBody"); if (!ta) return;
        pushUndo(item.body);
        const p = ta.selectionStart ?? ta.value.length;
        ta.value = ta.value.slice(0, p) + snippet + ta.value.slice(p);
        ta.selectionStart = ta.selectionEnd = p + snippet.length;
        ta.focus(); item.body = ta.value; updateRuler(ta); scheduleSave(item); audio.playClick();
      };
      $("btnInsH")?.addEventListener("click", () => insertAtCursor((item.body && !item.body.endsWith("\n") ? "\n" : "") + "## "));
      $("btnInsQ")?.addEventListener("click", () => insertAtCursor((item.body && !item.body.endsWith("\n") ? "\n" : "") + "> "));
      $("btnInsTime")?.addEventListener("click", () => {
        const now = new Date();
        const ts = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,"0")}-${String(now.getDate()).padStart(2,"0")} ${String(now.getHours()).padStart(2,"0")}:${String(now.getMinutes()).padStart(2,"0")} // -18.4°C`;
        insertAtCursor(`[${ts}] `);
      });
      const runReplace = all => {
        const q = $("findQueryIn")?.value || "", rep = $("findReplaceIn")?.value ?? "";
        if (!q) return;
        pushUndo(item.body);
        const next = all ? item.body.split(q).join(rep) : item.body.replace(q, rep);
        if (next === item.body) { showToast("一致箇所がありません"); return; }
        item.body = next; state.editorDirty = true; scheduleSave(item); audio.playClick(); renderSideB(item); renderAll(); showToast(all ? "すべて置換しました" : "1件置換しました");
      };
      $("btnDoReplaceOne")?.addEventListener("click", () => runReplace(false));
      $("btnDoReplaceAll")?.addEventListener("click", () => runReplace(true));
      dom.sideBInner.querySelectorAll("[data-xref]").forEach(b => b.addEventListener("click", () => {
        const target = b.dataset.xref; if (target && state.vaultMap.has(target)) openChamber(target, "B", false);
      }));
      dom.sideBInner.querySelectorAll("[data-restore-snap]").forEach(b => b.addEventListener("click", async () => {
        const sn = (item.snapshots || [])[Number(b.dataset.restoreSnap)]; if (!sn) return;
        pushUndo(item.body);
        item.title = sn.title; item.body = sn.body; state.editorDirty = true;
        await recalculateChain(); await storage.saveSpecimen(item);
        audio.playClick(); showToast("保存版を復元しました"); renderSideA(item); renderSideB(item);
      }));

      dom.sideBInner.querySelectorAll("[data-idom]").forEach(b => b.addEventListener("click", async () => {
        item.domain = b.dataset.idom; state.editorDirty = true; item.updated = new Date().toISOString();
        await recalculateChain(); await storage.saveSpecimen(item);
        audio.playClick(); renderSideA(item); renderSideB(item); renderAll();
      }));

      const addTag = async raw => {
        const v = String(raw || "").trim().replace(/^#/, "");
        state.tagInputOpen = false;
        if (!v || item.tags.includes(v)) { renderSideB(item); return; }
        item.tags.push(v); state.editorDirty = true; item.updated = new Date().toISOString();
        await recalculateChain(); await storage.saveSpecimen(item);
        audio.playClick(); renderSideB(item); renderAll();
      };

      $("btnOpenTagIn")?.addEventListener("click", () => { state.tagInputOpen = true; renderSideB(item); window.setTimeout(() => $("ltTagInline")?.focus(), 20); });
      const inlineIn = $("ltTagInline");
      if (inlineIn) {
        inlineIn.addEventListener("keydown", e => {
          if (e.key === "Enter") { e.preventDefault(); addTag(inlineIn.value); }
          else if (e.key === "Escape") { state.tagInputOpen = false; renderSideB(item); }
        });
        inlineIn.addEventListener("blur", () => { if (inlineIn.value.trim()) addTag(inlineIn.value); else { state.tagInputOpen = false; renderSideB(item); } });
      }
      dom.sideBInner.querySelectorAll("[data-addt]").forEach(b => b.addEventListener("click", () => addTag(b.dataset.addt)));
      dom.sideBInner.querySelectorAll("[data-rmt]").forEach(b => b.addEventListener("click", async () => {
        item.tags = item.tags.filter(t => t !== b.dataset.rmt); state.editorDirty = true;
        await recalculateChain(); await storage.saveSpecimen(item); audio.playClick(); renderSideB(item); renderAll();
      }));
      dom.sideBInner.querySelectorAll("[data-toci]").forEach(b => b.addEventListener("click", () => {
        const pos = lines.slice(0, Number(b.dataset.toci)).join("\n").length;
        bIn?.focus(); bIn?.setSelectionRange(pos, pos);
      }));
      dom.sideBInner.querySelectorAll("[data-ti]").forEach(b => b.addEventListener("click", async () => {
        const idx = Number(b.dataset.ti), lns = item.body.split("\n");
        if (lns[idx]) {
          lns[idx] = lns[idx].includes("[ ]") ? lns[idx].replace("[ ]", "[x]") : lns[idx].replace(/\[[xX]\]/, "[ ]");
          item.body = lns.join("\n"); state.editorDirty = true;
          await recalculateChain(); await storage.saveSpecimen(item); audio.playClick(); renderSideB(item); renderAll();
        }
      }));
      dom.sideBInner.querySelectorAll("[data-mcap]").forEach(inp => inp.addEventListener("input", () => {
        const m = item.media[Number(inp.dataset.mcap)]; if (m) { m.caption = inp.value; scheduleSave(item); }
      }));
      dom.sideBInner.querySelectorAll("[data-mm]").forEach(b => b.addEventListener("click", async () => {
        const [i, mode] = b.dataset.mm.split(":");
        if (item.media[Number(i)]) { item.media[Number(i)].mode = mode; state.editorDirty = true; await storage.saveSpecimen(item); audio.playClick(); renderSideB(item); renderAll(); }
      }));
      dom.sideBInner.querySelectorAll("[data-mcov]").forEach(b => b.addEventListener("click", async () => {
        const idx = Number(b.dataset.mcov);
        const m = item.media[idx];
        if (m) {
          const wasPinned = Boolean(m.pin_front) && !item.cover_hidden;
          if (wasPinned) {
            item.media.forEach(x => x.pin_front = false);
            item.cover_hidden = true;
            showToast("表紙画像を非表示にしました（テキスト優先）");
          } else {
            item.media.forEach((x, i) => x.pin_front = (i === idx));
            item.cover_hidden = false;
            showToast("この写真をカセット表紙に設定しました");
          }
          state.editorDirty = true; await storage.saveSpecimen(item); audio.playClick(); renderSideA(item); renderSideB(item); renderAll(); renderAll();
        }
      }));
      dom.sideBInner.querySelectorAll("[data-mrm]").forEach(b => b.addEventListener("click", async () => {
        const rem = item.media.splice(Number(b.dataset.mrm), 1)[0];
        if (rem) await storage.deleteMedia(rem.id);
        state.editorDirty = true; await recalculateChain(); await storage.saveSpecimen(item); audio.playClick(); renderSideA(item); renderSideB(item); renderAll();
      }));
      dom.sideBInner.querySelectorAll("[data-zoom]").forEach(el => el.addEventListener("click", () => {
        const idx = Number(el.dataset.zoom);
        if ((item.media || []).length) openLightbox(item.media, idx);
      }));
      dom.sideBInner.querySelectorAll("[data-jump]").forEach(b => b.addEventListener("click", () => {
        audio.playClick(); openChamber(b.dataset.jump, "B", false);
      }));
    }

    function openSealSheet() { dom.sealPassIn.disabled = false; dom.sealPassIn.value = ""; dom.sheetBackdrop.classList.add("is-open"); dom.sheetSeal.classList.add("is-open"); }
    function closeSealSheet() { dom.sealPassIn.disabled = true; dom.sheetBackdrop.classList.remove("is-open"); dom.sheetSeal.classList.remove("is-open"); }

    function makeThumbDataUrl(file, maxW = 480, q = 0.84) {
      return new Promise(resolve => {
        const objUrl = URL.createObjectURL(file);
        const img = new Image();
        img.onload = () => {
          try {
            const sc = img.width > maxW ? maxW / img.width : 1;
            const c = document.createElement("canvas");
            c.width = Math.max(1, Math.round(img.width * sc));
            c.height = Math.max(1, Math.round(img.height * sc));
            c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
            const out = c.toDataURL("image/webp", q);
            resolve(out.startsWith("data:image/webp") ? out : c.toDataURL("image/jpeg", q));
          } catch (_) { resolve(""); }
          finally { URL.revokeObjectURL(objUrl); }
        };
        img.onerror = () => { URL.revokeObjectURL(objUrl); resolve(""); };
        img.src = objUrl;
      });
    }

    async function attachImageFiles(item, fileList) {
      const files = Array.from(fileList || []).filter(f => f && f.type && f.type.startsWith("image/"));
      if (!files.length) return;
      const baseTs = Date.now();
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const id = `m_${item.bay}_${baseTs}_${i}`;
        await storage.saveMedia(id, file);
        const thumb = await makeThumbDataUrl(file, 480, 0.84);
        const isFirst = !(item.media || []).length;
        item.media.push({
          id,
          mode: "sticker",
          pin_front: isFirst,
          angle: Number((-2.5 + Math.random() * 4.8).toFixed(1)),
          caption: "",
          thumb_webp: thumb
        });
      }
      state.editorDirty = true;
      await recalculateChain();
      await storage.saveSpecimen(item);
      audio.playClick();
      showToast(files.length > 1 ? `${files.length}枚の写真を原画保存しました` : "写真を原画保存しました");
      renderSideA(item);
      renderSideB(item);
      renderAll();
    }

    function attachImageFile(item, file) { return attachImageFiles(item, [file]); }
