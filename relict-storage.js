/* =========================================================================
       5. INDEXEDDB (relict_db_v1) + FALLBACK & WEB AUDIO SYNTH
       ========================================================================= */
    class RelictStorage {
      constructor() { this.db = null; this.useFallback = false; }
      _withTimeout(promise, fallbackVal, ms = 380) {
        return new Promise(resolve => {
          let settled = false;
          const timer = window.setTimeout(() => {
            if (!settled) {
              settled = true;
              this.useFallback = true;
              resolve(fallbackVal);
            }
          }, ms);
          promise.then(
            val => { if (!settled) { settled = true; window.clearTimeout(timer); resolve(val); } },
            () => { if (!settled) { settled = true; window.clearTimeout(timer); resolve(fallbackVal); } }
          );
        });
      }
      async open() {
        if (!("indexedDB" in window)) { this.useFallback = true; return; }
        const db = await this._withTimeout(new Promise((res, rej) => {
          try {
            const req = indexedDB.open(DB_NAME, DB_VERSION);
            req.onupgradeneeded = e => {
              const d = e.target.result;
              if (!d.objectStoreNames.contains("specimens")) d.createObjectStore("specimens", { keyPath: "key" });
              if (!d.objectStoreNames.contains("media")) d.createObjectStore("media", { keyPath: "id" });
            };
            req.onsuccess = () => res(req.result);
            req.onerror = () => rej(req.error);
            req.onblocked = () => rej(new Error("IDB_BLOCKED"));
          } catch (err) { rej(err); }
        }), null, 450);
        if (db) this.db = db;
        else this.useFallback = true;
      }
      async loadAll() {
        if (!this.useFallback && this.db) {
          const rows = await this._withTimeout(new Promise(res => {
            try {
              const req = this.db.transaction("specimens", "readonly").objectStore("specimens").getAll();
              req.onsuccess = () => res(req.result || []);
              req.onerror = () => res([]);
            } catch (_) { res([]); }
          }), [], 420);
          if (rows && rows.length) return rows;
        }
        for (const k of [LS_KEY, ...LEGACY_KEYS]) {
          try { const r = localStorage.getItem(k); if (r) { const p = JSON.parse(r); if (Array.isArray(p) && p.length) return p; } } catch (_) {}
        }
        return [];
      }
      async saveSpecimen(item) {
        const cleanMedia = (item.media || []).map(m => ({
          id: m.id, mode: m.mode || "archive", pin_front: Boolean(m.pin_front),
          angle: typeof m.angle === "number" ? m.angle : -2.0, caption: m.caption || "", thumb_webp: m.thumb_webp || ""
        }));
        const rec = { ...item, media: cleanMedia };
        this.saveFallback();
        if (this.useFallback || !this.db) return;
        await this._withTimeout(new Promise(res => {
          try {
            const tx = this.db.transaction("specimens", "readwrite");
            tx.objectStore("specimens").put(rec);
            tx.oncomplete = () => res();
            tx.onerror = () => res();
            tx.onabort = () => res();
          } catch (_) { res(); }
        }), undefined, 380);
      }
      async deleteSpecimen(key) {
        this.saveFallback();
        if (this.useFallback || !this.db) return;
        await this._withTimeout(new Promise(res => {
          try {
            const tx = this.db.transaction("specimens", "readwrite");
            tx.objectStore("specimens").delete(key);
            tx.oncomplete = () => res();
            tx.onerror = () => res();
            tx.onabort = () => res();
          } catch (_) { res(); }
        }), undefined, 380);
      }
      async saveMedia(id, dataUrl) {
        state.mediaCache.set(id, dataUrl);
        this.saveFallback();
        if (this.useFallback || !this.db) return;
        await this._withTimeout(new Promise(res => {
          try {
            const tx = this.db.transaction("media", "readwrite");
            tx.objectStore("media").put({ id, dataUrl });
            tx.oncomplete = () => res();
            tx.onerror = () => res();
            tx.onabort = () => res();
          } catch (_) { res(); }
        }), undefined, 380);
      }
      async loadMedia(id) {
        if (state.mediaCache.has(id)) return state.mediaCache.get(id);
        if (this.useFallback || !this.db) return null;
        return this._withTimeout(new Promise(res => {
          try {
            const req = this.db.transaction("media", "readonly").objectStore("media").get(id);
            req.onsuccess = () => { const v = req.result?.dataUrl || null; if (v) state.mediaCache.set(id, v); res(v); };
            req.onerror = () => res(null);
          } catch (_) { res(null); }
        }), null, 380);
      }
      async deleteMedia(id) {
        state.mediaCache.delete(id);
        if (this.useFallback || !this.db) return;
        await this._withTimeout(new Promise(res => {
          try {
            const tx = this.db.transaction("media", "readwrite");
            tx.objectStore("media").delete(id);
            tx.oncomplete = () => res();
            tx.onerror = () => res();
            tx.onabort = () => res();
          } catch (_) { res(); }
        }), undefined, 380);
      }
      saveFallback() { try { localStorage.setItem(LS_KEY, JSON.stringify(Array.from(state.vaultMap.values()))); } catch (_) {} }
    }

    function normalizeSpecimen(raw) {
      const sector = raw.sector || "SEC-01";
      const bay = raw.bay || raw.slot || "A-01";
      const mappedDom = LEGACY_DOMAIN_MAP[raw.domain] || raw.domain;
      const domain = DOMAINS[mappedDom] ? mappedDom : "EP";
      const now = new Date().toISOString();
      return {
        key: `${sector}:${bay}`, id: raw.id || "", sector, bay,
        seq: raw.seq || String(Math.floor(100 + Math.random() * 899)).padStart(4, "0"),
        domain, source: raw.source || "QUICK_MEMO", pinned: Boolean(raw.pinned), cover_hidden: Boolean(raw.cover_hidden),
        created: raw.created || raw.timestamp || now,
        updated: raw.updated || raw.timestamp || now,
        title: typeof raw.title === "string" ? raw.title : "",
        body: typeof raw.body === "string" ? raw.body : "",
        tags: Array.isArray(raw.tags) ? raw.tags.map(t => String(t).replace(/^#/, "").trim()).filter(Boolean) : [],
        media: Array.isArray(raw.media) ? raw.media : [],
        crypto: {
          flag: raw.crypto?.flag || "O", master_hash: raw.crypto?.master_hash || "",
          prev_hash: raw.crypto?.prev_hash || "", hash: raw.crypto?.hash || "",
          unlock_after: raw.crypto?.unlock_after || null, iv: raw.crypto?.iv || null, salt: raw.crypto?.salt || null
        }
      };
    }
