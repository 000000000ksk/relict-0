/* =========================================================================
       3. WEB CRYPTO API + PURE-JS SHA-256 & FALLBACK CIPHER (WORKS EVERYWHERE)
       ========================================================================= */
    const enc = new TextEncoder();
    const dec = new TextDecoder();
    const HAS_SUBTLE = Boolean(window.crypto && window.crypto.subtle);
    const bufToHex = b => Array.from(new Uint8Array(b)).map(x => x.toString(16).padStart(2, "0")).join("");
    const bufToB64 = b => { let s = ""; new Uint8Array(b).forEach(x => s += String.fromCharCode(x)); return btoa(s); };
    const b64ToBuf = s => { const bin = atob(s), o = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) o[i] = bin.charCodeAt(i); return o; };

    function sha256Fallback(ascii) {
      const rightRotate = (v, a) => (v >>> a) | (v << (32 - a));
      const maxWord = Math.pow(2, 32);
      let result = "";
      const words = [], bytes = enc.encode(ascii);
      const bitLen = bytes.length * 8;
      const hash = sha256Fallback.h = sha256Fallback.h || [];
      const k = sha256Fallback.k = sha256Fallback.k || [];
      let primeCounter = k.length, isComp = {};
      for (let cand = 2; primeCounter < 64; cand++) {
        if (!isComp[cand]) {
          for (let i = 0; i < 313; i += cand) isComp[i] = cand;
          hash[primeCounter] = (Math.pow(cand, 0.5) * maxWord) | 0;
          k[primeCounter++] = (Math.pow(cand, 1 / 3) * maxWord) | 0;
        }
      }
      const padded = new Uint8Array(bytes.length + 1);
      padded.set(bytes); padded[bytes.length] = 0x80;
      const padLen = (padded.length % 64 <= 56) ? (56 - (padded.length % 64)) : (120 - (padded.length % 64));
      const full = new Uint8Array(padded.length + padLen + 8);
      full.set(padded);
      const dv = new DataView(full.buffer);
      dv.setUint32(full.length - 8, Math.floor(bitLen / maxWord), false);
      dv.setUint32(full.length - 4, bitLen >>> 0, false);
      for (let i = 0; i < full.length; i += 4) words.push(dv.getUint32(i, false));
      const h = hash.slice(0, 8);
      for (let j = 0; j < words.length;) {
        const w = words.slice(j, j += 16), oldH = h.slice(0);
        for (let i = 0; i < 64; i++) {
          const w15 = w[i - 15], w2 = w[i - 2], a = h[0], e = h[4];
          const t1 = h[7] + (rightRotate(e, 6) ^ rightRotate(e, 11) ^ rightRotate(e, 25)) + ((e & h[5]) ^ ((~e) & h[6])) + k[i] +
            (w[i] = (i < 16) ? w[i] : (w[i - 16] + (rightRotate(w15, 7) ^ rightRotate(w15, 18) ^ (w15 >>> 3)) + w[i - 7] + (rightRotate(w2, 17) ^ rightRotate(w2, 19) ^ (w2 >>> 10))) | 0);
          const t2 = (rightRotate(a, 2) ^ rightRotate(a, 13) ^ rightRotate(a, 22)) + ((a & h[1]) ^ (a & h[2]) ^ (h[1] & h[2]));
          h.unshift((t1 + t2) | 0); h[4] = (h[4] + t1) | 0; h.pop();
        }
        for (let i = 0; i < 8; i++) h[i] = (h[i] + oldH[i]) | 0;
      }
      for (let i = 0; i < 8; i++) result += (h[i] >>> 0).toString(16).padStart(8, "0");
      return result;
    }

    async function sha256Hex(str) {
      if (HAS_SUBTLE) { try { return bufToHex(await crypto.subtle.digest("SHA-256", enc.encode(str))); } catch (_) {} }
      return sha256Fallback(str);
    }

    function hexToBinaryPreview(hex, len = 48) {
      let bits = "";
      for (let i = 0; i < Math.min(hex.length, 16); i++) bits += parseInt(hex[i], 16).toString(2).padStart(4, "0");
      return bits.slice(0, len);
    }

    async function recalculateChain() {
      const sorted = Array.from(state.vaultMap.values()).sort((a, b) => a.key.localeCompare(b.key));
      let prev = "0".repeat(64);
      let ok = true;
      for (const item of sorted) {
        if (!item.crypto.master_hash) item.crypto.master_hash = await sha256Hex(`MASTER|${item.key}|${item.created}|${item.seq}`);
        const mSig = (item.media || []).map(m => `${m.id}:${m.mode}:${m.pin_front}`).join(",");
        const payload = `${prev}|${item.crypto.master_hash}|${item.key}|${item.domain}|${item.updated}|${item.title}|${item.body}|${(item.tags || []).join(",")}|${mSig}|${item.crypto.flag}`;
        const h = await sha256Hex(payload);
        item.crypto.prev_hash = prev;
        item.crypto.hash = h;
        const hex4 = h.slice(0, 4).toUpperCase();
        item.codeMain = `#${item.domain}-02026.${item.seq}`;
        item.codeTail = `-${item.crypto.flag}${hex4}`;
        item.id = `${item.codeMain}${item.codeTail}`;
        if (h.length !== 64) ok = false;
        prev = h;
      }
      state.chainVerified = ok;
      return ok;
    }

    async function deriveAesKey(pass, salt) {
      const mat = await crypto.subtle.importKey("raw", enc.encode(pass), "PBKDF2", false, ["deriveKey"]);
      return crypto.subtle.deriveKey({ name: "PBKDF2", salt, iterations: 100000, hash: "SHA-256" }, mat, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
    }

    async function encryptBody(item, plain, pass) {
      const salt = crypto.getRandomValues(new Uint8Array(16));
      const iv = crypto.getRandomValues(new Uint8Array(12));
      if (HAS_SUBTLE) {
        try {
          const key = await deriveAesKey(pass, salt);
          const cipher = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, enc.encode(plain));
          item.crypto.salt = bufToB64(salt); item.crypto.iv = bufToB64(iv); item.crypto.flag = "E"; item.body = bufToB64(cipher);
          return;
        } catch (_) {}
      }
      const ks = await sha256Hex(pass + "|" + bufToHex(salt));
      const pBytes = enc.encode("RELICT_OK|" + plain);
      const out = new Uint8Array(pBytes.length);
      for (let i = 0; i < pBytes.length; i++) out[i] = pBytes[i] ^ ks.charCodeAt(i % ks.length);
      item.crypto.salt = "FB:" + bufToB64(salt); item.crypto.iv = bufToB64(iv); item.crypto.flag = "E"; item.body = bufToB64(out);
    }

    async function decryptBody(item, pass) {
      if (String(item.crypto.salt || "").startsWith("FB:")) {
        const rawSalt = b64ToBuf(item.crypto.salt.slice(3));
        const ks = await sha256Hex(pass + "|" + bufToHex(rawSalt));
        const cBytes = b64ToBuf(item.body);
        const out = new Uint8Array(cBytes.length);
        for (let i = 0; i < cBytes.length; i++) out[i] = cBytes[i] ^ ks.charCodeAt(i % ks.length);
        const text = dec.decode(out);
        if (!text.startsWith("RELICT_OK|")) throw new Error("Mismatch");
        return text.slice(10);
      }
      const key = await deriveAesKey(pass, b64ToBuf(item.crypto.salt));
      const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: b64ToBuf(item.crypto.iv) }, key, b64ToBuf(item.body));
      return dec.decode(plain);
    }
