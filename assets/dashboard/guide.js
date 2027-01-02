/* Interactive Architecture & Repo Guide renderer */

(function () {
  let selectedLayerId = "core";
  let selectedFlow = "research";
  let dirSearchQuery = "";

  function esc(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function copyCmd(idx) {
    const data = window.QUANT_GUIDE_DATA;
    if (!data || !data.commands[idx]) return;
    const text = data.commands[idx].code;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(
        () => window.showToast && window.showToast("已複製指令到剪貼簿！"),
        () => fallbackCopy(text)
      );
    } else {
      fallbackCopy(text);
    }
  }

  function fallbackCopy(text) {
    const ta = document.createElement("textarea");
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand("copy");
      if (window.showToast) window.showToast("已複製指令到剪貼簿！");
    } finally {
      document.body.removeChild(ta);
    }
  }

  function renderLayerDetail() {
    const data = window.QUANT_GUIDE_DATA;
    const detail = document.getElementById("guide-arch-detail");
    if (!data || !detail) return;
    const layer = data.archLayers.find(l => l.id === selectedLayerId) || data.archLayers[0];

    document.querySelectorAll(".arch-node").forEach(el => {
      el.classList.toggle("active", el.getAttribute("data-layer") === layer.id);
    });

    detail.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:0.5rem;flex-wrap:wrap;">
        <h3 style="margin:0;">${esc(layer.label)}</h3>
        <span class="badge badge-accent">${esc(layer.badge)}</span>
      </div>
      <div style="margin-top:0.35rem;font-size:0.82rem;color:#7dd3fc;"><code>${esc(layer.sub)}</code></div>
      <p style="margin:0.65rem 0 0.5rem 0;font-size:0.88rem;color:#e2e8f0;">${esc(layer.summary)}</p>
      <div class="finding-item finding-green" style="margin-top:0.65rem;">
        <div class="finding-title">💡 為什麼要這樣設計？</div>
        <div class="finding-meta">${esc(layer.why)}</div>
      </div>
      <div style="margin-top:0.65rem;">
        <div style="font-size:0.8rem;font-weight:700;color:#94a3b8;margin-bottom:0.35rem;">核心檔案入口</div>
        <ul>
          ${layer.files.map(f => `<li><code>${esc(f.split(" — ")[0])}</code> — ${esc(f.split(" — ").slice(1).join(" — "))}</li>`).join("")}
        </ul>
      </div>
      <div class="finding-item finding-yellow" style="margin-top:0.65rem;margin-bottom:0;">
        <div class="finding-title">🛡️ 本層硬性紅線</div>
        <div class="finding-meta">${esc(layer.rule)}</div>
      </div>
    `;
  }

  function renderLifecycle() {
    const data = window.QUANT_GUIDE_DATA;
    const box = document.getElementById("guide-flow-container");
    if (!data || !box) return;
    const flow = data.lifecycles[selectedFlow] || data.lifecycles.research;

    document.querySelectorAll("[data-flow-btn]").forEach(btn => {
      const isCur = btn.getAttribute("data-flow-btn") === selectedFlow;
      btn.className = isCur ? "sm" : "secondary sm";
    });

    box.innerHTML = `
      <div style="margin-bottom:0.75rem;">
        <h3 style="margin:0 0 0.2rem 0;">${esc(flow.title)}</h3>
        <div style="font-size:0.83rem;color:var(--muted);">${esc(flow.subtitle)}</div>
      </div>
      <div class="flow-steps">
        ${flow.steps.map((s, idx) => `
          <div class="flow-step">
            <div style="display:flex;align-items:center;margin-bottom:0.4rem;">
              <span class="flow-step-num">${idx + 1}</span>
              <strong style="font-size:0.88rem;">${esc(s.title.replace(/^\d+\.\s*/, ""))}</strong>
            </div>
            <div style="font-size:0.74rem;color:#7dd3fc;margin-bottom:0.35rem;"><code>${esc(s.where)}</code></div>
            <div style="font-size:0.82rem;color:var(--text-soft);">${esc(s.desc)}</div>
          </div>
        `).join("")}
      </div>
    `;
  }

  function renderDirectoryCards() {
    const data = window.QUANT_GUIDE_DATA;
    const grid = document.getElementById("guide-dir-grid");
    if (!data || !grid) return;
    const q = dirSearchQuery.trim().toLowerCase();
    const filtered = data.directories.filter(d => {
      if (!q) return true;
      return (
        d.path.toLowerCase().includes(q) ||
        d.tag.toLowerCase().includes(q) ||
        d.role.toLowerCase().includes(q) ||
        d.desc.toLowerCase().includes(q)
      );
    });
    if (!filtered.length) {
      grid.innerHTML = `<div style="color:var(--muted);font-size:0.85rem;">找不到符合「${esc(dirSearchQuery)}」的目錄模組。</div>`;
      return;
    }
    grid.innerHTML = filtered.map(d => `
      <div class="dir-card">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:0.4rem;">
          <code style="font-size:0.9rem;font-weight:700;">${esc(d.path)}</code>
          <span class="badge badge-accent">${esc(d.tag)}</span>
        </div>
        <div style="font-weight:700;font-size:0.87rem;margin-top:0.35rem;color:var(--text);">${esc(d.role)}</div>
        <div style="font-size:0.81rem;color:var(--muted);margin-top:0.25rem;">${esc(d.desc)}</div>
      </div>
    `).join("");
  }

  function renderLakehouseSummary(lh) {
    const wrap = document.getElementById("guide-lakehouse-summary");
    if (!wrap) return;
    if (!lh || !lh.available || !(lh.datasets || []).length) {
      wrap.innerHTML = `<div style="color:var(--muted);font-size:0.83rem;">目前快照未包含本地 Lakehouse 目錄統計（可於家中桌機執行 <code>uv run python scripts/manage_data.py status</code> 檢視即時資料覆蓋範圍）。</div>`;
      return;
    }
    wrap.innerHTML = `
      <div style="display:flex;flex-wrap:wrap;gap:0.6rem;margin-bottom:0.65rem;">
        <span class="badge badge-ok">資料集：${lh.datasets.length} 類</span>
        <span class="badge badge-accent">分區檔：${Number(lh.total_partitions || 0).toLocaleString()} 個</span>
        <span class="badge badge-violet">總筆數：${Number(lh.total_rows || 0).toLocaleString()} 筆</span>
      </div>
      <div style="overflow-x:auto;">
        <table>
          <thead>
            <tr><th>資料集 (dataset_id)</th><th>標的數 / 清單</th><th>週期</th><th>分區</th><th>筆數</th><th>資料起迄 (UTC)</th></tr>
          </thead>
          <tbody>
            ${lh.datasets.map(ds => `
              <tr>
                <td><code>${esc(ds.dataset_id)}</code></td>
                <td>${esc((ds.entities || []).slice(0, 5).join(", "))}${(ds.entities || []).length > 5 ? ` (+${ds.entities.length - 5})` : ""}</td>
                <td>${esc((ds.timeframes || []).join(", "))}</td>
                <td>${ds.partitions}</td>
                <td>${Number(ds.rows || 0).toLocaleString()}</td>
                <td>${esc(String(ds.min_ts_utc || "—").slice(0, 10))} ~ ${esc(String(ds.max_ts_utc || "—").slice(0, 10))}</td>
              </tr>
            `).join("")}
          </tbody>
        </table>
      </div>
    `;
  }

  function renderGuidePage(lakehouseSummary) {
    const root = document.getElementById("guide-page-root");
    const data = window.QUANT_GUIDE_DATA;
    if (!root || !data) return;

    root.innerHTML = `
      <div class="guide-hero">
        <h2>🧭 30 秒看懂 Quant Agent Platform：這個專案在做什麼？</h2>
        <p>這是一個把「<strong>100% 純程式碼量化交易核心（零 AI 幻覺）</strong>」與「<strong>帶安全護欄的 AI Agent 底座</strong>」嚴格分離的個人量化平台。</p>
        <p style="color:#bfdbfe;font-size:0.84rem;">
          一句話理解分工：<strong><code>core/</code> 負責數據、算訊號、做回測、算口數與對帳</strong>；<strong><code>harness/ + agents/</code> 負責查情報、做正反風控覆核（只能否決不能開倉）與盤後復盤</strong>；<strong><code>interfaces/</code> 則讓你用本網頁和手機 Telegram 安心掌控全局</strong>。
        </p>
      </div>

      <!-- 1. Interactive Layered Architecture SVG -->
      <div class="card" style="margin-top:1rem;">
        <h2>
          <span>1. 互動式系統五層架構圖（點擊任一區塊查看白話解說與核心檔案）</span>
          <span class="badge badge-accent">Interactive Blueprint</span>
        </h2>
        <div class="arch-split">
          <div class="arch-svg-box">
            <svg viewBox="0 0 680 410" width="100%" style="display:block;min-width:480px;">
              <defs>
                <marker id="arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="#64748b" />
                </marker>
              </defs>

              <!-- Layer 1: Interfaces -->
              <g class="arch-node" data-layer="interfaces" onclick="window.GuideUI.selectLayer('interfaces')">
                <rect x="20" y="14" width="640" height="62" rx="11" fill="#0c2d48" stroke="#0284c7" stroke-width="1.6" />
                <text x="40" y="40" fill="#f8fafc" font-size="14" font-weight="700">① 外部互動與排程層 · interfaces/ &amp; scripts/</text>
                <text x="40" y="60" fill="#93c5fd" font-size="11.5">雙模式戰情儀表板（GitHub Pages ⇄ :8080）｜ Telegram 手機審批與 /kill ｜ 24/7 排程與死人開關</text>
              </g>

              <line x1="200" y1="76" x2="200" y2="104" stroke="#64748b" stroke-width="1.8" marker-end="url(#arrow)" />
              <line x1="480" y1="76" x2="480" y2="104" stroke="#64748b" stroke-width="1.8" marker-end="url(#arrow)" />

              <!-- Layer 2: Harness & Agents -->
              <g class="arch-node" data-layer="harness" onclick="window.GuideUI.selectLayer('harness')">
                <rect x="20" y="106" width="375" height="72" rx="11" fill="#23163b" stroke="#8b5cf6" stroke-width="1.6" />
                <text x="38" y="133" fill="#f8fafc" font-size="13.5" font-weight="700">② AI 安全底座與子代理 · harness/ &amp; agents/</text>
                <text x="38" y="152" fill="#ddd6fe" font-size="11">PolicyGateway · 四級 Kill Switch · HITL 審批</text>
                <text x="38" y="168" fill="#c4b5fd" font-size="11">RiskAuditor 有界否決 · 預算超標自動降級 Ollama</text>
              </g>

              <!-- Layer 3: MCP Firewall -->
              <g class="arch-node" data-layer="mcp" onclick="window.GuideUI.selectLayer('mcp')">
                <rect x="415" y="106" width="245" height="72" rx="11" fill="#32200b" stroke="#f59e0b" stroke-width="1.6" />
                <text x="433" y="133" fill="#f8fafc" font-size="13.5" font-weight="700">③ 受限工具防火牆 · mcp_servers/</text>
                <text x="433" y="152" fill="#fde68a" font-size="11">Tier 0/1/2 權限分級 · DuckDB 沙盒</text>
                <text x="433" y="168" fill="#fcd34d" font-size="11">徹底移除 leverage / position_size</text>
              </g>

              <line x1="395" y1="142" x2="413" y2="142" stroke="#94a3b8" stroke-width="1.8" marker-end="url(#arrow)" />
              <line x1="538" y1="178" x2="538" y2="210" stroke="#64748b" stroke-width="1.8" marker-end="url(#arrow)" />
              <line x1="200" y1="178" x2="200" y2="210" stroke="#64748b" stroke-width="1.8" marker-end="url(#arrow)" />

              <!-- Layer 4: Deterministic Core -->
              <g class="arch-node" data-layer="core" onclick="window.GuideUI.selectLayer('core')">
                <rect x="20" y="212" width="640" height="84" rx="11" fill="#082f24" stroke="#10b981" stroke-width="2" />
                <text x="40" y="239" fill="#f8fafc" font-size="14" font-weight="700">④ 100% 純確定性量化核心 · core/（CI AST 掃描保證 0 LLM 匯入）</text>
                <text x="40" y="260" fill="#a7f3d0" font-size="11.5">MarketDataHub 本地數據湖 ｜ 零未來函數指標庫 ｜ 多策略外掛 ｜ Next-Bar Open 防偷看回測</text>
                <text x="40" y="280" fill="#6ee7b7" font-size="11.5">兩階段想法驗證漏斗 (BH-FDR) ｜ RiskManager 機械算口數 ｜ 連敗冷卻 ｜ 先對帳再下單</text>
              </g>

              <line x1="340" y1="296" x2="340" y2="324" stroke="#64748b" stroke-width="1.8" marker-end="url(#arrow)" />

              <!-- Layer 5: Config & Data -->
              <g class="arch-node" data-layer="config_data" onclick="window.GuideUI.selectLayer('config_data')">
                <rect x="20" y="326" width="640" height="68" rx="11" fill="#172033" stroke="#64748b" stroke-width="1.6" />
                <text x="40" y="352" fill="#f8fafc" font-size="13.5" font-weight="700">⑤ 單一真相設定檔與資料資產 · config/ · data/lakehouse/ · ml/ · skills/</text>
                <text x="40" y="374" fill="#cbd5e1" font-size="11.5">mandate.yaml 風控憲法 ｜ strategies/*.yaml 策略參數 ｜ datasets.yaml 9 大資料源 ｜ 選用 Kronos ML</text>
              </g>
            </svg>
          </div>
          <div class="arch-detail-box" id="guide-arch-detail"></div>
        </div>
      </div>

      <!-- 2. Two Core Operating Lifecycles -->
      <div class="card" style="margin-top:1rem;">
        <h2>
          <span>2. 系統實際怎麼運行？（兩大核心生命週期）</span>
          <div class="flow-tabs" style="margin:0;">
            <button data-flow-btn="research" class="sm" onclick="window.GuideUI.selectFlow('research')">🧪 流程 A：研究與回測流程</button>
            <button data-flow-btn="runtime" class="secondary sm" onclick="window.GuideUI.selectFlow('runtime')">⚙️ 流程 B：24/7 自動交易與風控閉環</button>
          </div>
        </h2>
        <div id="guide-flow-container"></div>
      </div>

      <!-- 3. Safety Contracts + 4-Node Topology + Kill Switch -->
      <div class="grid-2">
        <div class="card">
          <h2>3. 保護資金的四條硬性安全契約</h2>
          <div style="display:grid;gap:0.65rem;">
            ${data.safetyContracts.map(c => `
              <div class="card-sub">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:0.5rem;">
                  <strong style="font-size:0.9rem;">${esc(c.title)}</strong>
                  <span class="badge badge-${c.tone}">${esc(c.badge)}</span>
                </div>
                <div style="font-size:0.82rem;color:var(--text-soft);margin-top:0.3rem;">${esc(c.desc)}</div>
              </div>
            `).join("")}
          </div>
        </div>

        <div class="card">
          <h2>4. 四節點硬體拓撲 ＆ 四級緊急停止開關 (Kill Switch)</h2>
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:0.6rem;">
            ${data.topologyNodes.map(n => `
              <div class="card-sub">
                <div style="font-weight:700;font-size:0.86rem;color:#7dd3fc;">${esc(n.title)}</div>
                <div style="font-size:0.75rem;color:#fcd34d;margin:0.15rem 0 0.3rem 0;">${esc(n.role)}</div>
                <div style="font-size:0.79rem;color:var(--text-soft);">${esc(n.desc)}</div>
              </div>
            `).join("")}
          </div>
          <div style="margin-top:0.85rem;border-top:1px solid var(--border);padding-top:0.75rem;">
            <div style="font-size:0.82rem;font-weight:700;color:var(--muted);margin-bottom:0.45rem;">免重啟四級急停（Telegram 傳 /kill 1~4 秒生效）</div>
            <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:0.5rem;">
              ${data.killSwitchLevels.map(k => `
                <div style="background:var(--surface-3);border:1px solid var(--border);border-radius:8px;padding:0.55rem 0.65rem;">
                  <span class="badge badge-err" style="font-size:0.7rem;">${esc(k.level)}</span>
                  <div style="font-weight:700;font-size:0.81rem;margin-top:0.28rem;">${esc(k.title)}</div>
                  <div style="font-size:0.74rem;color:var(--muted);margin-top:0.15rem;">${esc(k.desc)}</div>
                </div>
              `).join("")}
            </div>
          </div>
        </div>
      </div>

      <!-- 4. Searchable Directory Map -->
      <div class="card" style="margin-top:1rem;">
        <h2>
          <span>5. Repo 完整目錄地圖（找不到程式碼放哪裡？直接搜尋）</span>
          <input type="search" id="guide-dir-search" placeholder="搜尋關鍵字：回測、風控、數據湖、telegram、kronos..."
                 style="min-width:260px;" oninput="window.GuideUI.filterDirs(this.value)" />
        </h2>
        <div class="dir-grid" id="guide-dir-grid"></div>
      </div>

      <!-- 5. Copyable Daily Commands SOP -->
      <div class="card" style="margin-top:1rem;">
        <h2>
          <span>6. 日常使用手冊與常用指令速查表（免背指令，點一下即複製）</span>
          <span class="badge badge-ok">PowerShell / uv</span>
        </h2>
        <div class="grid-2" style="margin-top:0.25rem;">
          ${data.commands.map((cmd, idx) => `
            <div class="cmd-card">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:0.5rem;">
                <strong style="font-size:0.9rem;">${esc(cmd.title)}</strong>
                <div style="display:flex;gap:0.4rem;align-items:center;">
                  <span class="badge badge-accent">${esc(cmd.category)}</span>
                  <button class="secondary sm" onclick="window.GuideUI.copyCmd(${idx})">📋 複製</button>
                </div>
              </div>
              <div style="font-size:0.8rem;color:var(--muted);margin-top:0.25rem;">${esc(cmd.desc)}</div>
              <div class="cmd-code-wrap">${esc(cmd.code)}</div>
            </div>
          `).join("")}
        </div>
      </div>

      <!-- 6. Lakehouse Data Coverage + Phase 0-4 Roadmap -->
      <div class="card" style="margin-top:1rem;">
        <h2>7. 本地量化數據湖（MarketDataHub）涵蓋快照</h2>
        <div id="guide-lakehouse-summary"></div>
      </div>

      <div class="card" style="margin-top:1rem;">
        <h2>8. 專案開發進度與實盤上線閘門路線圖（Phase 0 → Phase 4）</h2>
        <div class="roadmap-grid">
          ${data.roadmap.map(r => `
            <div class="roadmap-card ${r.status}">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:0.5rem;">
                <strong style="font-size:0.92rem;">${esc(r.phase)}</strong>
                <span class="badge ${r.status === "done" ? "badge-ok" : (r.status === "next" ? "badge-warn" : "badge-violet")}">${esc(r.badge)}</span>
              </div>
              <div style="font-weight:700;font-size:0.86rem;margin:0.4rem 0 0.45rem 0;color:#e2e8f0;">${esc(r.title)}</div>
              <ul>
                ${r.items.map(it => `<li style="font-size:0.8rem;">${esc(it)}</li>`).join("")}
              </ul>
            </div>
          `).join("")}
        </div>
      </div>
    `;

    renderLayerDetail();
    renderLifecycle();
    renderDirectoryCards();
    renderLakehouseSummary(lakehouseSummary);
  }

  window.GuideUI = {
    render: renderGuidePage,
    selectLayer(id) {
      selectedLayerId = id;
      renderLayerDetail();
    },
    selectFlow(flowKey) {
      selectedFlow = flowKey;
      renderLifecycle();
    },
    filterDirs(q) {
      dirSearchQuery = q || "";
      renderDirectoryCards();
    },
    copyCmd,
    updateLakehouse: renderLakehouseSummary
  };
})();
