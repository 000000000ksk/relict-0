/* =========================================================================
       1. LIVING 3D SMALL-HEXAGONAL BEDROCK ENGINE (TERRA EXPLORATION RIPPLE)
       ========================================================================= */
    class HexBedrockEngine {
      constructor(canvas) {
        this.canvas = canvas;
        this.ctx = canvas.getContext("2d", { alpha: false });
        this.staticCanvas = document.createElement("canvas");
        this.staticCtx = this.staticCanvas.getContext("2d", { alpha: false });
        this.dpr = 1;
        this.w = 0;
        this.h = 0;
        this.hexR = 22;
        this.sy = 0.76;
        this.vTop = [];
        this.vGlow = [];
        this.cells = [];
        this.ripples = [];
        this.rafId = null;
        this.paused = false;
        this.resize();
        let rt = null;
        window.addEventListener("resize", () => {
          clearTimeout(rt);
          rt = setTimeout(() => this.resize(), 140);
        });
      }

      setPaused(flag) {
        this.paused = !!flag;
        if (this.paused && this.rafId) {
          cancelAnimationFrame(this.rafId);
          this.rafId = null;
        } else if (!this.paused && this.ripples.length > 0 && !this.rafId) {
          this.wake();
        }
      }

      resize() {
        const rect = this.canvas.parentElement.getBoundingClientRect();
        this.w = Math.max(320, Math.round(rect.width));
        this.h = Math.max(320, Math.round(rect.height));
        // Capped DPR for 4x lower fill-rate GPU load with identical visual softness
        this.dpr = Math.min(window.devicePixelRatio || 1, this.w < 640 ? 1.25 : 1.5);

        this.canvas.width = Math.round(this.w * this.dpr);
        this.canvas.height = Math.round(this.h * this.dpr);
        this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

        this.staticCanvas.width = this.canvas.width;
        this.staticCanvas.height = this.canvas.height;
        this.staticCtx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

        this.hexR = this.w < 640 ? 20 : 25;
        const r = this.hexR;
        const sy = this.sy;
        // Precompute unit hex vertices ONCE (eliminates per-frame Math.cos/Math.sin)
        this.vTop = [];
        this.vGlow = [];
        for (let i = 0; i < 6; i++) {
          const a = (Math.PI / 3) * i;
          const ca = Math.cos(a), sa = Math.sin(a) * sy;
          this.vTop.push([r * ca, r * sa]);
          this.vGlow.push([(r + 2) * ca, (r + 2) * sa]);
        }

        const dx = r * 1.52;
        const dy = r * Math.sqrt(3) * 0.80;
        this.cells = [];
        const cols = Math.ceil(this.w / dx) + 2;
        const rows = Math.ceil(this.h / dy) + 3;
        for (let row = -1; row < rows; row++) {
          for (let col = -1; col < cols; col++) {
            const cx = col * dx;
            const cy = row * dy + (col % 2 !== 0 ? dy * 0.5 : 0);
            const seed = Math.abs(Math.sin(col * 12.9898 + row * 78.233) * 43758.5453) % 1;
            this.cells.push({ cx, cy, seed });
          }
        }
        this.bakeStatic();
        this.blitStatic();
      }

      drawHexFast(ctx, cx, cy, verts, fill, stroke, lw = 0.75) {
        ctx.beginPath();
        ctx.moveTo(cx + verts[0][0], cy + verts[0][1]);
        ctx.lineTo(cx + verts[1][0], cy + verts[1][1]);
        ctx.lineTo(cx + verts[2][0], cy + verts[2][1]);
        ctx.lineTo(cx + verts[3][0], cy + verts[3][1]);
        ctx.lineTo(cx + verts[4][0], cy + verts[4][1]);
        ctx.lineTo(cx + verts[5][0], cy + verts[5][1]);
        ctx.closePath();
        if (fill) { ctx.fillStyle = fill; ctx.fill(); }
        if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
      }

      bakeStatic() {
        const ctx = this.staticCtx;
        const bg = ctx.createLinearGradient(0, 0, 0, this.h);
        bg.addColorStop(0, "#fafcff");
        bg.addColorStop(0.55, "#f5f8fc");
        bg.addColorStop(1, "#eef2f8");
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, this.w, this.h);

        const uv = ctx.createRadialGradient(this.w * 0.5, this.h * 0.42, this.w * 0.1, this.w * 0.5, this.h * 0.5, Math.max(this.w, this.h) * 0.72);
        uv.addColorStop(0, "rgba(255, 255, 255, 0)");
        uv.addColorStop(1, "rgba(124, 96, 255, 0.045)");
        ctx.fillStyle = uv;
        ctx.fillRect(0, 0, this.w, this.h);
      }

      drawEmergingPrism(ctx, c, lift, uvEnergy) {
        const v = this.vTop;
        const alpha = Math.min(1, lift / 7.5);
        const topY = c.cy - lift;
        const cx = c.cx, cy = c.cy;

        // Pale-violet UV crevice leak
        this.drawHexFast(ctx, cx, cy + 1.5, this.vGlow, `rgba(134, 102, 255, ${(uvEnergy * 0.30).toFixed(2)})`, null);

        // Combined extruded crystal side wall (single fast path instead of 3 separate fills)
        ctx.beginPath();
        ctx.moveTo(cx + v[0][0], topY + v[0][1]);
        ctx.lineTo(cx + v[1][0], topY + v[1][1]);
        ctx.lineTo(cx + v[2][0], topY + v[2][1]);
        ctx.lineTo(cx + v[3][0], topY + v[3][1]);
        ctx.lineTo(cx + v[3][0], cy + v[3][1]);
        ctx.lineTo(cx + v[2][0], cy + v[2][1]);
        ctx.lineTo(cx + v[1][0], cy + v[1][1]);
        ctx.lineTo(cx + v[0][0], cy + v[0][1]);
        ctx.closePath();
        ctx.fillStyle = `rgba(172, 182, 224, ${(0.42 * alpha).toFixed(2)})`;
        ctx.fill();

        // Translucent luminous white top face
        this.drawHexFast(
          ctx, cx, topY, v,
          `rgba(255, 255, 255, ${(0.86 + 0.12 * alpha).toFixed(2)})`,
          `rgba(146, 118, 255, ${(uvEnergy * 0.38).toFixed(2)})`,
          0.75
        );
      }

      blitStatic() {
        this.ctx.drawImage(this.staticCanvas, 0, 0, this.w, this.h);
      }

      triggerWave(x, y, strength = 14, uvBoost = 0.8) {
        this.ripples.push({
          x: typeof x === "number" ? x : this.w * 0.5,
          y: typeof y === "number" ? y : this.h * 0.5,
          t0: performance.now(),
          speed: 0.52,
          strength,
          uvBoost,
          maxLife: 1050
        });
        if (this.ripples.length > 2) this.ripples.shift();
        if (!this.paused) this.wake();
      }

      wake() {
        if (this.rafId) return;
        this.rafId = requestAnimationFrame(ts => this.render(ts));
      }

      render(now) {
        this.rafId = null;
        if (this.paused) return;

        this.ripples = this.ripples.filter(rp => (now - rp.t0) < rp.maxLife);
        this.blitStatic();
        if (this.ripples.length === 0) return;

        const rCount = this.ripples.length;
        // Precompute ripple radii & bounds for O(1) AABB culling
        const rMeta = new Array(rCount);
        for (let k = 0; k < rCount; k++) {
          const rp = this.ripples[k];
          const age = now - rp.t0;
          const radius = age * rp.speed;
          rMeta[k] = {
            x: rp.x, y: rp.y, radius,
            minR: Math.max(0, radius - 84),
            maxR: radius + 84,
            decay: Math.max(0, 1 - age / rp.maxLife),
            strength: rp.strength,
            uvBoost: rp.uvBoost
          };
        }

        const cells = this.cells;
        for (let i = 0, len = cells.length; i < len; i++) {
          const c = cells[i];
          let lift = 0;
          let uvEnergy = 0;
          for (let k = 0; k < rCount; k++) {
            const m = rMeta[k];
            const dx = c.cx - m.x;
            const dy = c.cy - m.y;
            if (dx > m.maxR || dx < -m.maxR || dy > m.maxR || dy < -m.maxR) continue;
            const distSq = dx * dx + dy * dy;
            if (distSq > m.maxR * m.maxR || distSq < m.minR * m.minR) continue;
            const band = Math.sqrt(distSq) - m.radius;
            const env = Math.exp(-(band * band) / 1450) * m.decay;
            lift += env * (m.strength * (0.75 + c.seed * 0.45));
            uvEnergy += env * m.uvBoost;
          }
          if (lift > 0.65) {
            this.drawEmergingPrism(this.ctx, c, lift, uvEnergy);
          }
        }

        this.rafId = requestAnimationFrame(ts => this.render(ts));
      }

      start() {
        this.blitStatic();
      }
    }
