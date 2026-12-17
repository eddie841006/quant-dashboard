/* Unified Dual-Mode Dashboard Controller (Static GitHub Pages Snapshot <-> Live Local FastAPI) */

(function () {
  const cfg = window.__DASHBOARD_CONFIG__ || { staticMode: false, snapshotUrl: "./data/snapshot.json" };
  const isStatic = Boolean(cfg.staticMode);

  let snapshotCache = null;
  let overviewCache = null;
  let currentData = null;
  let equityChartObj = null;
  let sensitivityChartObj = null;
  let yearlyChartObj = null;
  let klineChartObj = null;
  let klineSubChartObj = null;
  let researchChartObj = null;

  function esc(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function showToast(msg) {
    const el = document.getElementById("toast");
    if (!el) return;
    el.textContent = msg;
    el.style.display = "block";
    clearTimeout(window._toastTimer);
    window._toastTimer = setTimeout(() => { el.style.display = "none"; }, 4500);
  }
  window.showToast = showToast;

  /* ---------- Tab Navigation with URL Hash ---------- */
  function switchTab(tabId, pushHash = true) {
    const valid = ["strategies", "research", "guide", "controls"];
    const target = valid.includes(tabId) ? tabId : "strategies";
    document.querySelectorAll(".nav-tab").forEach(btn => {
      btn.classList.toggle("active", btn.getAttribute("data-tab") === target);
    });
    document.querySelectorAll(".tab-panel").forEach(panel => {
      panel.classList.toggle("active", panel.id === "panel-" + target);
    });
    if (pushHash && window.location.hash !== "#" + target) {
      history.replaceState(null, "", "#" + target);
    }
    if (target === "strategies" && klineChartObj) {
      setTimeout(() => {
        const c = document.getElementById("klineChart");
        const sc = document.getElementById("klineSubChart");
        if (c && klineChartObj) klineChartObj.applyOptions({ width: c.clientWidth || 560 });
        if (sc && klineSubChartObj) klineSubChartObj.applyOptions({ width: sc.clientWidth || 560 });
      }, 60);
    }
  }
  window.switchTab = switchTab;

  /* ---------- Lightweight Safe Markdown Renderer (Zero External CDN) ---------- */
  function renderInlineMd(line) {
    return esc(line)
      .replace(/`([^`]+)`/g, "<code>$1</code>")
      .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
      .replace(/\*([^*]+)\*/g, "<em>$1</em>");
  }

  function renderMarkdownHtml(mdText) {
    const lines = String(mdText || "").replace(/\r\n/g, "\n").split("\n");
    const out = [];
    let inCode = false;
    let codeBuf = [];
    let inList = false;
    let tableRows = [];

    const flushList = () => {
      if (inList) { out.push("</ul>"); inList = false; }
    };
    const flushTable = () => {
      if (!tableRows.length) return;
      const rows = tableRows.filter(r => !/^\|?[\s:-]+\|/.test(r.trim()));
      if (rows.length) {
        const parseRow = r => r.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map(c => c.trim());
        const head = parseRow(rows[0]);
        const body = rows.slice(1).map(parseRow);
        out.push(
          `<div style="overflow-x:auto;"><table><thead><tr>${head.map(c => `<th>${renderInlineMd(c)}</th>`).join("")}</tr></thead>` +
          `<tbody>${body.map(r => `<tr>${r.map(c => `<td>${renderInlineMd(c)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`
        );
      }
      tableRows = [];
    };

    for (const rawLine of lines) {
      if (rawLine.trim().startsWith("```")) {
        flushList(); flushTable();
        if (inCode) {
          out.push(`<pre><code>${esc(codeBuf.join("\n"))}</code></pre>`);
          codeBuf = []; inCode = false;
        } else {
          inCode = true;
        }
        continue;
      }
      if (inCode) { codeBuf.push(rawLine); continue; }

      if (rawLine.trim().startsWith("|") && rawLine.includes("|")) {
        flushList();
        tableRows.push(rawLine);
        continue;
      } else {
        flushTable();
      }

      const trimmed = rawLine.trim();
      if (!trimmed) { flushList(); continue; }
      if (/^---+$/.test(trimmed)) { flushList(); out.push("<hr style='border-color:var(--border);'/>"); continue; }

      const hMatch = trimmed.match(/^(#{1,4})\s+(.*)$/);
      if (hMatch) {
        flushList();
        const lvl = hMatch[1].length;
        out.push(`<h${lvl}>${renderInlineMd(hMatch[2])}</h${lvl}>`);
        continue;
      }
      if (trimmed.startsWith("> ")) {
        flushList();
        out.push(`<blockquote>${renderInlineMd(trimmed.slice(2))}</blockquote>`);
        continue;
      }
      const liMatch = trimmed.match(/^[-*]\s+(.*)$/);
      if (liMatch) {
        if (!inList) { out.push("<ul>"); inList = true; }
        out.push(`<li>${renderInlineMd(liMatch[1])}</li>`);
        continue;
      }
      flushList();
      out.push(`<p style="margin:0.35rem 0;">${renderInlineMd(trimmed)}</p>`);
    }
    flushList();
    flushTable();
    return out.join("\n");
  }

  /* ---------- Snapshot & API Loaders ---------- */
  async function ensureSnapshotLoaded() {
    if (!isStatic) return null;
    if (snapshotCache) return snapshotCache;
    const resp = await fetch(cfg.snapshotUrl || "./data/snapshot.json", { cache: "no-store" });
    if (!resp.ok) throw new Error("無法載入靜態快照 snapshot.json (HTTP " + resp.status + ")");
    snapshotCache = await resp.json();
    return snapshotCache;
  }

  async function loadOverviewData() {
    if (isStatic) {
      const snap = await ensureSnapshotLoaded();
      overviewCache = {
        strategies: snap.strategies || [],
        research_studies: snap.research_studies || [],
        reports: snap.reports || [],
        lakehouse_summary: snap.lakehouse_summary || null,
        meta: snap.meta || {}
      };
    } else {
      try {
        const resp = await fetch("/api/overview");
        if (resp.ok) {
          overviewCache = await resp.json();
        }
      } catch (_err) {
        overviewCache = null;
      }
    }
    if (overviewCache) {
      renderStrategyComparisonTable(overviewCache.strategies || []);
      renderResearchTab(overviewCache.research_studies || [], overviewCache.reports || []);
      if (window.GuideUI && overviewCache.lakehouse_summary) {
        window.GuideUI.updateLakehouse(overviewCache.lakehouse_summary);
      }
    }
  }

  /* ---------- Strategy Comparison Matrix ---------- */
  function renderStrategyComparisonTable(strategies) {
    const tbody = document.getElementById("strategy-comparison-body");
    if (!tbody) return;
    if (!strategies.length) {
      tbody.innerHTML = `<tr><td colspan="11" style="color:var(--muted);">尚無已註冊策略</td></tr>`;
      return;
    }
    const sel = document.getElementById("ws-strategy-select");
    const activeSid = sel ? sel.value : strategies[0].strategy_id;

    tbody.innerHTML = strategies.map(s => {
      const m2 = s.headline_2x || {};
      const hasData = s.has_market_data !== false && (m2.total_trades || 0) > 0;
      const light = s.health_light || (hasData ? "YELLOW" : "NO_DATA");
      const lightCls = light === "GREEN" ? "badge-ok" : (light === "RED" ? "badge-err" : "badge-warn");
      const plateau = s.plateau_total ? `${s.plateau_passed || 0}/${s.plateau_total}` : "—";
      const enabledBadge = s.enabled
        ? `<span class="badge badge-ok">ENABLED</span>`
        : `<span class="badge badge-warn">STAGED</span>`;

      return `
        <tr class="clickable-row ${s.strategy_id === activeSid ? "selected-row" : ""}"
            onclick="selectStrategy('${esc(s.strategy_id)}')">
          <td>
            <strong>${esc(s.strategy_id)}</strong>
            <div style="font-size:0.74rem;color:var(--muted);">${esc(s.plugin_type)}</div>
          </td>
          <td><code>${esc(s.symbol)}</code> · ${esc(s.timeframe)}</td>
          <td>${enabledBadge} <span class="badge badge-accent">${esc(String(s.effective_mode || "paper").toUpperCase())}</span></td>
          <td><span class="badge ${lightCls}">${esc(light)}</span></td>
          <td>${hasData ? Number(m2.total_trades || 0) : "—"}</td>
          <td style="color:${Number(m2.annualized_sharpe || 0) >= 0.8 ? "#34d399" : "var(--text)"};font-weight:700;">
            ${hasData ? Number(m2.annualized_sharpe || 0).toFixed(3) : "無快取"}
          </td>
          <td>${hasData ? Number(m2.profit_factor || 0).toFixed(2) : "—"}</td>
          <td>${hasData ? Number(m2.net_return_pct || 0).toFixed(2) + "%" : "—"}</td>
          <td>${hasData ? Number(m2.max_drawdown_pct || 0).toFixed(2) + "%" : "—"}</td>
          <td>${hasData ? ((Number(m2.win_rate || 0) * 100).toFixed(1) + "%") : "—"}</td>
          <td><span class="badge ${s.plateau_total && s.plateau_passed === s.plateau_total ? "badge-ok" : "badge-accent"}">${plateau}</span></td>
        </tr>
      `;
    }).join("");
  }

  /* ---------- Research Validation Lab & Rich Markdown Reader ---------- */
  function renderResearchTab(studies, reports) {
    const studiesWrap = document.getElementById("research-studies-root");
    if (studiesWrap) {
      if (!studies.length) {
        studiesWrap.innerHTML = `<div class="card"><div style="color:var(--muted);">尚無結構化研究驗證 JSON（可執行 <code>scripts/run_funding_idea_validation.py</code> 產出）。</div></div>`;
      } else {
        studiesWrap.innerHTML = studies.map((st, idx) => {
          const d = st.data || {};
          const winners = d.approved_winners || [];
          const stage1Map = d.stage1_passed_by_symbol || {};
          const stage1Pills = Object.entries(stage1Map)
            .map(([sym, cnt]) => `<span class="badge ${cnt > 0 ? "badge-ok" : "badge-err"}">${esc(sym)}: ${cnt} 通過</span>`)
            .join(" ");

          const winnerCards = winners.map(w => {
            const dev2 = w.dev_2x || {};
            const hold2 = w.holdout_2x || null;
            const dev1 = w.dev_1x || {};
            const hold1 = w.holdout_1x || null;
            const sens = w.sensitivity_2x || {};
            return `
              <div class="card-sub" style="margin-top:0.8rem;">
                <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:0.5rem;">
                  <div>
                    <h3 style="margin:0;">🏆 優勝研究規則：${esc(w.label || w.event_id)}</h3>
                    <div style="font-size:0.78rem;color:var(--muted);margin-top:0.18rem;">
                      <code>${esc(w.event_id)}</code> · 方向 <code>${esc(w.side)}</code> · 出場 <code>${esc(w.exit_mode)}</code> · Stage 1 BH-FDR q = <code>${Number(w.stage1_fdr_q || 0).toFixed(4)}</code>
                    </div>
                  </div>
                  <span class="badge ${sens.passed_plateau ? "badge-ok" : "badge-warn"}">±20% 高原 ${sens.passed_variants ?? 0}/${sens.total_variants ?? 0}</span>
                </div>

                <div style="overflow-x:auto;margin-top:0.75rem;">
                  <table>
                    <thead>
                      <tr>
                        <th>區間與成本口徑</th><th>交易筆數</th><th>勝率</th><th>Sharpe</th>
                        <th>Sortino</th><th>Profit Factor</th><th>淨報酬 %</th><th>最大回撤 MDD</th><th>淨資費收益</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td><span class="badge badge-accent">開發期 1x (2020–2024)</span></td>
                        <td>${dev1.total_trades ?? "—"}</td>
                        <td>${((dev1.win_rate || 0) * 100).toFixed(1)}%</td>
                        <td><strong>${Number(dev1.annualized_sharpe || 0).toFixed(3)}</strong></td>
                        <td>${Number(dev1.annualized_sortino || 0).toFixed(2)}</td>
                        <td>${Number(dev1.profit_factor || 0).toFixed(2)}</td>
                        <td class="delta-pos">${Number(dev1.net_return_pct || 0).toFixed(2)}%</td>
                        <td>${Number(dev1.max_drawdown_pct || 0).toFixed(2)}%</td>
                        <td>$${Number(dev1.net_funding_pnl_usd || 0).toFixed(2)}</td>
                      </tr>
                      <tr>
                        <td><span class="badge badge-ok">開發期 2x 壓測 (48 bps)</span></td>
                        <td>${dev2.total_trades ?? "—"}</td>
                        <td>${((dev2.win_rate || 0) * 100).toFixed(1)}%</td>
                        <td><strong style="color:#34d399;">${Number(dev2.annualized_sharpe || 0).toFixed(3)}</strong></td>
                        <td>${Number(dev2.annualized_sortino || 0).toFixed(2)}</td>
                        <td>${Number(dev2.profit_factor || 0).toFixed(2)}</td>
                        <td class="delta-pos">${Number(dev2.net_return_pct || 0).toFixed(2)}%</td>
                        <td>${Number(dev2.max_drawdown_pct || 0).toFixed(2)}%</td>
                        <td>$${Number(dev2.net_funding_pnl_usd || 0).toFixed(2)}</td>
                      </tr>
                      ${hold1 ? `
                      <tr>
                        <td><span class="badge badge-warn">保留期盲測 1x (2025–2026)</span></td>
                        <td>${hold1.total_trades ?? "—"}</td>
                        <td>${((hold1.win_rate || 0) * 100).toFixed(1)}%</td>
                        <td>${Number(hold1.annualized_sharpe || 0).toFixed(3)}</td>
                        <td>${Number(hold1.annualized_sortino || 0).toFixed(2)}</td>
                        <td>${Number(hold1.profit_factor || 0).toFixed(2)}</td>
                        <td>${Number(hold1.net_return_pct || 0).toFixed(2)}%</td>
                        <td>${Number(hold1.max_drawdown_pct || 0).toFixed(2)}%</td>
                        <td>$${Number(hold1.net_funding_pnl_usd || 0).toFixed(2)}</td>
                      </tr>` : ""}
                      ${hold2 ? `
                      <tr>
                        <td><span class="badge badge-err">保留期盲測 2x (48 bps)</span></td>
                        <td>${hold2.total_trades ?? "—"}</td>
                        <td>${((hold2.win_rate || 0) * 100).toFixed(1)}%</td>
                        <td><strong style="color:#fda4af;">${Number(hold2.annualized_sharpe || 0).toFixed(3)}</strong></td>
                        <td>${Number(hold2.annualized_sortino || 0).toFixed(2)}</td>
                        <td>${Number(hold2.profit_factor || 0).toFixed(2)}</td>
                        <td>${Number(hold2.net_return_pct || 0).toFixed(2)}%</td>
                        <td>${Number(hold2.max_drawdown_pct || 0).toFixed(2)}%</td>
                        <td>$${Number(hold2.net_funding_pnl_usd || 0).toFixed(2)}</td>
                      </tr>` : ""}
                    </tbody>
                  </table>
                </div>
              </div>
            `;
          }).join("");

          return `
            <div class="card" style="margin-bottom:1rem;">
              <h2>
                <span>🧪 ${esc(st.title)}</span>
                <span class="badge badge-violet">${esc(d.primary_symbol || "")} · ${esc(d.timeframe || "")} · ${esc(String(d.generated_at_utc || "").slice(0, 10))}</span>
              </h2>
              <div class="pill-row" style="margin-bottom:0.8rem;">
                <span style="font-size:0.8rem;color:var(--muted);">Stage 1 BH-FDR 跨幣種通過數：</span>
                ${stage1Pills}
              </div>
              <div class="grid-2" style="margin-top:0;">
                <div class="verdict-card verdict-warn">
                  <div style="font-weight:700;font-size:0.88rem;color:#fcd34d;margin-bottom:0.3rem;">📈 做多方向（負資金費率）結論</div>
                  <div style="font-size:0.83rem;color:#e2e8f0;">${renderInlineMd(d.verdict_long || "—")}</div>
                </div>
                <div class="verdict-card verdict-err">
                  <div style="font-weight:700;font-size:0.88rem;color:#fda4af;margin-bottom:0.3rem;">📉 做空方向（極端高資費）誠實證偽結論</div>
                  <div style="font-size:0.83rem;color:#e2e8f0;">${renderInlineMd(d.verdict_short || "—")}</div>
                </div>
              </div>
              ${winnerCards}
              ${idx === 0 && winners.length ? `
                <div class="card-sub" style="margin-top:0.85rem;">
                  <h3>開發期 vs 保留期盲測（Alpha Decay 對照視覺圖）</h3>
                  <div class="chart-wrap" style="height:240px;"><canvas id="researchCompareChart"></canvas></div>
                </div>` : ""}
            </div>
          `;
        }).join("");

        const firstWinner = (studies[0].data && studies[0].data.approved_winners || [])[0];
        if (firstWinner) renderResearchCompareChart(firstWinner);
      }
    }

    // Populate unified report buttons (supports both reports/*.md and strategy plan.md)
    const btnWrap = document.getElementById("research-report-buttons");
    if (btnWrap && reports.length) {
      btnWrap.innerHTML = reports.map(r => `
        <button class="secondary sm" onclick="openReport('${esc(r.name)}')">
          📄 ${esc(r.title || r.name)}
        </button>
      `).join("");
      // Auto-open first report in research tab for immediate readability
      if (!document.getElementById("research-md-viewer").dataset.loaded) {
        openReport(reports[0].name, "research-md-viewer");
      }
    }
  }

  function renderResearchCompareChart(winner) {
    const ctx = document.getElementById("researchCompareChart");
    if (!ctx || typeof Chart === "undefined") return;
    if (researchChartObj) researchChartObj.destroy();
    const d1 = winner.dev_1x || {};
    const d2 = winner.dev_2x || {};
    const h1 = winner.holdout_1x || {};
    const h2 = winner.holdout_2x || {};

    researchChartObj = new Chart(ctx, {
      type: "bar",
      data: {
        labels: ["開發期 1x", "開發期 2x", "保留期 1x", "保留期 2x"],
        datasets: [
          {
            label: "年化 Sharpe",
            data: [d1.annualized_sharpe || 0, d2.annualized_sharpe || 0, h1.annualized_sharpe || 0, h2.annualized_sharpe || 0],
            backgroundColor: ["#38bdf8", "#10b981", "#f59e0b", "#f43f5e"],
            borderRadius: 6
          },
          {
            label: "Profit Factor",
            data: [d1.profit_factor || 0, d2.profit_factor || 0, h1.profit_factor || 0, h2.profit_factor || 0],
            backgroundColor: "rgba(167, 139, 250, 0.72)",
            borderRadius: 6
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { labels: { color: "#cbd5e1", font: { size: 11 } } } },
        scales: {
          x: { ticks: { color: "#94a3b8" }, grid: { display: false } },
          y: { ticks: { color: "#94a3b8" }, grid: { color: "rgba(148,163,184,0.08)" } }
        }
      }
    });
  }

  /* ---------- Strategy Selection & Workspace Loading ---------- */
  function selectStrategy(strategyId) {
    switchTab("strategies");
    const sel = document.getElementById("ws-strategy-select");
    if (sel) {
      sel.value = strategyId;
      loadWorkspace();
      const ws = document.getElementById("deep-workspace");
      if (ws) ws.scrollIntoView({ behavior: "smooth" });
    }
    if (overviewCache && overviewCache.strategies) {
      renderStrategyComparisonTable(overviewCache.strategies);
    }
  }
  window.selectStrategy = selectStrategy;

  function pickStaticVariant(bundle, includeHoldout, includeFunding, costMult) {
    const win = includeHoldout ? "full" : "dev";
    const fund = includeFunding ? "funding" : "spot";
    const exact = `${win}_${fund}_${Number(costMult).toFixed(1)}x`;
    if (bundle.variants[exact]) return { key: exact, diag: bundle.variants[exact], fallback: false };
    const altSpot = `${win}_spot_${Number(costMult).toFixed(1)}x`;
    if (bundle.variants[altSpot]) return { key: altSpot, diag: bundle.variants[altSpot], fallback: true };
    const defKey = bundle.default_variant || Object.keys(bundle.variants)[0];
    return { key: defKey, diag: bundle.variants[defKey], fallback: true };
  }

  async function loadWorkspace() {
    const sel = document.getElementById("ws-strategy-select");
    if (!sel || !sel.value) return;
    const strategyId = sel.value;
    const includeHoldout = document.getElementById("ws-include-holdout").checked;
    const includeFunding = document.getElementById("ws-include-funding").checked;
    const costMult = document.getElementById("ws-cost-mult").value;

    const pill = document.getElementById("holdout-pill");
    const fPill = document.getElementById("funding-pill");
    const wBadge = document.getElementById("ws-window-badge");
    if (includeHoldout) {
      pill.classList.add("active-holdout");
      wBadge.className = "badge badge-warn";
      wBadge.textContent = "🔓 全歷史區間（含 2025–2026 保留期）";
    } else {
      pill.classList.remove("active-holdout");
      wBadge.className = "badge badge-accent";
      wBadge.textContent = "🔒 開發期 (< 2025-01-01)";
    }
    if (fPill) fPill.classList.toggle("active-funding", includeFunding);

    const diffBox = document.getElementById("preview-diff-box");
    const aiBox = document.getElementById("ai-explain-box");
    if (diffBox) diffBox.style.display = "none";
    if (aiBox) aiBox.style.display = "none";

    try {
      if (isStatic) {
        const snap = await ensureSnapshotLoaded();
        const bundle = (snap.strategy_bundles || {})[strategyId];
        if (!bundle) throw new Error("快照中找不到策略 " + strategyId);
        const picked = pickStaticVariant(bundle, includeHoldout, includeFunding, costMult);
        if (picked.fallback && includeFunding && !bundle.strategy.funding_data_available) {
          showToast("此策略快照尚未涵蓋永續資金費率分區，已顯示純現貨回測結果");
        }
        currentData = {
          strategy: bundle.strategy,
          diagnostic: picked.diag,
          param_schema: bundle.param_schema || [],
          proposals: [],
          backups: [],
          telegram_configured: false
        };
      } else {
        const resp = await fetch(
          `/api/strategies/${encodeURIComponent(strategyId)}/analytics?include_holdout=${includeHoldout}&include_funding=${includeFunding}&cost_multiplier=${costMult}&bars=400`
        );
        if (!resp.ok) throw new Error("HTTP " + resp.status);
        currentData = await resp.json();
      }
      renderAll(currentData);
      if (overviewCache && overviewCache.strategies) {
        renderStrategyComparisonTable(overviewCache.strategies);
      }
    } catch (err) {
      showToast("載入策略分析失敗：" + err.message);
    }
  }
  window.loadWorkspace = loadWorkspace;

  function renderAll(data) {
    const diag = data.diagnostic;
    renderKpis(diag);
    renderEquityChart(diag.equity_timeline || [], null);
    renderKlineChart(diag.ohlcv_overlay || {});
    renderSensitivityChart(diag.sensitivity_grid || []);
    renderYearlyChart(diag.yearly_pnl || [], diag.exit_breakdown || {});
    renderMonthlyHeatmap(diag.monthly_returns || [], diag.trade_attribution || {});
    renderFindings(diag.findings || [], diag.pending_memory_proposals || []);
    renderParamForm(data.param_schema || []);
    renderProposals(data.proposals || [], data.backups || []);
    renderTrialLedger(diag.recent_trials || []);
  }

  function renderKpis(diag) {
    const m1 = diag.metrics_1x || {};
    const m2 = diag.metrics_2x || {};
    const bh = diag.buy_and_hold || {};
    const attr = diag.trade_attribution || {};
    const activeM = Number(diag.cost_multiplier) === 1.0 ? m1 : m2;
    const lightClass = diag.health_light === "GREEN" ? "badge-ok" : (diag.health_light === "RED" ? "badge-err" : "badge-warn");
    const html = `
      <div class="kpi-box">
        <div class="kpi-label">整體體檢燈號 · 資料源</div>
        <div class="kpi-val"><span class="badge ${lightClass}">${esc(diag.health_light)}</span> <span class="badge badge-accent" style="font-size:0.7rem;">${esc(diag.data_source || "parquet")}</span></div>
        <div class="kpi-sub">${diag.bars_evaluated} bars · ${esc(String(diag.period_start_utc || "").slice(0, 10))} ~ ${esc(String(diag.period_end_utc || "").slice(0, 10))}</div>
      </div>
      <div class="kpi-box">
        <div class="kpi-label">1x 基準成本 (Sharpe / PF)</div>
        <div class="kpi-val">${(m1.annualized_sharpe ?? 0).toFixed(3)} / ${(m1.profit_factor ?? 0).toFixed(2)}</div>
        <div class="kpi-sub">Net ${(m1.net_return_pct ?? 0).toFixed(2)}% · MDD ${(m1.max_drawdown_pct ?? 0).toFixed(2)}%</div>
      </div>
      <div class="kpi-box">
        <div class="kpi-label">2x 極端成本壓力 (Sharpe / PF)</div>
        <div class="kpi-val" style="color:${(m2.annualized_sharpe ?? 0) >= 0.8 ? "#34d399" : "#fb7185"};">
          ${(m2.annualized_sharpe ?? 0).toFixed(3)} / ${(m2.profit_factor ?? 0).toFixed(2)}
        </div>
        <div class="kpi-sub">門檻 &gt;0.8 / &gt;1.2 · Net ${(m2.net_return_pct ?? 0).toFixed(2)}%</div>
      </div>
      <div class="kpi-box">
        <div class="kpi-label">Sortino / Calmar (下行風報比)</div>
        <div class="kpi-val">${(activeM.annualized_sortino ?? 0).toFixed(2)} / ${(activeM.calmar_ratio ?? 0).toFixed(2)}</div>
        <div class="kpi-sub">CAGR ${(activeM.cagr_pct ?? 0).toFixed(2)}% · Ulcer ${(activeM.ulcer_index ?? 0).toFixed(2)}</div>
      </div>
      <div class="kpi-box">
        <div class="kpi-label">最大回撤 MDD / 最長水下</div>
        <div class="kpi-val">${(activeM.max_drawdown_pct ?? 0).toFixed(2)}% / ${(activeM.max_underwater_days ?? 0).toFixed(0)}d</div>
        <div class="kpi-sub">Buy &amp; Hold MDD: ${(bh.max_drawdown_pct ?? 0).toFixed(2)}% (Net ${(bh.net_return_pct ?? 0).toFixed(1)}%)</div>
      </div>
      <div class="kpi-box">
        <div class="kpi-label">交易數 / 勝率 / 賺賠比</div>
        <div class="kpi-val">${activeM.total_trades ?? 0} / ${((activeM.win_rate ?? 0) * 100).toFixed(1)}% / ${(attr.payoff_ratio ?? activeM.payoff_ratio ?? 0).toFixed(2)}</div>
        <div class="kpi-sub">最大連敗 ${attr.max_consecutive_losses ?? 0} 筆 · ≤3bar 掃損 ${(Number(diag.quick_stop_ratio || 0) * 100).toFixed(1)}%</div>
      </div>
      <div class="kpi-box">
        <div class="kpi-label">濾網攔截 / 實測滑價 / 資金費率</div>
        <div class="kpi-val">${diag.cost_filter_blocked_count} 筆</div>
        <div class="kpi-sub">波動濾除: ${diag.volatility_filter_blocked_count} · 滑價: ${diag.live_slippage_bps_avg !== null && diag.live_slippage_bps_avg !== undefined ? diag.live_slippage_bps_avg + " bps" : "無實盤"} · 資金費: ${diag.include_funding ? "$" + Number(activeM.total_funding_cost_usd ?? 0).toFixed(2) : (diag.funding_data_available ? "未勾選" : "無資料")}</div>
      </div>
    `;
    document.getElementById("ws-kpi-grid").innerHTML = html;
  }

  function hmCellStyle(val) {
    if (val === null || val === undefined) return "";
    const n = Number(val);
    if (n > 0) {
      const alpha = Math.min(0.45, 0.08 + Math.abs(n) * 0.04);
      return `background:rgba(16,185,129,${alpha.toFixed(2)});color:#a7f3d0;`;
    }
    if (n < 0) {
      const alpha = Math.min(0.45, 0.08 + Math.abs(n) * 0.05);
      return `background:rgba(244,63,94,${alpha.toFixed(2)});color:#fecdd3;`;
    }
    return "color:#94a3b8;";
  }

  function renderMonthlyHeatmap(rows, attr) {
    const badge = document.getElementById("mae-mfe-badge");
    if (badge) {
      const mae = Number(attr.avg_mae_pct ?? 0).toFixed(2);
      const mfe = Number(attr.avg_mfe_pct ?? 0).toFixed(2);
      const cap = (Number(attr.edge_capture_ratio ?? 0) * 100).toFixed(1);
      badge.textContent = `Avg MAE ${mae}% · Avg MFE ${mfe}% · Edge Capture ${cap}%`;
    }
    const body = document.getElementById("monthly-heatmap-body");
    if (!body) return;
    if (!rows.length) {
      body.innerHTML = `<tr><td colspan="14" style="color:var(--muted);">尚無月度淨值資料</td></tr>`;
      return;
    }
    body.innerHTML = rows.map(r => {
      const cells = [];
      for (let m = 1; m <= 12; m++) {
        const v = r.months ? r.months[String(m)] : null;
        if (v === null || v === undefined) {
          cells.push(`<td class="hm-empty">—</td>`);
        } else {
          const sign = Number(v) > 0 ? "+" : "";
          cells.push(`<td><div class="hm-cell" style="${hmCellStyle(v)}">${sign}${Number(v).toFixed(2)}%</div></td>`);
        }
      }
      const ytd = Number(r.ytd_pct ?? 0);
      const ytdSign = ytd > 0 ? "+" : "";
      return `
        <tr>
          <td class="hm-year">${r.year}</td>
          ${cells.join("")}
          <td><div class="hm-cell" style="${hmCellStyle(ytd)}">${ytdSign}${ytd.toFixed(2)}%</div></td>
        </tr>
      `;
    }).join("");
  }

  function renderEquityChart(baseTimeline, candTimeline) {
    const ctx = document.getElementById("equityChart");
    if (!ctx || typeof Chart === "undefined") return;
    if (equityChartObj) equityChartObj.destroy();

    const labels = baseTimeline.map(p => String(p.ts_utc).slice(0, 10));
    const datasets = [
      {
        label: "現行策略累積報酬 %",
        data: baseTimeline.map(p => p.return_pct),
        borderColor: "#38bdf8",
        backgroundColor: "rgba(56,189,248,0.10)",
        borderWidth: 2,
        pointRadius: 0,
        fill: true,
        yAxisID: "y"
      },
      {
        label: "現行水下回撤 %",
        data: baseTimeline.map(p => p.drawdown_pct),
        borderColor: "rgba(244,63,94,0.7)",
        borderDash: [4, 4],
        borderWidth: 1.5,
        pointRadius: 0,
        yAxisID: "y1"
      }
    ];
    if (candTimeline && candTimeline.length) {
      datasets.push({
        label: "✨ 候選預覽參數報酬 %",
        data: candTimeline.map(p => p.return_pct),
        borderColor: "#10b981",
        borderDash: [6, 3],
        borderWidth: 2.3,
        pointRadius: 0,
        yAxisID: "y"
      });
    }

    equityChartObj = new Chart(ctx, {
      type: "line",
      data: { labels, datasets },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: "index", intersect: false },
        plugins: { legend: { labels: { color: "#cbd5e1", font: { size: 11 } } } },
        scales: {
          x: { ticks: { color: "#94a3b8", maxTicksLimit: 8 }, grid: { color: "rgba(148,163,184,0.08)" } },
          y: { position: "left", ticks: { color: "#7dd3fc" }, grid: { color: "rgba(148,163,184,0.08)" } },
          y1: { position: "right", ticks: { color: "#fda4af" }, grid: { drawOnChartArea: false } }
        }
      }
    });
  }

  function renderKlineChart(overlay) {
    const container = document.getElementById("klineChart");
    const subContainer = document.getElementById("klineSubChart");
    const subCap = document.getElementById("kline-sub-caption");
    if (!container) return;
    container.innerHTML = "";
    if (subContainer) subContainer.innerHTML = "";
    const candles = overlay.candles || [];
    if (!candles.length || typeof LightweightCharts === "undefined") {
      container.innerHTML = `<div style="padding:1rem;color:var(--muted);font-size:0.84rem;">${
        candles.length ? "未載入 Lightweight Charts（K 線共 " + candles.length + " 根）" : "尚無 K 線或模型預測快取資料"
      }</div>`;
      return;
    }

    klineChartObj = LightweightCharts.createChart(container, {
      width: container.clientWidth || 560,
      height: 260,
      layout: { background: { color: "#0b1220" }, textColor: "#94a3b8" },
      grid: { vertLines: { color: "#1e293b" }, horzLines: { color: "#1e293b" } },
      timeScale: { timeVisible: true, secondsVisible: false }
    });
    const candleSeries = klineChartObj.addCandlestickSeries({
      upColor: "#10b981", downColor: "#f43f5e", borderVisible: false,
      wickUpColor: "#10b981", wickDownColor: "#f43f5e"
    });
    candleSeries.setData(candles);
    if ((overlay.markers || []).length) {
      candleSeries.setMarkers(overlay.markers);
    }
    const addLine = (seriesData, color, lineWidth = 1, lineStyle = 0) => {
      if (!seriesData || !seriesData.length) return;
      const s = klineChartObj.addLineSeries({ color, lineWidth, lineStyle, priceLineVisible: false });
      s.setData(seriesData);
    };
    addLine(overlay.dc_high_20, "#22c55e", 1, 2);
    addLine(overlay.dc_low_10, "#f59e0b", 1, 2);
    addLine(overlay.ema_200, "#a78bfa", 2, 0);
    addLine(overlay.stop_line, "#f43f5e", 2, 0);
    klineChartObj.timeScale().fitContent();

    const atrSeriesData = overlay.atr_pct || [];
    const fundingSeriesData = overlay.funding_rate_bps || [];
    const kronosSeriesData = overlay.kronos_pred_ret_p50 || [];
    if (subContainer && (atrSeriesData.length || fundingSeriesData.length || kronosSeriesData.length)) {
      klineSubChartObj = LightweightCharts.createChart(subContainer, {
        width: subContainer.clientWidth || 560,
        height: 118,
        layout: { background: { color: "#0b1220" }, textColor: "#94a3b8" },
        grid: { vertLines: { color: "#1e293b" }, horzLines: { color: "#1e293b" } },
        leftPriceScale: { visible: true, borderColor: "#1e293b" },
        rightPriceScale: { visible: true, borderColor: "#1e293b" },
        timeScale: { timeVisible: true, secondsVisible: false }
      });

      if (atrSeriesData.length) {
        const atrLine = klineSubChartObj.addLineSeries({
          color: "#38bdf8",
          lineWidth: 1.5,
          priceScaleId: "left",
          priceLineVisible: false
        });
        atrLine.setData(atrSeriesData);
      }

      const useKronosHist = kronosSeriesData.length > 0;
      const histRaw = useKronosHist ? kronosSeriesData : fundingSeriesData;
      if (histRaw.length) {
        const hist = klineSubChartObj.addHistogramSeries({
          priceScaleId: "right",
          priceLineVisible: false
        });
        hist.setData(
          histRaw.map(pt => ({
            time: pt.time,
            value: pt.value,
            color: pt.value >= 0 ? "rgba(16,185,129,0.68)" : "rgba(244,63,94,0.68)"
          }))
        );
      }
      if (subCap) {
        subCap.textContent = useKronosHist
          ? "同步子圖：青線 ATR %（左軸）｜ 綠／紅柱 Kronos P50 預測報酬 %（右軸，與主圖同步縮放）"
          : (fundingSeriesData.length
              ? "同步子圖：青線 ATR %（左軸）｜ 綠／紅柱 8H 永續資金費率 bps（右軸，與主圖同步縮放）"
              : "同步子圖：青線 ATR % 波動率（左軸，無永續資金費率分區，與主圖同步縮放）");
      }

      klineSubChartObj.timeScale().fitContent();
      let syncing = false;
      klineChartObj.timeScale().subscribeVisibleLogicalRangeChange(range => {
        if (syncing || !range || !klineSubChartObj) return;
        syncing = true;
        klineSubChartObj.timeScale().setVisibleLogicalRange(range);
        syncing = false;
      });
      klineSubChartObj.timeScale().subscribeVisibleLogicalRangeChange(range => {
        if (syncing || !range || !klineChartObj) return;
        syncing = true;
        klineChartObj.timeScale().setVisibleLogicalRange(range);
        syncing = false;
      });
    }
  }

  function renderSensitivityChart(grid) {
    const ctx = document.getElementById("sensitivityChart");
    if (!ctx || typeof Chart === "undefined") return;
    if (sensitivityChartObj) sensitivityChartObj.destroy();

    const labels = grid.map(r => r.variant);
    sensitivityChartObj = new Chart(ctx, {
      type: "bar",
      data: {
        labels,
        datasets: [
          {
            label: "Sharpe (門檻 0.8)",
            data: grid.map(r => r.annualized_sharpe),
            backgroundColor: grid.map(r => r.annualized_sharpe >= 0.8 ? "rgba(16,185,129,0.75)" : "rgba(244,63,94,0.75)"),
            borderRadius: 5
          },
          {
            label: "Profit Factor (門檻 1.2)",
            data: grid.map(r => r.profit_factor),
            backgroundColor: "rgba(56,189,248,0.65)",
            borderRadius: 5
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { labels: { color: "#cbd5e1", font: { size: 11 } } } },
        scales: {
          x: { ticks: { color: "#94a3b8", font: { size: 10 } }, grid: { display: false } },
          y: { ticks: { color: "#94a3b8" }, grid: { color: "rgba(148,163,184,0.08)" } }
        }
      }
    });
  }

  function renderYearlyChart(yearly, exitBreakdown) {
    const cap = document.getElementById("exit-breakdown-caption");
    const breakdownText = Object.entries(exitBreakdown).map(([k, v]) => `${k}: ${v}`).join(" ｜ ");
    if (cap) cap.textContent = "出場分佈 → " + (breakdownText || "尚無成交紀錄");

    const ctx = document.getElementById("yearlyChart");
    if (!ctx || typeof Chart === "undefined") return;
    if (yearlyChartObj) yearlyChartObj.destroy();

    yearlyChartObj = new Chart(ctx, {
      type: "bar",
      data: {
        labels: yearly.map(r => String(r.year)),
        datasets: [
          {
            label: "年度淨損益 (USD)",
            data: yearly.map(r => r.net_usd),
            backgroundColor: yearly.map(r => r.net_usd >= 0 ? "rgba(16,185,129,0.78)" : "rgba(244,63,94,0.78)"),
            borderRadius: 6
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { labels: { color: "#cbd5e1", font: { size: 11 } } } },
        scales: {
          x: { ticks: { color: "#94a3b8" }, grid: { display: false } },
          y: { ticks: { color: "#94a3b8" }, grid: { color: "rgba(148,163,184,0.08)" } }
        }
      }
    });
  }

  function renderFindings(findings, memProposals) {
    const wrap = document.getElementById("findings-list");
    if (!wrap) return;
    if (!findings.length) {
      wrap.innerHTML = `<div style="color:var(--muted);">尚無體檢項目</div>`;
    } else {
      wrap.innerHTML = findings.map(f => {
        const hasPatch = !isStatic && f.suggested_param_patch && Object.keys(f.suggested_param_patch).length > 0;
        const btn = hasPatch
          ? `<button class="sm secondary" onclick="applySuggestedPatchAndPreview('${encodeURIComponent(JSON.stringify(f.suggested_param_patch))}')">⚡ 一鍵帶入預覽</button>`
          : "";
        return `
          <div class="finding-item finding-${esc(f.severity)}">
            <div class="finding-title"><span>${esc(f.title)}</span>${btn}</div>
            <div class="finding-meta">${esc(f.evidence)}</div>
            <div class="finding-rec">建議：${esc(f.recommendation)}</div>
          </div>
        `;
      }).join("");
    }

    const mBox = document.getElementById("memory-proposals-box");
    if (mBox) {
      if (memProposals.length) {
        mBox.style.display = "block";
        document.getElementById("memory-proposals-list").innerHTML = memProposals.map(m => `
          <div class="finding-item finding-yellow">
            <div class="finding-title"><code>${esc(m.path)}</code></div>
            <div class="finding-meta">${esc(m.content)}</div>
            <div class="finding-rec">來源：${esc(m.provenance)}</div>
          </div>
        `).join("");
      } else {
        mBox.style.display = "none";
      }
    }
  }

  function renderParamForm(schema) {
    const grid = document.getElementById("param-form-grid");
    if (!grid) return;
    if (!schema.length) {
      grid.innerHTML = `<div style="color:var(--muted);font-size:0.84rem;">此策略無可調參數欄位</div>`;
      return;
    }
    const disabledAttr = isStatic ? "disabled" : "";
    grid.innerHTML = schema.map(f => {
      if (f.redacted) {
        return `
          <div class="param-field">
            <label>${esc(f.label)}</label>
            <div style="margin-top:0.3rem;color:var(--muted);font-size:0.82rem;"><code>*** (已去敏遮罩)</code></div>
            <div class="help">${esc(f.help || "")}</div>
          </div>
        `;
      }
      if (f.type === "bool") {
        return `
          <div class="param-field">
            <label style="display:flex;align-items:center;gap:0.45rem;cursor:${isStatic ? "default" : "pointer"};">
              <input type="checkbox" id="param-input-${esc(f.key)}" ${f.value ? "checked" : ""} ${disabledAttr} />
              <span>${esc(f.label)}</span>
            </label>
            <div class="help">${esc(f.help || "")}</div>
          </div>
        `;
      }
      return `
        <div class="param-field">
          <label for="param-input-${esc(f.key)}">${esc(f.label)}</label>
          <input type="number" id="param-input-${esc(f.key)}" value="${f.value ?? ""}"
                 min="${f.min ?? ""}" max="${f.max ?? ""}" step="${f.step ?? "any"}" ${disabledAttr} />
          <div class="help">${esc(f.help || "")}</div>
        </div>
      `;
    }).join("");
  }

  function collectFormParams() {
    const out = {};
    if (!currentData) return out;
    for (const f of currentData.param_schema || []) {
      const el = document.getElementById("param-input-" + f.key);
      if (!el) continue;
      if (f.type === "bool") out[f.key] = Boolean(el.checked);
      else if (f.type === "int") out[f.key] = parseInt(el.value, 10);
      else if (f.type === "float") out[f.key] = parseFloat(el.value);
      else out[f.key] = el.value;
    }
    return out;
  }

  function fmtDelta(val, suffix = "", invertGood = false) {
    const n = Number(val || 0);
    const good = invertGood ? n <= 0 : n >= 0;
    const cls = n === 0 ? "" : (good ? "delta-pos" : "delta-neg");
    const sign = n > 0 ? "+" : "";
    return `<span class="${cls}">${sign}${n.toFixed(suffix === "%" ? 2 : 3)}${suffix}</span>`;
  }

  function resetParamForm() {
    if (currentData) {
      renderParamForm(currentData.param_schema || []);
      document.getElementById("preview-diff-box").style.display = "none";
      renderEquityChart(currentData.diagnostic.equity_timeline || [], null);
      showToast("已還原為目前 YAML 參數");
    }
  }
  window.resetParamForm = resetParamForm;

  function applySuggestedPatchAndPreview(patchJson) {
    if (isStatic) {
      showToast("靜態展示模式為唯讀；啟動本地 FastAPI (:8080) 即可即時預覽調參！");
      return;
    }
    const patch = JSON.parse(decodeURIComponent(patchJson));
    for (const [k, v] of Object.entries(patch)) {
      const el = document.getElementById("param-input-" + k);
      if (!el) continue;
      if (el.type === "checkbox") el.checked = Boolean(v);
      else el.value = v;
    }
    document.getElementById("proposal-reason").value = "依確定性體檢建議套用測試參數";
    runPreviewBacktest();
  }
  window.applySuggestedPatchAndPreview = applySuggestedPatchAndPreview;

  async function runPreviewBacktest() {
    if (isStatic) {
      showToast("此功能需連回本地端執行回測引擎（執行 uv run uvicorn interfaces.dashboard_api:app --port 8080）");
      return;
    }
    if (!currentData) return;
    const sid = currentData.strategy.strategy_id;
    const includeHoldout = document.getElementById("ws-include-holdout").checked;
    const includeFunding = document.getElementById("ws-include-funding").checked;
    const costMult = parseFloat(document.getElementById("ws-cost-mult").value);
    const params = collectFormParams();
    try {
      const resp = await fetch(`/api/strategies/${encodeURIComponent(sid)}/preview`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ params, include_holdout: includeHoldout, include_funding: includeFunding, cost_multiplier: costMult })
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.detail || "預覽失敗");
      renderEquityChart(data.baseline_timeline || [], data.candidate_timeline || []);
      const box = document.getElementById("preview-diff-box");
      box.style.display = "block";
      document.getElementById("preview-sha-badge").textContent = `${data.base_params_sha256} → ${data.candidate_params_sha256}`;
      const bm = data.baseline_metrics || {};
      const cm = data.candidate_metrics || {};
      const d = data.deltas || {};
      document.getElementById("preview-diff-grid").innerHTML = `
        <div><div class="kpi-label">Sharpe</div><div>${(bm.annualized_sharpe || 0).toFixed(3)} → <strong>${(cm.annualized_sharpe || 0).toFixed(3)}</strong> (${fmtDelta(d.annualized_sharpe)})</div></div>
        <div><div class="kpi-label">Sortino</div><div>${(bm.annualized_sortino || 0).toFixed(2)} → <strong>${(cm.annualized_sortino || 0).toFixed(2)}</strong> (${fmtDelta(d.annualized_sortino)})</div></div>
        <div><div class="kpi-label">Calmar</div><div>${(bm.calmar_ratio || 0).toFixed(2)} → <strong>${(cm.calmar_ratio || 0).toFixed(2)}</strong> (${fmtDelta(d.calmar_ratio)})</div></div>
        <div><div class="kpi-label">Profit Factor</div><div>${(bm.profit_factor || 0).toFixed(3)} → <strong>${(cm.profit_factor || 0).toFixed(3)}</strong> (${fmtDelta(d.profit_factor)})</div></div>
        <div><div class="kpi-label">Max DD</div><div>${(bm.max_drawdown_pct || 0).toFixed(2)}% → <strong>${(cm.max_drawdown_pct || 0).toFixed(2)}%</strong> (${fmtDelta(d.max_drawdown_pct, "%", true)})</div></div>
        <div><div class="kpi-label">Net Return</div><div>${(bm.net_return_pct || 0).toFixed(2)}% → <strong>${(cm.net_return_pct || 0).toFixed(2)}%</strong> (${fmtDelta(d.net_return_pct, "%")})</div></div>
      `;
      showToast("預覽回測完成，已於圖表 1 疊加候選參數曲線");
    } catch (err) {
      showToast("預覽錯誤：" + err.message);
    }
  }
  window.runPreviewBacktest = runPreviewBacktest;

  async function submitTuningProposal() {
    if (isStatic) {
      showToast("靜態展示模式不可寫入策略設定；請於本地端 :8080 操作");
      return;
    }
    if (!currentData) return;
    const sid = currentData.strategy.strategy_id;
    const includeHoldout = document.getElementById("ws-include-holdout").checked;
    const includeFunding = document.getElementById("ws-include-funding").checked;
    const costMult = parseFloat(document.getElementById("ws-cost-mult").value);
    const params = collectFormParams();
    const reason = document.getElementById("proposal-reason").value;
    try {
      const resp = await fetch(`/api/strategies/${encodeURIComponent(sid)}/proposals`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ params, include_holdout: includeHoldout, include_funding: includeFunding, cost_multiplier: costMult, reason })
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.detail || "建立提案失敗");
      const tgInfo = data.telegram.pushed ? "並已推播至 Telegram 手機端！" : "已存於本地共用佇列。";
      showToast(`提案 ${data.proposal.proposal_id} 已建立，${tgInfo}`);
      await loadWorkspace();
    } catch (err) {
      showToast("建立提案失敗：" + err.message);
    }
  }
  window.submitTuningProposal = submitTuningProposal;

  async function decideProposal(proposalId, action) {
    if (isStatic) return;
    try {
      const resp = await fetch(`/api/proposals/${encodeURIComponent(proposalId)}/decide`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, reviewer_id: "dashboard_user" })
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.detail || "審批失敗");
      showToast(`提案 ${proposalId} 狀態：${data.proposal.status}`);
      await loadWorkspace();
    } catch (err) {
      showToast("審批錯誤：" + err.message);
    }
  }
  window.decideProposal = decideProposal;

  async function rollbackLatestBackup() {
    if (isStatic || !currentData) return;
    const sid = currentData.strategy.strategy_id;
    try {
      const resp = await fetch(`/api/strategies/${encodeURIComponent(sid)}/rollback`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reviewer_id: "dashboard_user" })
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.detail || "回滾失敗");
      showToast(`已回滾至備份 ${data.restored_from}`);
      await loadWorkspace();
    } catch (err) {
      showToast("回滾錯誤：" + err.message);
    }
  }
  window.rollbackLatestBackup = rollbackLatestBackup;

  async function requestAiExplain() {
    if (isStatic) {
      showToast("AI 深度解讀需連回本地端 FastAPI（支援無金鑰自動降級確定性摘要）");
      return;
    }
    if (!currentData) return;
    const sid = currentData.strategy.strategy_id;
    const includeHoldout = document.getElementById("ws-include-holdout").checked;
    const includeFunding = document.getElementById("ws-include-funding").checked;
    const costMult = parseFloat(document.getElementById("ws-cost-mult").value);
    showToast("正在產生體檢深度解讀...");
    try {
      const resp = await fetch(`/api/strategies/${encodeURIComponent(sid)}/ai-explain`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ include_holdout: includeHoldout, include_funding: includeFunding, cost_multiplier: costMult })
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.detail || "解讀失敗");
      document.getElementById("ai-explain-box").style.display = "block";
      document.getElementById("ai-explain-content").textContent =
        (data.structured_payload && data.structured_payload.explanation_md) || data.summary;
    } catch (err) {
      showToast("AI 解讀失敗：" + err.message);
    }
  }
  window.requestAiExplain = requestAiExplain;

  function renderProposals(proposals, backups) {
    const rb = document.getElementById("rollback-btn");
    if (rb) rb.style.display = !isStatic && backups.length ? "inline-block" : "none";
    const pendingCount = proposals.filter(p => p.status === "pending").length;
    const pill = document.getElementById("global-pending-pill");
    if (pill) pill.textContent = `待審調參提案: ${pendingCount}`;

    const wrap = document.getElementById("proposals-queue");
    if (!wrap) return;
    if (isStatic) {
      wrap.innerHTML = `<div style="color:var(--muted);font-size:0.82rem;">靜態預覽模式：待轉移至本地端 FastAPI（<code>127.0.0.1:8080</code>）運行後，即可在此與手機 Telegram 同步審批提案與一鍵回滾 YAML。</div>`;
      return;
    }
    if (!proposals.length) {
      wrap.innerHTML = `<div style="color:var(--muted);font-size:0.82rem;">尚無策略修正提案；調整上方參數即可預覽並建立提案。</div>`;
      return;
    }
    wrap.innerHTML = proposals.slice(0, 8).map(p => {
      const changes = Object.entries(p.changed_keys || {}).map(([k, v]) => `${k}: ${v.old}→${v.new}`).join(", ");
      const bCls = p.status === "approved" ? "badge-ok" : (p.status === "pending" ? "badge-warn" : "badge-err");
      const d = (p.preview_summary && p.preview_summary.deltas) || {};
      const actions = p.status === "pending"
        ? `<div class="btn-row" style="margin-top:0.45rem;">
             <button class="reset sm" onclick="decideProposal('${esc(p.proposal_id)}', 'approve')">✅ 核准套用 YAML</button>
             <button class="danger sm" onclick="decideProposal('${esc(p.proposal_id)}', 'reject')">❌ 駁回</button>
           </div>`
        : `<div style="color:var(--muted);margin-top:0.3rem;">${esc(p.decision_note || "")}</div>`;
      return `
        <div class="proposal-item">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:0.4rem;">
            <strong><code>${esc(p.proposal_id)}</code></strong>
            <span class="badge ${bCls}">${esc(String(p.status).toUpperCase())}</span>
          </div>
          <div style="margin-top:0.3rem;">異動：<code>${esc(changes)}</code> (${esc(p.window_mode)})</div>
          <div style="color:var(--muted);margin-top:0.2rem;">
            ΔSharpe ${fmtDelta(d.annualized_sharpe)} · ΔPF ${fmtDelta(d.profit_factor)} · ΔMDD ${fmtDelta(d.max_drawdown_pct, "%", true)} · 發起：${esc(p.requested_by)}
          </div>
          ${actions}
        </div>
      `;
    }).join("");
  }

  function renderTrialLedger(rows) {
    const body = document.getElementById("trial-ledger-body");
    if (!body) return;
    if (!rows.length) {
      body.innerHTML = `<tr><td colspan="9" style="color:var(--muted);">尚無 trial_ledger.csv 紀錄</td></tr>`;
      return;
    }
    body.innerHTML = rows.map(r => `
      <tr>
        <td>${esc(String(r.ts_utc || "").slice(0, 16))}</td>
        <td><code>${esc(r.params_sha256 || "")}</code></td>
        <td>${r.is_holdout_unsealed === "True" ? '<span class="badge badge-warn">全區間</span>' : '<span class="badge badge-accent">開發期</span>'}</td>
        <td>${esc(r.cost_multiplier || "")}x</td>
        <td>${esc(r.total_trades || "")}</td>
        <td>${esc(r.net_return_pct || "")}%</td>
        <td>${esc(r.max_drawdown_pct || "")}%</td>
        <td>${esc(r.profit_factor || "")}</td>
        <td><strong>${esc(r.annualized_sharpe || "")}</strong></td>
      </tr>
    `).join("");
  }

  async function openReport(name, viewerId) {
    const targetId = viewerId || "research-md-viewer";
    const viewer = document.getElementById(targetId) || document.getElementById("report-viewer");
    if (!viewer) return;
    try {
      let content = "";
      if (isStatic || (overviewCache && overviewCache.reports)) {
        const hit = (overviewCache && overviewCache.reports || []).find(r => r.name === name);
        if (hit && hit.content) content = hit.content;
      }
      if (!content && !isStatic) {
        const resp = await fetch(`/api/reports/${encodeURIComponent(name)}`);
        const data = await resp.json();
        if (!resp.ok) throw new Error(data.detail || "讀取失敗");
        content = data.content;
      }
      if (!content) throw new Error("找不到該報表內容");
      viewer.innerHTML = renderMarkdownHtml(content);
      viewer.dataset.loaded = name;
    } catch (err) {
      showToast("讀取報表失敗：" + err.message);
    }
  }
  window.openReport = openReport;

  async function loadEvolutionStatus() {
    const box = document.getElementById("evolution-status-box");
    if (!box || isStatic) return;
    box.textContent = "載入演化記憶與生命週期狀態中...";
    try {
      const resp = await fetch("/api/evolution/status");
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.detail || "HTTP " + resp.status);
      const d = data.digest || {};
      const recs = data.lifecycle_records || {};
      const pending = data.pending_replacements || [];
      const lines = [
        `[EvolutionMemory] 快取實驗=${d.total_experiments_cached || 0} | Holdout 單次開箱=${d.total_holdout_unseals || 0} | 盲測優勝=${d.total_holdout_winners || 0}`,
        `[Lifecycle] 納管策略=${Object.keys(recs).length} | 待補位空缺=${pending.length}`,
      ];
      Object.entries(recs).forEach(([sid, r]) => {
        lines.push(`  • ${sid} (${r.symbol} ${r.timeframe}): ${r.status} | Dev2x=${Number(r.dev_2x_sharpe || 0).toFixed(2)} | HO2x=${Number(r.holdout_2x_sharpe || 0).toFixed(2)}`);
      });
      if (pending.length) {
        lines.push("待補位清單（週額度充裕時可執行 alpha-evolution Skill）：");
        pending.forEach(p => lines.push(`  ! ${p.strategy_id} (${p.symbol} ${p.timeframe}): ${p.reason}`));
      }
      box.textContent = lines.join("\n");
    } catch (err) {
      box.textContent = "載入失敗：" + err.message;
    }
  }
  window.loadEvolutionStatus = loadEvolutionStatus;

  async function triggerEvolutionDiscovery() {
    const box = document.getElementById("evolution-status-box");
    if (!box || isStatic) return;
    const goalInput = document.getElementById("evolution-goal-input");
    const devOnlyChk = document.getElementById("evolution-dev-only");
    const goal = goalInput ? goalInput.value.trim() : "";
    const devOnly = devOnlyChk ? Boolean(devOnlyChk.checked) : false;
    box.textContent = "⏳ 正在執行分軌三關卡確定性探勘（0 LLM Token）與正交去重，請稍候...";
    try {
      const resp = await fetch("/api/evolution/discover", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ goal: goal || "full_autonomous_discovery", dev_only: devOnly, auto_promote: true }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.detail || "HTTP " + resp.status);
      box.textContent = [
        `✅ 探勘完成！共測試 ${data.total_hypotheses_tested} 組假設`,
        `漏斗：Gate1=${data.gate1_passed} → Gate2=${data.gate2_passed} → Holdout通過=${data.holdout_passed} → 正交勝出=${data.orthogonal_winners}`,
        `已晉升 Paper 孵化：${(data.promoted_strategy_ids || []).join(", ") || "無"}`,
        `做多裁決：${data.verdict_long}`,
        `做空裁決：${data.verdict_short}`,
      ].join("\n");
      showToast("自主策略探勘完成，已自動刷新報告與儀表板");
      await loadOverviewData();
    } catch (err) {
      box.textContent = "探勘失敗：" + err.message;
    }
  }
  window.triggerEvolutionDiscovery = triggerEvolutionDiscovery;

  window.addEventListener("DOMContentLoaded", async () => {
    if (window.GuideUI) {
      window.GuideUI.render(null);
    }
    const initHash = (window.location.hash || "").replace("#", "");
    if (initHash) switchTab(initHash, false);
    await loadOverviewData();
    await loadWorkspace();
  });
})();
