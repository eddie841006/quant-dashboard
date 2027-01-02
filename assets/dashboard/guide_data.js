/* Structured Chinese Architecture & Usage Guide Data for Quant Agent Platform */

(function () {
  const _rawVp = (window.__DASHBOARD_CONFIG__ && window.__DASHBOARD_CONFIG__.validationPolicy) || {};
  const vp = {
    activeEpoch: _rawVp.activeEpoch || "2026",
    epochLabel: _rawVp.epochLabel || "Epoch 2026",
    holdoutStartDate: _rawVp.holdoutStartDate || "2026-01-01",
    devCutoffExpr: _rawVp.devCutoffExpr || "< 2026-01-01",
    holdoutCutoffExpr: _rawVp.holdoutCutoffExpr || ">= 2026-01-01",
    holdoutWindowLabel: _rawVp.holdoutWindowLabel || "Epoch 2026 Holdout (>=2026-01-01)"
  };

  window.QUANT_GUIDE_DATA = {
  archLayers: [
    {
      id: "interfaces",
      label: "外部互動與排程層",
      sub: "interfaces/ & scripts/",
      color: "#0284c7",
      badge: "操作入口",
      summary: "你平常真正會碰到、互動到的所有入口：視覺化儀表板、手機 Telegram 機器人、24/7 定時排程器與各種一鍵維運腳本。",
      why: "把「人機介面與排程」跟核心交易邏輯拆開，確保你用手機按一個 /kill 4 就能秒停系統，且網站可以同時跑在 GitHub Pages（靜態）與本地端（即時）。",
      files: [
        "interfaces/dashboard_api.py — 本地 FastAPI 戰情面板（127.0.0.1:8080）",
        "interfaces/static_exporter.py — 一鍵匯出去敏靜態網站給 GitHub Pages",
        "interfaces/scheduler.py — 24/7 自動同步數據湖、跑 1H/4H 策略閉環與情報排程",
        "interfaces/telegram_bot.py — 手機審批 HITL 下單、遠端調參與緊急停止",
        "interfaces/heartbeat.py — 外部死人開關，家中斷電斷網自動告警"
      ],
      rule: "本地服務一律只綁定 127.0.0.1，不裸露公網；手機透過 Tailscale 零信任私網檢視。"
    },
    {
      id: "harness",
      label: "通用 AI 安全底座與子代理",
      sub: "harness/ & agents/",
      color: "#7c3aed",
      badge: "AI 護欄大腦",
      summary: "管控 AI Agent 的通用作業系統：保護 KV-Cache 省錢、預算超標自動切換地端 Ollama、壓縮過長對話、紀錄長期記憶，並用「有界否決」讓 AI 幫忙把關風險。",
      why: "大型語言模型有幻覺與隨機性，不能直接交給它全權下單。這層把 AI 關在安全護欄裡：它只能分析情報、提出正反論證（Bull vs Bear）、否決危險交易，絕不能偷改倉位或繞過風控。",
      files: [
        "harness/policy_gateway.py — 外部工具閘道：遞迴封鎖高危參數與無窮迴圈熔斷",
        "harness/kill_switch.py — 免重啟四級緊急停止開關（寫入 .run/kill_switch.json）",
        "harness/hitl.py — 高風險操作暫停等待手機 15 分鐘內人工審批＋二次風控",
        "agents/llm_router.py — 雲端 Gemini 觸預算上限自動降級家中 Ollama",
        "agents/subagents/risk_auditor.py — 對抗式風控官（只輸出 APPROVE 或 VETO）"
      ],
      rule: "系統前綴禁止塞動態時間戳記（保 KV-Cache）；API 金鑰只透過 RuntimeContext 注入，絕不進 Prompt。"
    },
    {
      id: "mcp",
      label: "受限工具防火牆",
      sub: "mcp_servers/",
      color: "#d97706",
      badge: "不可越權介面",
      summary: "AI Agent 唯一能呼叫外部能力的橋樑（FastMCP 協定），將工具分為 Tier 0（唯讀查詢）、Tier 1（受限提案）、Tier 2（強制人工審批）。",
      why: "落實「不可表達的越權動作（Unrepresentable Actions）」——工具參數裡根本不存在 leverage、position_size、account_mode，AI 就算被提示詞注入也寫不出開槓桿的指令。",
      files: [
        "mcp_servers/market_mcp.py — Tier 0：查行情、查 Lakehouse 數據湖、跑回測摘要",
        "mcp_servers/onchain_mcp.py — Tier 0：鎖定 DuckDB 沙盒查鏈上 TVL 與穩定幣脫錨",
        "mcp_servers/portfolio_mcp.py — Tier 1：只能提交易訊號方向與停損價，口數由程式算"
      ],
      rule: "所有分析用 DuckDB 強制鎖死 enable_external_access=false，防止 SQL 跨目錄偷讀 .env。"
    },
    {
      id: "core",
      label: "100% 純確定性量化核心",
      sub: "core/ （零 LLM 紅線）",
      color: "#059669",
      badge: "核心資金引擎",
      summary: "整個專案最硬核、最可靠的純程式碼層：包含本地數據湖、零未來函數指標庫、多策略外掛、防偷看回測引擎、研究驗證漏斗、風險算口數與先對帳再下單執行器。",
      why: "交易訊號、回測績效、口數計算與對帳必須 100% 可重現、可數學驗證。自動化 CI 每次都會做 Python AST 靜態掃描，保證 core/ 底下絕對沒有匯入任何 LLM 套件。",
      files: [
        "core/data_hub/ — MarketDataHub 本地 Parquet 數據湖（11 大資料源＋防偷看 ASOF JOIN）",
        "core/indicators/polars_ta.py — 純 Polars 零未來函數技術指標（Donchian / EMA / ATR / Keltner 等）",
        "core/strategies/ — 三層隔離策略外掛（btc_4h_dtaf / eth_1h_kronos）與體檢調參引擎",
        "core/backtest/ — Next-Bar Open 引擎、2x 成本壓測、±20% 高原與 HoldoutSealedError 鎖",
        "core/research/ — 兩階段想法驗證漏斗（Stage 1 BH-FDR 統計檢定 → Stage 2 多空回測）",
        "core/risk/ & core/execution/ & core/reconcile.py — 機械算口數、連敗冷卻、先對帳再下單"
      ],
      rule: "嚴禁匯入任何 LLM SDK；策略與回測一律從 MarketDataHub 讀資料，禁止亂寫 ad-hoc 爬蟲。"
    },
    {
      id: "config_data",
      label: "單一真相設定檔與資料資產",
      sub: "config/ · data/ · ml/ · skills/",
      color: "#475569",
      badge: "組態與資料層",
      summary: "所有風控紅線、策略參數、資料集清單、AI 領域技能與可選機器學習管線（Kronos）都在這裡集中管理。",
      why: "讓你不用翻程式碼就能看懂與調整規則。修改任何設定都要走 Git 版控或受控審批佇列，改錯還能一鍵回滾。",
      files: [
        "config/mandate.yaml — 全系統風控憲法（預設 paper 模式、單筆 0.5%、日 2% / 週 5% 熔斷、零槓桿）",
        "config/strategies/*.yaml — 每個策略的獨立參數與模式覆寫（支援樂觀鎖與自動備份）",
        "config/datasets.yaml — 數據湖 11 大資料源清單（5m~1d K 線、CVD、期現基差、資金費率、OI、鏈上、總經）",
        "skills/*/SKILL.md & .agents/skills/*/SKILL.md — Runtime 漸進揭露技能（<= 500 行）與 IDE 研發 SOP 分工",
        "ml/kronos/ — 選用的本地化時序預測模型（Git LFS 隔離，不影響輕量離線 CI）"
      ],
      rule: ".env 與 data/lakehouse/ 永遠留在 .gitignore 本機端，絕不提交至 GitHub。"
    }
  ],

  safetyContracts: [
    {
      title: "1. 不可表達的越權動作",
      badge: "MCP Schema 強制把關",
      tone: "ok",
      desc: "AI 工具簽章徹底移除 position_size、leverage、account_mode。倉位大小一律由 core/risk/risk_manager.py 依 mandate.yaml 機械計算。"
    },
    {
      title: "2. 有界否決與非對稱新聞原則",
      badge: "Bounded Veto",
      tone: "accent",
      desc: "交易訊號必須由確定性策略觸發；利多新聞永遠無法單獨開倉，但遇總經黑窗、資料過時、相關性超標或穩定幣脫錨時 AI 風控官必 100% 否決。"
    },
    {
      title: "3. 先對帳、再行動",
      badge: "Reconcile-Before-Act",
      tone: "warn",
      desc: "每次排程執行前先核對交易所實際持倉與本地紀錄；只要有一絲不符或 API 失聯，立刻觸發 Level 4 全域唯讀停機並推播告警。"
    },
    {
      title: "4. 雙重防偷看與盲測保護鎖",
      badge: "HoldoutSealedError",
      tone: "violet",
      desc: `開發調參強制鎖死在現行紀元開發期（${vp.epochLabel}：${vp.devCutoffExpr}），必須通過 2 倍成本壓測與 ±20% 參數高原，才能「單次開箱」${vp.holdoutWindowLabel} 盲測，防止過擬合自欺。`
    }
  ],

  killSwitchLevels: [
    { level: "Level 1", title: "禁用單一工具", desc: "僅停用某個異常 MCP 工具，其餘監控與策略照常運作。" },
    { level: "Level 2", title: "禁用單一子代理", desc: "隔離發生異常的 AI 子代理（例如暫停特定分析代理）。" },
    { level: "Level 3", title: "凍結指定策略", desc: "停止單一策略的所有新開倉寫入，但保留既有停損保護與監控。" },
    { level: "Level 4", title: "全域緊急唯讀", desc: "秒級阻斷所有交易寫入動作，僅保留唯讀查詢與告警（手機發 /kill 4 免重啟立即生效）。" }
  ],

  topologyNodes: [
    {
      id: "N1",
      title: "節點 1：公司電腦",
      role: "100% 離線安全開發",
      desc: "使用 VS Code / Antigravity 寫程式與跑 390+ 項離線 Mock 單元測試與黃金軌跡評測（AGENT_ENV=ci_offline），完全不連真實交易所、不放真實 .env。"
    },
    {
      id: "N4",
      title: "節點 4：GitHub Private Repo",
      role: "版本中心與自動 CI",
      desc: "保存所有私有原始碼並自動跑 ruff + mypy --strict + pytest + 黃金軌跡評測；另透過純靜態匯出庫發布去敏後的 github.io 儀表板。"
    },
    {
      id: "N2",
      title: "節點 2：家中常駐 Windows 桌機",
      role: "數據湖 ＋ 24/7 執行核心",
      desc: "存放 550 萬筆本地 Parquet 數據湖，運行 Docker（PostgreSQL + Arize Phoenix + 24/7 排程器）與本地免費 Ollama 備援模型。"
    },
    {
      id: "N3",
      title: "節點 3：你的手機",
      role: "Telegram 審批 ＋ Tailscale 監控",
      desc: "單一白名單 User ID 接收 Bull/Bear 進場審批卡、遠端調參核准、一鍵 /kill 4 急停，並透過 Tailscale 零信任私網安全連回家中 :8080 面板。"
    }
  ],

  lifecycles: {
    research: {
      title: "流程 A：從一個交易想法到正式策略（研究與回測流程）",
      subtitle: "避免「看圖說故事」與過擬合——每個想法都必須經過數據湖 → 統計漏斗 → 2x 壓測 → 高原檢驗 → 盲測開箱。",
      steps: [
        {
          title: "1. 拉齊本地數據湖",
          where: "core/data_hub/ · scripts/manage_data.py",
          desc: "用 manage_data.py sync 把現貨/永續 K 線、資金費率、OI、鏈上與總經數據落盤至 data/lakehouse/（SQLite 追蹤水位線＋分區 Parquet）。"
        },
        {
          title: "2. 兩階段想法驗證漏斗",
          where: "core/research/event_study.py · signal_backtest.py",
          desc: "先跑 Stage 1 事件統計檢定（Next-Bar Open + BH-FDR 多重檢定校正），刷掉偽訊號；通過者才進 Stage 2 策略回測，不通過就誠實證偽留紀錄。"
        },
        {
          title: "3. 建立隔離策略外掛",
          where: "scripts/new_strategy.py · config/strategies/*.yaml",
          desc: "一鍵生成新策略骨架，強制零 LLM、預設 paper 模式與獨立狀態目錄，絕不干擾現有策略。"
        },
        {
          title: "4. 開發期 2x 壓測＋±20% 高原",
          where: "core/backtest/engine.py · diagnostics.py",
          desc: `鎖在現行紀元開發期（${vp.epochLabel}：${vp.devCutoffExpr}），要求 2 倍手續費滑價下 Sharpe ≥ 0.8、PF ≥ 1.2，且參數加減 20% 仍維持高原不崩潰。`
        },
        {
          title: "5. 單次開箱保留期與視覺化發布",
          where: "scripts/export_dashboard_site.py",
          desc: `凍結參數後單次驗證保留期（${vp.holdoutCutoffExpr}），再用一鍵腳本更新這份儀表板檢視完整圖表、月度熱力圖與體檢建議。`
        }
      ]
    },
    runtime: {
      title: "流程 B：24/7 自動交易與多層風控閉環（實盤／模擬倉運行）",
      subtitle: "每一根 1H / 4H K 線收盤時，系統依序通過 6 道關卡，確保出錯時寧可不賺也絕不爆倉。",
      steps: [
        {
          title: "1. K 線收盤觸發與先對帳",
          where: "interfaces/scheduler.py · core/reconcile.py",
          desc: "排程器先增量更新最新 K 線，立刻核對交易所實際持倉與本地 JSON 帳本；只要不符就立即觸發 Level 4 急停並告警手機。"
        },
        {
          title: "2. 確定性策略算訊號與移停損",
          where: "core/strategies/ · core/execution/",
          desc: "若已持倉，優先自動執行追蹤停損上移或平倉出場（減風險動作 100% 自動免人工等待）；若空手則檢驗是否出現買進候選訊號。"
        },
        {
          title: "3. 連敗冷卻與組合風控折減",
          where: "core/risk/portfolio_allocator.py",
          desc: "檢查該策略是否觸發連敗停損冷卻鎖（StoplossGuard），並依當前市場波動率與跨策略相關性自動向下縮放風險係數（只降不升 <= 1.0）。"
        },
        {
          title: "4. AI 風控官正反論證（有界否決）",
          where: "agents/subagents/risk_auditor.py",
          desc: "注入當下波動率、8H 資金費率與相關持倉數，整理 [Bull 支持依據] 與 [Bear 潛在風險]；遇黑窗或脫錨直接 VETO 擋單。"
        },
        {
          title: "5. Telegram HITL 審批＋二次風控",
          where: "interfaces/telegram_bot.py · harness/hitl.py",
          desc: "推播圖卡至手機等待你 15 分鐘內按下核准（Paper 影子倉可設自動放行）；核准當下再由 RiskManager 依最新淨值重算口數並檢查日/週回撤。"
        },
        {
          title: "6. 冪等下單與盤後結構化復盤",
          where: "core/execution/brokers.py · post_trade_reviewer.py",
          desc: "用確定性 clientOrderId 防止重複下單並記錄不可竄改稽核日誌；盤後比對滑價與 MAE/MFE，規則改進建議只進 /memories/proposed/ 待你審核。"
        }
      ]
    }
  },

  directories: [
    { path: "core/data_hub/", tag: "數據核心", role: "統一量化數據湖", desc: "SQLite WAL 元數據索引＋按年分區 Parquet，內建 11 大資料源外掛（現貨/永續 K 線、CVD、期現基差、資金費率、OI、鏈上 TVL/穩定幣、總經），含無未來函數重取樣與 ASOF JOIN 對齊。" },
    { path: "core/strategies/", tag: "策略核心", role: "多策略外掛與調參引擎", desc: "包含 StrategyRegistry、BTC-4H-DTAF、ETH-1H-Kronos、確定性體檢器（diagnostics.py）與樂觀鎖原子調參/回滾模組（tuning.py）。" },
    { path: "core/backtest/", tag: "回測核心", role: "防偷看回測與 QuantStats 歸因", desc: "Next-Bar Open 成交、盤中跳空停損、2x 成本壓測、±20% 高原、選配 8H 永續資金費率扣減，以及 Sortino/Calmar/MAE-MFE/月度熱力矩陣。" },
    { path: "core/research/", tag: "研究核心", role: "兩階段通用想法驗證漏斗", desc: "Stage 1 零 SciPy 高精度 t 檢定與 BH-FDR 多重校正；Stage 2 多空 1x 確定性策略回測與三種出場對決（含永續資費驗證管線）。" },
    { path: "core/risk/ & execution/", tag: "風控執行", role: "算口數、組合風控與券商轉接", desc: "RiskManager 機械算口數、PortfolioRiskAllocator 波動/相關性折減與連敗冷卻、Paper/Testnet/CanaryLiveBroker、先對帳再行動（reconcile.py）。" },
    { path: "harness/", tag: "AI 底座", role: "五種 Context 與安全控制面", desc: "Skills 漸進揭露、KV-Cache 穩定前綴、RuntimeContext 憑證去敏、20k 大輸出卸載與 85% 裁剪壓縮、PolicyGateway、KillSwitch 與 HITL。" },
    { path: "agents/", tag: "AI 代理", role: "主編排器與領域子代理", desc: "LangGraph StateGraph 編排器、LiteLLM 預算自動降級路由器，以及情報員、量化分析師、風控覆核官、盤後復盤師、調參顧問與組合架構師 6 大子代理。" },
    { path: "mcp_servers/", tag: "安全介面", role: "FastMCP 受限工具伺服器", desc: "提供行情、Lakehouse 查詢、鎖定 DuckDB 鏈上沙盒與受限訊號提案工具，徹底隔離高危下單參數。" },
    { path: "interfaces/", tag: "操作介面", role: "儀表板、排程與 Telegram", desc: "FastAPI 戰情面板（dashboard_api.py）、靜態網站匯出器（static_exporter.py）、24/7 排程器（scheduler.py）、Telegram 控制器與外部死人開關。" },
    { path: "config/", tag: "設定真相", role: "風控憲法與策略組態", desc: "mandate.yaml（風控紅線）、models.yaml（模型預算）、datasets.yaml（數據源清單）、watchlist.yaml 與各策略專屬 YAML。" },
    { path: "scripts/", tag: "維運工具", role: "一鍵 CLI 腳本集", desc: "manage_data.py、export_dashboard_site.py、new_strategy.py、run_dtaf_stage_b_backtest.py、run_funding_idea_validation.py、kronos_pipeline.py、preflight_live_check.py。" },
    { path: "ml/kronos/", tag: "選用 ML", role: "本地化時序預測管線", desc: "選用 PyTorch 依賴隔離（uv sync --extra ml），修復上游時間洩漏並採 Git LFS 追蹤權重，供混合策略離線生成預測快取。" },
    { path: "reports/ & docs/", tag: "知識文件", role: "實證報告、規格書與帳本", desc: "存放回測與研究驗證報告（.md/.json）、完整系統文件、各策略 plan.md 與實驗紀錄 trial_ledger.csv。" },
    { path: "tests/ & evals/", tag: "品質把關", role: "離線單元測試與黃金評測", desc: "100% 離線執行（AGENT_ENV=ci_offline），涵蓋 AST 零 LLM 掃描、安全閘道、數據湖、策略引擎與 27 題黃金軌跡 pass^3 評測。" }
  ],

  commands: [
    {
      category: "數據湖維護",
      title: "📥 檢查與增量同步本地數據湖（家中桌機）",
      desc: "查看目前本地 Parquet 數據湖覆蓋範圍，或增量拉取最新行情、資金費率、鏈上與總經資料。",
      code: "uv run python scripts/manage_data.py status\nuv run python scripts/manage_data.py sync --no-repair-gaps\nuv run python scripts/manage_data.py verify"
    },
    {
      category: "儀表板與部署",
      title: "🌐 自動偵測新策略結果並同步更新 GitHub Pages",
      desc: "各回測腳本跑完已會自動觸發；也可手動執行 --auto（有變動才推）或 --watch（持續監控自動推），原 Repo 保持 Private。",
      code: "uv run python scripts/export_dashboard_site.py --auto\nuv run python scripts/export_dashboard_site.py --watch"
    },
    {
      category: "儀表板與部署",
      title: "💻 啟動本地即時戰情室（解鎖調參與 Kill Switch）",
      desc: "日後轉移至本地端運行時，啟動 FastAPI 伺服器並瀏覽 http://127.0.0.1:8080（與本頁共用介面，額外解鎖即時重算、審批與急停）。",
      code: "uv run uvicorn interfaces.dashboard_api:app --host 127.0.0.1 --port 8080"
    },
    {
      category: "研究與回測",
      title: "📈 執行策略回測與研究想法驗證漏斗",
      desc: "直接從本地數據湖執行 BTC-4H-DTAF 開發期壓測，或跑永續資金費率全組合驗證漏斗。",
      code: "uv run python scripts/run_dtaf_stage_b_backtest.py\nuv run python scripts/run_funding_idea_validation.py --dev-only"
    },
    {
      category: "擴充新策略",
      title: "🧩 一鍵建立全新隔離策略外掛骨架",
      desc: "自動生成零 LLM 策略程式碼、YAML 設定檔與文件目錄，預設紙上模擬（paper）絕不影響既有策略。",
      code: "uv run python scripts/new_strategy.py eth_4h_trend_v1 --symbol ETH/USDT --timeframe 4h"
    },
    {
      category: "品質驗證",
      title: "✅ 每次提交程式碼前的 100% 離線品質檢核",
      desc: "同時跑程式碼風格、嚴格型別檢查、全套離線單元測試與上線前護欄檢核（公司電腦也能安全跑）。",
      code: "$env:AGENT_ENV=\"ci_offline\"\nuv run ruff check .\nuv run mypy harness agents mcp_servers core interfaces scripts ml\nuv run pytest tests/ evals/ -v"
    },
    {
      category: "手機遠端控制",
      title: "📱 Telegram Bot 日常監控與緊急操控指令",
      desc: "家中桌機啟動常駐服務後，在手機 Telegram 直接傳送以下指令即可檢視、調參或急停。",
      code: "/status\n/strategies\n/diagnose btc_4h_dtaf_v1\n/propose btc_4h_dtaf_v1 initial_stop_atr_mult=2.8\n/kill 4"
    }
  ],

  roadmap: [
    {
      phase: "Phase 0–1",
      status: "done",
      badge: "已完成",
      title: "通用 AI 安全底座與 Monorepo 骨幹",
      items: [
        "五種 Context 工程（KV-Cache 前綴保護、憑證去敏、20k 卸載、85% 裁剪、記憶 Write Gate）",
        "PolicyGateway 禁高危參數、四級免重啟 Kill Switch、LangGraph HITL",
        "100% 離線 CI 與黃金軌跡評測（pass^3 = 100%）"
      ]
    },
    {
      phase: "Phase 2 + Lakehouse",
      status: "done",
      badge: "已完成",
      title: "數據湖、情報管線與策略研發體系",
      items: [
        "MarketDataHub 11 大外掛資料源（本機逾 550 萬筆 Parquet 數據）",
        "BTC-4H-DTAF v1.1.0 開發期 2x 壓測＋7/7 高原全過",
        "ETH-1H-Kronos 混合管線 ＋ 兩階段通用想法驗證漏斗",
        "雙模式儀表板（GitHub Pages 靜態展示 ⇄ 本地即時戰情室）"
      ]
    },
    {
      phase: "Phase 3（下一步）",
      status: "next",
      badge: "實機驗證中",
      title: "家中桌機 44 天常駐影子期與模擬倉",
      items: [
        "14 天影子期：驗證 24/7 三層排程成功率 >= 99%、死人開關與雲端成本控管",
        "30 天 Paper 模擬倉：驗證 0 未處理崩潰、0 對帳漏攔、每日復盤準時產出",
        "每週末使用 weekly_review_bundle.py 進行結構化復盤"
      ]
    },
    {
      phase: "Phase 4（最終階段）",
      status: "pending",
      badge: "嚴格鎖定",
      title: "極小資金灰度實盤（2%–5%）",
      items: [
        "幣安 API 強制綁定中華電信固定 IP 並關閉提幣權限",
        "通過 preflight_live_check.py 單鍵 Go/No-Go 檢核",
        "獨立 PR 才允許切換 mandate.yaml 為 live，嚴禁槓桿"
      ]
    }
  ]
  };
})();
