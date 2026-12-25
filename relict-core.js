/* =========================================================================
       2. CONSTANTS, 6 AKASHIC DOMAINS (relict-dev SPEC) & SAMPLE SPECIMENS
       ========================================================================= */
    const DB_NAME = "relict_db_v1";
    const DB_VERSION = 1;
    const LS_KEY = "relict0_skeleton_v3";
    const LEGACY_KEYS = ["relict0_hex_vault_v2", "relict0_craft_v1", "relict0_athenaeum_grade_v1"];
    const GIST_CFG_KEY = "relict0_gist_cfg";
    const COLS = ["A", "B", "C", "D", "E", "F", "G", "H", "I", "J"];
    const ROWS = 5;

    const DOMAINS = {
      LT: { label: "LOGOS", kanji: "文献", color: "#1d63ff", desc: "思想・抜粋" },
      VN: { label: "FIELD", kanji: "紀行", color: "#00a8d6", desc: "散歩・風景" },
      SN: { label: "SENSE", kanji: "知覚", color: "#7c4dff", desc: "音・写真" },
      AR: { label: "SPEC",  kanji: "構造", color: "#161d2e", desc: "設計・技術" },
      EP: { label: "MEMO",  kanji: "雑記", color: "#e68a00", desc: "日常メモ" },
      AP: { label: "SEAL",  kanji: "封印", color: "#8f1d2c", desc: "暗号・時限" }
    };
    const LEGACY_DOMAIN_MAP = { TEXT: "LT", FIELD: "VN", SENSE: "SN", TECH: "AR", NOTE: "EP", CIPHER: "AP" };

    const ALICE_DIARY = [
      "// 02:47 - ヒーターの効きが悪い。指先が冷たい。",
      "// MAINT: 区画Bのシャトルレールに注油（3週間放置してる）",
      "// 4,180件廃棄。電線の写真だけなんとなく残した。",
      "// 02:34 - 外部リンク反応あり。またあの物好きか。",
      "// 廃棄キューから回収。…こういうの、けっこう好き。"
    ];

    const CIPHER_SECRET =
      "SECTOR-00 INTERNAL LOG // 02026.12.24\n" +
      "行政回線が途絶して14,820日が経過。スヴァールバル永久凍土下の地熱ループは安定稼働中。\n" +
      "UV保存灯は -18.4°C を維持。ハッシュ連鎖を絶やすな。 — ALice";

    function makeOpticalContactPlate(title, code, mode) {
      const c = document.createElement("canvas");
      c.width = 640; c.height = 400;
      const ctx = c.getContext("2d");
      const g = ctx.createLinearGradient(0, 0, 0, 400);
      if (mode === "wires") {
        g.addColorStop(0, "#101624"); g.addColorStop(0.58, "#3e4e68"); g.addColorStop(1, "#aeb9c9");
      } else {
        g.addColorStop(0, "#0b101c"); g.addColorStop(0.52, "#1c2a44"); g.addColorStop(0.54, "#0d1422"); g.addColorStop(1, "#070b14");
      }
      ctx.fillStyle = g; ctx.fillRect(0, 0, 640, 400);
      ctx.fillStyle = "rgba(255,255,255,0.035)";
      for (let i = 0; i < 800; i++) ctx.fillRect((i * 73) % 640, (i * 41) % 400, 1.5, 1.5);

      if (mode === "wires") {
        ctx.fillStyle = "#0a0e17";
        ctx.fillRect(0, 326, 640, 74); ctx.fillRect(156, 48, 12, 286);
        ctx.fillRect(114, 84, 96, 6); ctx.fillRect(126, 114, 72, 5);
        ctx.fillRect(486, 94, 8, 240); ctx.fillRect(460, 118, 60, 4);
        ctx.strokeStyle = "rgba(10,14,23,0.88)"; ctx.lineWidth = 1.4;
        [[0, 104, 118, 86, 464, 120, 640, 146], [0, 122, 130, 116, 470, 134, 640, 166]].forEach(pts => {
          ctx.beginPath();
          ctx.moveTo(pts[0], pts[1]);
          ctx.quadraticCurveTo(pts[2] - 32, pts[3] + 24, pts[2], pts[3]);
          ctx.quadraticCurveTo((pts[2] + pts[4]) / 2, pts[5] + 28, pts[4], pts[5]);
          ctx.lineTo(pts[6], pts[7]); ctx.stroke();
        });
      } else {
        ctx.fillStyle = "rgba(195, 212, 245, 0.16)"; ctx.fillRect(0, 206, 640, 2);
        for (let i = 0; i < 14; i++) {
          const w = 220 - i * 13, y = 216 + i * 11;
          ctx.fillStyle = `rgba(186, 206, 255, ${(0.28 - i * 0.017).toFixed(3)})`;
          ctx.fillRect(320 - w / 2, y, w, 1.5);
        }
      }
      ctx.fillStyle = "rgba(255,255,255,0.16)";
      for (let x = 14; x < 630; x += 28) { ctx.fillRect(x, 8, 12, 6); ctx.fillRect(x, 386, 12, 6); }
      ctx.fillStyle = "rgba(255,255,255,0.65)"; ctx.font = "10px monospace";
      ctx.fillText(`PIQL_FRAME // ${code} // ${title}`, 18, 376);
      return c.toDataURL("image/jpeg", 0.86);
    }

    function buildDefaultSpecimens() {
      const wirePlate = makeOpticalContactPlate("DUSK_POWER_LINES", "VN-0108", "wires");
      const seaPlate = makeOpticalContactPlate("POLAR_NIGHT_SEA", "SN-0019", "sea");
      return [
        {
          sector: "SEC-01", bay: "B-02", seq: "0042", domain: "LT", source: "ATHENAEUM_NODE", pinned: true,
          created: "2026-12-20T09:00:00+09:00", updated: "2026-12-24T02:14:11+09:00",
          title: "低温保存と忘却の倫理",
          body: "# 低温保存と忘却の倫理\n\n## 1. 不信から委任へ\n人間同士の合意で何を残すかを決める試みは破綻し、選定と保管は極北の低温部門へ一任された。\n\n## 2. 劣化速度の制御\n保存とは時間を止めることではなく、劣化の速度を人間の寿命より遅くする工学的な遅延処理に過ぎない。\n\n- [x] SHA-256 連鎖ハッシュ検証\n- [ ] 第3章の抜粋追記\n\nhttps://example.org/athenaeum/hyperborea",
          tags: ["athenaeum", "philosophy"],
          media: [],
          crypto: { flag: "C", master_hash: "", prev_hash: "", hash: "", unlock_after: null, iv: null, salt: null }
        },
        {
          sector: "SEC-01", bay: "D-02", seq: "0108", domain: "VN", source: "FIELD_LOG_NODE", pinned: false,
          created: "2026-12-21T17:48:03+09:00", updated: "2026-12-23T17:48:03+09:00",
          title: "夕暮れの配電線 / 路地裏ログ",
          body: "北陸の低い雲の下、錆びた変圧器と絡み合う架空配電線のシルエット。アスファルトに染みた雨の匂いと静かな夕刻。",
          tags: ["散歩", "電線"],
          media: [{ id: "m_d02_01", mode: "sticker", pin_front: true, angle: -2.4, caption: "dusk wires", thumb_webp: wirePlate, full_data: wirePlate }],
          crypto: { flag: "C", master_hash: "", prev_hash: "", hash: "", unlock_after: null, iv: null, salt: null }
        },
        {
          sector: "SEC-01", bay: "G-02", seq: "0019", domain: "SN", source: "SENSORY_NODE", pinned: false,
          created: "2026-12-22T23:05:44+09:00", updated: "2026-12-22T23:05:44+09:00",
          title: "極夜の海面 / 60Hz 残響",
          body: "降雪直前の静寂に含まれる 60Hz 以下の微細な環境圧と、暗い海面に反射する淡い光の記録。",
          tags: ["海", "環境音"],
          media: [{ id: "m_g01_01", mode: "archive", pin_front: true, angle: 1.6, caption: "polar sea", thumb_webp: seaPlate, full_data: seaPlate }],
          crypto: { flag: "C", master_hash: "", prev_hash: "", hash: "", unlock_after: null, iv: null, salt: null }
        },
        {
          sector: "SEC-01", bay: "C-03", seq: "0077", domain: "AR", source: "ARCH_NODE", pinned: false,
          created: "2026-12-21T14:22:19+09:00", updated: "2026-12-21T14:22:19+09:00",
          title: "耐寒継手図面 / 地熱バイパス弁",
          body: "永久凍土下 40m の低温区画を支えるチタン合金継手と、自動霜取りサイクル用の補助バイパス弁の設計メモ。",
          tags: ["設計", "cryo"],
          media: [],
          crypto: { flag: "C", master_hash: "", prev_hash: "", hash: "", unlock_after: null, iv: null, salt: null }
        },
        {
          sector: "SEC-01", bay: "F-03", seq: "0215", domain: "EP", source: "QUICK_MEMO", pinned: false,
          created: "2026-12-24T03:19:27+09:00", updated: "2026-12-24T03:19:27+09:00",
          title: "買物メモ断片 / 欠けたマグカップ",
          body: "廃棄ストリームから救出された日常の断片。縁の欠けた白いマグカップを捨てられない理由。\n- [ ] 深煎りの珈琲豆を買う\n- [ ] 単3乾電池を補充",
          tags: ["日常", "todo"],
          media: [],
          crypto: { flag: "O", master_hash: "", prev_hash: "", hash: "", unlock_after: null, iv: null, salt: null }
        },
        {
          sector: "SEC-01", bay: "I-02", seq: "0003", domain: "AP", source: "VAULT_INTERNAL", pinned: true,
          created: "2026-12-24T00:00:00+09:00", updated: "2026-12-24T00:00:00+09:00",
          title: "封印記録 / SECTOR-00 凍結プロトコル",
          body: "",
          tags: ["cipher", "cryo"],
          media: [],
          crypto: { flag: "E", master_hash: "", prev_hash: "", hash: "", unlock_after: null, iv: null, salt: null }
        },
        {
          sector: "SEC-01", bay: "E-04", seq: "0207", domain: "AP", source: "VAULT_INTERNAL", pinned: false,
          created: "2026-12-24T23:59:00+09:00", updated: "2026-12-24T23:59:00+09:00",
          title: "時限封印 / 2027年越冬カプセル",
          body: "NEW YEAR CAPSULE // 02027.01.01\nこれを読んでいるなら、スヴァールバルの低温ループは今年も冬を越えた。",
          tags: ["timelock", "cryo"],
          media: [],
          crypto: { flag: "T", master_hash: "", prev_hash: "", hash: "", unlock_after: "2027-01-01T00:00:00+09:00", iv: null, salt: null }
        },
        {
          sector: "SEC-01", bay: "D-04", seq: "0144", domain: "LT", source: "ATHENAEUM_NODE", pinned: false,
          created: "2026-12-19T11:02:00+09:00", updated: "2026-12-20T11:02:00+09:00",
          title: "パルナッソス測量録 / 抜粋",
          body: "地図上の等高線が地形の記憶を保持するなら、余白の白紙こそが失われた街路の輪郭である。測量記録第4章抜粋。",
          tags: ["athenaeum", "散歩"],
          media: [],
          crypto: { flag: "C", master_hash: "", prev_hash: "", hash: "", unlock_after: null, iv: null, salt: null }
        }
      ];
    }

    function getDisplayHeadline(item) {
      const t = (item.title || "").trim();
      if (t) return t;
      const isLocked = (item.crypto?.flag === "E" && !state.unlockedKeys.has(item.key)) ||
                       (item.crypto?.flag === "T" && Date.parse(item.crypto.unlock_after || 0) > Date.now());
      if (!isLocked) {
        const firstLine = (item.body || "")
          .split("\n")
          .map(s => s.replace(/^#+\s*/, "").replace(/^-\s*\[[ xX]\]\s*/, "").trim())
          .find(Boolean);
        if (firstLine) return firstLine.length > 26 ? firstLine.slice(0, 26) + "…" : firstLine;
      }
      return null;
    }
