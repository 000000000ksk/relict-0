/* =========================================================================
       4. ALice DETERMINISTIC RELAXED ENGLISH SCRAWL
       ========================================================================= */
    const ALICE_NOTES = {
      LT: ["02:14am, dense chapter. kept it. -ALice", "coffee's cold. good footnote. -a", "worth keeping. -ALice"],
      VN: ["good power lines here. -a", "kept the quiet alley view. -ALice", "3rd cup, nice twilight tone. -a"],
      SN: ["60hz hum, kinda nice. -a", "cold air tone. kept. -ALice", "barely awake, saved anyway. -a"],
      AR: ["over-engineered. love it. -ALice", "clean valve spec. -a", "heater's dying again. -ALice"],
      EP: ["supposed to purge. nah. -ALice", "02:14am, brain at 1hp. kept. -a", "saving progress... -ALice"],
      AP: ["locked tight. don't peek. -ALice", "sealed for polar winter. -a", "keys verified. -ALice"]
    };

    function maskRedacted(str) {
      return String(str || "").replace(/\|\|[\s\S]*?\|\|/g, m => "█".repeat(Math.max(6, Math.min(12, m.length - 4))));
    }

    function getAliceCryoNote(item) {
      const h = (item.crypto?.hash && item.crypto.hash.length >= 12) ? item.crypto.hash : (item.id || item.key || "a1b2c3d4e5f6").replace(/[^0-9a-f]/gi, "a").padEnd(16, "7");
      const n0 = parseInt(h.slice(0, 4), 16) || 17, n1 = parseInt(h.slice(4, 8), 16) || 42, n2 = parseInt(h.slice(8, 12), 16) || 9;
      if (n2 % 11 === 0) return { html: `<del>trash</del> relic. -ALice`, tilt: (-1.6 + (n1 % 30) / 10).toFixed(1) };
      const pool = ALICE_NOTES[item.domain] || ALICE_NOTES.EP;
      return { html: escapeHtml(pool[n1 % pool.length]), tilt: (-1.6 + (n2 % 30) / 10).toFixed(1) };
    }

class VaultAudio {
      constructor() { this.ctx = null; this.enabled = false; this.initDone = false; this.ambGain = null; this.humGain = null; }
      init() {
        if (this.initDone) { if (this.ctx?.state === "suspended" && this.enabled) this.ctx.resume().catch(() => {}); return; }
        try {
          const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
          this.ctx = new AC(); this.initDone = true;
          const len = this.ctx.sampleRate * 3, buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate), out = buf.getChannelData(0);
          let last = 0; for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; out[i] = (last + 0.02 * w) / 1.02; last = out[i]; out[i] *= 2.0; }
          const src = this.ctx.createBufferSource(); src.buffer = buf; src.loop = true;
          const lp = this.ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 135;
          this.ambGain = this.ctx.createGain(); this.ambGain.gain.value = 0;
          src.connect(lp); lp.connect(this.ambGain); this.ambGain.connect(this.ctx.destination); src.start();
          const hum = this.ctx.createOscillator(); hum.type = "sine"; hum.frequency.value = 60;
          this.humGain = this.ctx.createGain(); this.humGain.gain.value = 0;
          hum.connect(this.humGain); this.humGain.connect(this.ctx.destination); hum.start();
        } catch (_) {}
      }
      setEnabled(flag) {
        this.enabled = flag; this.init(); if (!this.ctx) return;
        const t = this.ctx.currentTime;
        this.ambGain?.gain.setTargetAtTime(flag ? 0.014 : 0, t, 0.14);
        this.humGain?.gain.setTargetAtTime(flag ? 0.005 : 0, t, 0.14);
        if (flag && this.ctx.state === "suspended") this.ctx.resume().catch(() => {});
      }
      playClick() {
        if (!this.enabled || !this.ctx) return;
        const t = this.ctx.currentTime, o = this.ctx.createOscillator(), g = this.ctx.createGain();
        o.type = "triangle"; o.frequency.setValueAtTime(1600, t); o.frequency.exponentialRampToValueAtTime(380, t + 0.02);
        g.gain.setValueAtTime(0.065, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.024);
        o.connect(g); g.connect(this.ctx.destination); o.start(t); o.stop(t + 0.028);
      }
      playFlip() {
        if (!this.enabled || !this.ctx) return;
        const t = this.ctx.currentTime, o = this.ctx.createOscillator(), g = this.ctx.createGain();
        o.type = "sine"; o.frequency.setValueAtTime(520, t); o.frequency.exponentialRampToValueAtTime(220, t + 0.06);
        g.gain.setValueAtTime(0.05, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.065);
        o.connect(g); g.connect(this.ctx.destination); o.start(t); o.stop(t + 0.07);
      }
      playGachan(v = 1) {
        if (!this.enabled || !this.ctx) return;
        const t = this.ctx.currentTime, s = this.ctx.createOscillator(), sg = this.ctx.createGain();
        s.type = "sine"; s.frequency.setValueAtTime(116, t); s.frequency.exponentialRampToValueAtTime(38, t + 0.08);
        sg.gain.setValueAtTime(0.13 * v, t); sg.gain.exponentialRampToValueAtTime(0.001, t + 0.085);
        s.connect(sg); sg.connect(this.ctx.destination); s.start(t); s.stop(t + 0.09);
        [0, 0.045].forEach((off, i) => {
          const o = this.ctx.createOscillator(), bp = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
          o.type = "square"; o.frequency.setValueAtTime(i ? 450 : 280, t + off);
          o.frequency.exponentialRampToValueAtTime(i ? 160 : 100, t + off + 0.045);
          bp.type = "bandpass"; bp.frequency.value = i ? 720 : 440;
          g.gain.setValueAtTime(0.07 * v, t + off); g.gain.exponentialRampToValueAtTime(0.001, t + off + 0.048);
          o.connect(bp); bp.connect(g); g.connect(this.ctx.destination); o.start(t + off); o.stop(t + off + 0.055);
        });
      }
      playDecryptChime() {
        if (!this.enabled || !this.ctx) return;
        const t = this.ctx.currentTime;
        [880, 1174, 1568].forEach((f, i) => {
          const o = this.ctx.createOscillator(), g = this.ctx.createGain();
          o.type = "sine"; o.frequency.setValueAtTime(f, t + i * 0.05);
          g.gain.setValueAtTime(0.036, t + i * 0.05); g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.05 + 0.09);
          o.connect(g); g.connect(this.ctx.destination); o.start(t + i * 0.05); o.stop(t + i * 0.05 + 0.1);
        });
      }
    }