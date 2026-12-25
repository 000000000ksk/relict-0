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
        this.hexR = 20;
        this.sy = 0.76;
        this.cells = [];
        this.ripples = [];
        this.rafId = null;
        this.paused = false;
        this.resize();
        let rt = null;
        window.addEventListener("resize", () => {
          clearTimeout(rt);
          rt = setTimeout(() => this.resize(), 120);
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
        this.dpr = Math.min(window.devicePixelRatio || 1, this.w < 640 ? 1.5 : 2);

        this.canvas.width = Math.round(this.w * this.dpr);
        this.canvas.height = Math.round(this.h * this.dpr);
        this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

        this.staticCanvas.width = this.canvas.width;
        this.staticCanvas.height = this.canvas.height;
        this.staticCtx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

        this.hexR = this.w < 640 ? 18 : 22;
        const r = this.hexR;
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

      drawHexOn(ctx, cx, cy, r, sy, fill, stroke, lw = 0.6) {
        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
          const a = (Math.PI / 3) * i;
          const px = cx + r * Math.cos(a);
          const py = cy + r * Math.sin(a) * sy;
          if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.closePath();
        if (fill) { ctx.fillStyle = fill; ctx.fill(); }
        if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
      }

      /* At rest: Seamless pure luminous quartz-white field — shared hex borders vanish completely! */
      bakeStatic() {
        const ctx = this.staticCtx;
        const bg = ctx.createLinearGradient(0, 0, 0, this.h);
        bg.addColorStop(0, "#fafcff");
        bg.addColorStop(0.55, "#f5f8fc");
        bg.addColorStop(1, "#eef2f8");
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, this.w, this.h);

        // Whisper-light Svalbard UV atmosphere at far periphery only
        const uv = ctx.createRadialGradient(this.w * 0.5, this.h * 0.42, this.w * 0.1, this.w * 0.5, this.h * 0.5, Math.max(this.w, this.h) * 0.72);
        uv.addColorStop(0, "rgba(255, 255, 255, 0)");
        uv.addColorStop(1, "rgba(124, 96, 255, 0.045)");
        ctx.fillStyle = uv;
        ctx.fillRect(0, 0, this.w, this.h);
      }

      /* Active wave: Hexagonal quartz pillars emerge out of the seamless white floor with pale UV crevice light */
      drawEmergingPrism(ctx, c, lift, uvEnergy) {
        const r = this.hexR;
        const sy = this.sy;
        const alpha = Math.min(1, lift / 7.5);
        const topY = c.cy - lift;

        // Pale-violet UV light leaking from the opened crevice underneath
        this.drawHexOn(
          ctx,
          c.cx,
          c.cy + 1.5,
          r + 2.2,
          sy,
          `rgba(134, 102, 255, ${(uvEnergy * 0.34).toFixed(3)})`,
          null
        );

        // Extruded translucent crystal-glass side walls (fade in smoothly as pillar rises from flat white)
        const v = [];
        for (let p = 0; p < 4; p++) {
          const a = (Math.PI / 3) * p;
          v.push([c.cx + r * Math.cos(a), r * Math.sin(a) * sy]);
        }

        // Right-bottom cool-violet shadow wall
        ctx.beginPath();
        ctx.moveTo(v[0][0], topY + v[0][1]); ctx.lineTo(v[1][0], topY + v[1][1]);
        ctx.lineTo(v[1][0], c.cy + v[1][1]); ctx.lineTo(v[0][0], c.cy + v[0][1]);
        ctx.closePath();
        ctx.fillStyle = `rgba(128, 114, 198, ${(0.34 * alpha).toFixed(3)})`;
        ctx.fill();

        // Front-bottom frosted quartz wall
        ctx.beginPath();
        ctx.moveTo(v[1][0], topY + v[1][1]); ctx.lineTo(v[2][0], topY + v[2][1]);
        ctx.lineTo(v[2][0], c.cy + v[2][1]); ctx.lineTo(v[1][0], c.cy + v[1][1]);
        ctx.closePath();
        ctx.fillStyle = `rgba(196, 204, 232, ${(0.44 * alpha).toFixed(3)})`;
        ctx.fill();

        // Left-bottom specular ice wall
        ctx.beginPath();
        ctx.moveTo(v[2][0], topY + v[2][1]); ctx.lineTo(v[3][0], topY + v[3][1]);
        ctx.lineTo(v[3][0], c.cy + v[3][1]); ctx.lineTo(v[2][0], c.cy + v[2][1]);
        ctx.closePath();
        ctx.fillStyle = `rgba(228, 234, 248, ${(0.52 * alpha).toFixed(3)})`;
        ctx.fill();

        // Translucent luminous white top face with pale UV optical rim
        this.drawHexOn(
          ctx,
          c.cx,
          topY,
          r - 0.4,
          sy,
          `rgba(255, 255, 255, ${(0.84 + 0.14 * alpha).toFixed(3)})`,
          `rgba(146, 118, 255, ${(uvEnergy * 0.42).toFixed(3)})`,
          0.8
        );
      }

      blitStatic() {
        this.ctx.drawImage(this.staticCanvas, 0, 0, this.w, this.h);
      }

      triggerWave(x, y, strength = 15, uvBoost = 0.85) {
        this.ripples.push({
          x: typeof x === "number" ? x : this.w * 0.5,
          y: typeof y === "number" ? y : this.h * 0.5,
          t0: performance.now(),
          speed: 0.46,
          strength,
          uvBoost,
          maxLife: 1500
        });
        if (this.ripples.length > 5) this.ripples.shift();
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

        for (let i = 0; i < this.cells.length; i++) {
          const c = this.cells[i];
          let lift = 0;
          let uvEnergy = 0;
          for (let k = 0; k < this.ripples.length; k++) {
            const rp = this.ripples[k];
            const age = now - rp.t0;
            const radius = age * rp.speed;
            const dist = Math.hypot(c.cx - rp.x, c.cy - rp.y);
            const band = dist - radius;
            if (Math.abs(band) < 96) {
              const decay = Math.max(0, 1 - age / rp.maxLife);
              const env = Math.exp(-(band * band) / 1650) * decay;
              lift += env * (rp.strength * (0.72 + c.seed * 0.55));
              uvEnergy += env * rp.uvBoost;
            }
          }
          if (lift > 0.45) {
            this.drawEmergingPrism(this.ctx, c, lift, uvEnergy);
          }
        }

        this.rafId = requestAnimationFrame(ts => this.render(ts));
      }

      start() {
        this.blitStatic();
      }
    }
