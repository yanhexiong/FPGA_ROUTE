(() => {
  "use strict";

  const R = window.ROUTE;
  const STAGES = R.stages;
  const BRANCH = R.branch;
  const ALL = [...STAGES, BRANCH];
  const SVGNS = "http://www.w3.org/2000/svg";
  const LS_KEY = "fpga-route-state";
  // 部署在公网域名上时没有本地服务，只用浏览器存储
  const HOSTED = !/^(localhost|127\.0\.0\.1|\[::1\]|)$/.test(location.hostname);
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  let state = { checks: {}, contract: {}, notes: {}, general: "", bookmarks: {}, reads: {} };
  let serverOK = false;
  let activeTarget = "";
  let activeReadingStageId = "";
  const expandedToc = new Set();
  const TOC_COLLAPSE_KEY = "fpga-route-toc-collapsed";

  // ---------- helpers ----------
  const $ = (sel, root = document) => root.querySelector(sel);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const taskKey = (s, i) => {
    const t = s.tasks[i];
    return t && t.id ? `${s.id}-${t.id}` : `${s.id}-${i}`;
  };
  const code = (s) => (s.branch ? "CU" : `S${STAGES.indexOf(s)}`);
  const stageLabel = (s) => (s.branch ? "CU · 可选支线" : `S${STAGES.indexOf(s)} · 阶段 ${STAGES.indexOf(s)}`);
  const taskCode = (s, i) => {
    const t = s.tasks[i];
    return t && t.code ? t.code : `${code(s)}-${String(i + 1).padStart(2, "0")}`;
  };
  const taskLab = (t) => (t && t.how && t.how.lab) || (t && t.lab) || "";
  const layerText = (s) => s.layers.join(" ");
  const isDone = (s) => { const p = progress(s); return p.done === p.total; };
  // 当前阶段：第一个还没勾完的主线阶段
  const currentStage = () => STAGES.find((s) => !isDone(s)) || null;

  const sum = (arr) => arr.reduce((a, b) => a + b, 0);
  // 按勾选比例估算已完成的小时数
  function doneHours(s) {
    const p = progress(s);
    return (s.hours * p.done) / p.total;
  }
  // 选做任务（t.opt）不计入进度：没有对应开发板的读者也能走完整条主线
  function progress(s) {
    const req = s.tasks.map((t, i) => [t, i]).filter(([t]) => !t.opt);
    const done = req.filter(([, i]) => state.checks[taskKey(s, i)]).length;
    return { done, total: req.length };
  }
  function el(tag, attrs = {}, parent) {
    const n = document.createElementNS(SVGNS, tag);
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
    if (parent) parent.appendChild(n);
    return n;
  }

  // ---------- route map ----------
  function mapLayout(mode) {
    if (mode === "wide") {
      const bw = 196, bh = 112, xs = [40, 272, 504, 736, 968];
      const topY = 60, botY = 304;
      const blocks = STAGES.map((_, i) => ({
        x: i < 5 ? xs[i] : xs[9 - i],
        y: i < 5 ? topY : botY,
        w: bw, h: bh,
      }));
      // 支线挂在 S8 下方，用虚线接出
      const s8 = blocks[8];
      const branch = { x: s8.x, y: botY + bh + 60, w: bw, h: bh };
      return {
        mode, W: 1204, H: branch.y + bh + 28, blocks, branch, branchFrom: 8,
        boundaryY: (topY + bh + botY) / 2,
        labels: [{ x: 40, y: 38, cls: "sim", t: "基础阶段：仿真为主，穿插上板实验" }, { x: 40, y: 284, cls: "board", t: "部署阶段：模型上板运行" }],
      };
    }
    const bw = 300, bh = 92, x = 30, gap = 34, cut = 90;
    const blocks = STAGES.map((_, i) => ({ x, y: 52 + i * (bh + gap) + (i >= 5 ? cut : 0), w: bw, h: bh }));
    const b4 = blocks[4], b5 = blocks[5];
    const branch = { x, y: blocks[9].y + bh + 64, w: bw, h: bh };
    return {
      mode, W: 360, H: branch.y + bh + 30, blocks, branch, branchFrom: 9,
      boundaryY: (b4.y + b4.h + b5.y) / 2,
      labels: [{ x: 30, y: 32, cls: "sim", t: "基础阶段：仿真为主，穿插上板实验" }, { x: 30, y: b5.y - 16, cls: "board", t: "部署阶段：模型上板运行" }],
    };
  }

  // 标题过长时按比例缩小字号，保证不溢出模块
  function fitText(t, maxW) {
    const w = t.getComputedTextLength();
    if (w > maxW) t.style.fontSize = (17 * maxW / w).toFixed(1) + "px";
  }

  // Manhattan segment between consecutive blocks: they always share a row or a column.
  function wireBetween(a, b) {
    const acx = a.x + a.w / 2, acy = a.y + a.h / 2, bcx = b.x + b.w / 2, bcy = b.y + b.h / 2;
    if (Math.abs(acy - bcy) < 1) {
      return bcx > acx ? [a.x + a.w, acy, b.x, bcy] : [a.x, acy, b.x + b.w, bcy];
    }
    return bcy > acy ? [acx, a.y + a.h, bcx, b.y] : [acx, a.y, bcx, b.y + b.h];
  }

  function drawFabric(svg, L) {
    const defs = el("defs", {}, svg);
    // 7 列 CLB + 1 列 BRAM + 1 列 DSP，近似真实 FPGA 的列式布局
    const pat = el("pattern", { id: "fabric", width: 108, height: 60, patternUnits: "userSpaceOnUse" }, defs);
    for (let c = 0; c < 9; c++) {
      const px = c * 12 + 2;
      if (c === 7) { el("rect", { x: px, y: 2, width: 8, height: 56, rx: 1, class: "fab-bram" }, pat); continue; }
      if (c === 8) {
        el("rect", { x: px, y: 2, width: 8, height: 26, rx: 1, class: "fab-dsp" }, pat);
        el("rect", { x: px, y: 32, width: 8, height: 26, rx: 1, class: "fab-dsp" }, pat);
        continue;
      }
      for (let r = 0; r < 5; r++) el("rect", { x: px, y: r * 12 + 2, width: 8, height: 8, rx: 1, class: "fab-clb" }, pat);
    }
    el("rect", { x: 0, y: 0, width: L.W, height: L.H, fill: "url(#fabric)", opacity: 0.5 }, svg);
    el("rect", { x: 0, y: 0, width: L.W, height: L.boundaryY, class: "domain-sim" }, svg);
    el("rect", { x: 0, y: L.boundaryY, width: L.W, height: L.H - L.boundaryY, class: "domain-board" }, svg);
    el("line", { x1: 0, y1: L.boundaryY, x2: L.W, y2: L.boundaryY, class: "boundary" }, svg);
    for (const lb of L.labels) {
      const t = el("text", { x: lb.x, y: lb.y, class: `domain-label ${lb.cls}` }, svg);
      t.textContent = lb.t;
    }
  }

  function renderMap() {
    const svg = $("#route-map");
    const mode = window.innerWidth >= 760 ? "wide" : "narrow";
    const L = mapLayout(mode);
    const title = svg.querySelector("title");
    svg.innerHTML = "";
    svg.appendChild(title);
    svg.setAttribute("viewBox", `0 0 ${L.W} ${L.H}`);
    drawFabric(svg, L);

    // signal pulse runs through block centres, underneath the blocks
    const pts = L.blocks.map((b) => [b.x + b.w / 2, b.y + b.h / 2]);
    const pulse = el("path", { d: "M" + pts.map((p) => p.join(",")).join(" L"), class: "pulse" }, svg);

    // wires
    const wires = el("g", {}, svg);
    for (let i = 0; i < L.blocks.length - 1; i++) {
      const [x1, y1, x2, y2] = wireBetween(L.blocks[i], L.blocks[i + 1]);
      const p = progress(STAGES[i]);
      const lit = p.done === p.total ? " lit" : "";
      el("line", { x1, y1, x2, y2, class: "wire" + lit }, wires);
      el("circle", { cx: x1, cy: y1, r: 4, class: "via" + lit }, wires);
      el("circle", { cx: x2, cy: y2, r: 4, class: "via" + lit }, wires);

      // 从基础进入部署 = 跨时钟域：在跨越边界的那根线上画一个两级同步器
      if (i === 4) {
        const cx = x1, by = L.boundaryY;
        el("rect", { x: cx - 9, y: by - 21, width: 18, height: 16, rx: 2, class: "sync-ff" }, wires);
        el("rect", { x: cx - 9, y: by + 5, width: 18, height: 16, rx: 2, class: "sync-ff" }, wires);
        const tx = mode === "wide" ? cx - 22 : cx + 22, anchor = mode === "wide" ? "end" : "start";
        const t1 = el("text", { x: tx, y: by - 3, "text-anchor": anchor, class: "sync-label" }, wires);
        t1.textContent = "进入部署";
        const t2 = el("text", { x: tx, y: by + 15, "text-anchor": anchor, class: "sync-sub" }, wires);
        t2.textContent = "从电路到模型";
      }
    }

    // 支线：虚线接出
    {
      const from = L.blocks[L.branchFrom], b = L.branch;
      const cx = from.x + from.w / 2;
      const p = progress(BRANCH);
      el("line", { x1: cx, y1: from.y + from.h, x2: cx, y2: b.y, class: "wire branch-wire" + (p.done === p.total ? " lit" : "") }, wires);
      const lt = el("text", { x: cx + 14, y: (from.y + from.h + b.y) / 2 + 5, class: "branch-label" }, wires);
      lt.textContent = "可选支线，穿插在 S8–S9 期间";
    }

    // 开始需要开发板的位置
    {
      const ai = R.labBoard.neededFrom, b = L.blocks[ai];
      const at = el("text", { x: b.x, y: b.y + b.h + 21, class: "arrive-label" }, wires);
      at.textContent = `从 S${ai} 起需要 EdgeBoard FZ5D`;
    }

    // blocks
    STAGES.forEach((s, i) => drawBlock(svg, s, L.blocks[i], mode));
    drawBlock(svg, BRANCH, L.branch, mode);

    return pulse;
  }

  function drawBlock(svg, s, b, mode) {
    const p = progress(s);
    const g = el("g", {
      class: `map-block ${s.domain}${p.done === p.total ? " done" : ""}${s === currentStage() ? " current" : ""}`,
      tabindex: 0, role: "link",
      "aria-label": `${stageLabel(s)}：${s.title}，层次：${s.layers.join("、")}，已完成 ${p.done}/${p.total}`,
    }, svg);
    el("rect", { x: b.x, y: b.y, width: b.w, height: b.h, rx: 4, class: "blk" }, g);
    const pad = 16, narrow = mode === "narrow";
    const n = el("text", { x: b.x + pad, y: b.y + (narrow ? 24 : 26), class: "num" }, g);
    n.textContent = s === currentStage() ? `${code(s)}　当前` : code(s);
    // 层次标签：宽屏放右上角，窄屏放在 meta 行右侧
    const lt = el("text", { x: b.x + b.w - pad, y: b.y + (narrow ? 54 : 26), "text-anchor": "end", class: "lyr" }, g);
    lt.textContent = layerText(s);
    const tx = b.x + pad + (narrow ? (s.branch ? 40 : 32) : 0);
    const t = el("text", { x: tx, y: b.y + (narrow ? 24 : 56), class: "ttl" }, g);
    t.textContent = s.short;
    fitText(t, b.x + b.w - pad - tx);
    const m = el("text", { x: b.x + pad, y: b.y + (narrow ? 54 : 82), class: "meta" }, g);
    m.textContent = `约 ${s.hours} 小时　${p.done}/${p.total}`;
    const bwid = b.w - pad * 2;
    el("rect", { x: b.x + pad, y: b.y + b.h - 16, width: bwid, height: 3, rx: 1.5, class: "bar-bg" }, g);
    el("rect", { x: b.x + pad, y: b.y + b.h - 16, width: (bwid * p.done) / p.total, height: 3, rx: 1.5, class: "bar" }, g);
    const go = () => document.getElementById(s.id).scrollIntoView({ block: "start" });
    g.addEventListener("click", go);
    g.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); go(); } });
  }

  function playPulse(pulse) {
    if (reduceMotion || !pulse.animate) return;
    const len = pulse.getTotalLength();
    pulse.style.opacity = 1;
    pulse.style.strokeDasharray = `56 ${len + 56}`;
    const a = pulse.animate(
      [{ strokeDashoffset: 56 }, { strokeDashoffset: -len }],
      { duration: 3400, easing: "cubic-bezier(.45,.05,.35,1)", delay: 300, fill: "both" }
    );
    a.onfinish = () => { pulse.style.opacity = 0; };
  }

  // ---------- planner ----------
  function renderPlanner() {
    const total = sum(STAGES.map((s) => s.hours));
    const done = Math.round(sum(STAGES.map(doneHours)));
    const cur = currentStage();
    $("#plan-out").innerHTML =
      `整条主线预计约 <strong>${total} 小时</strong>。按已勾选的任务估算，已完成约 <strong>${done} 小时</strong>，剩余约 ${total - done} 小时` +
      (cur ? `，当前在 <strong>S${STAGES.indexOf(cur)} ${esc(cur.short)}</strong>。` : "。") +
      `主线统一以实验室的 <strong>EdgeBoard FZ5D（XCZU5EV，8 GB DDR4）</strong> 为唯一目标开发板，S1 起就穿插上板实验，不必等到 S5；标有“选做”的进阶任务不计入主线进度（板卡参数见<a href="#boards">实验室开发板</a>）。` +
      `可选的 CUDA 支线另需约 ${BRANCH.hours} 小时，不计入主线。` +
      `<br>按<a href="#harness">和 AI 助手的分工</a>把重复性工作交出去，主线预计还能省约 <strong>${aiSaveTotal()} 小时</strong>，主要省在 S5 以后的工程胶水和实验脚本上。` +
      `终点指标：S9 在 FZ5D 上跑通 0.35B–0.5B INT4 解码，先达到双 HP 口（8 GB/s 上限）下 <strong>15–22 tok/s</strong> 的稳态基准，高带宽多口优化后再冲 <strong>30–45+ tok/s</strong>（见 <a href="#s9">S9 带宽与解码预期表</a>）。`;
    $("#hour-bar").innerHTML = STAGES.map((s, i) => {
      const pct = Math.round((doneHours(s) / s.hours) * 100);
      return `<a class="hb-seg ${s.domain}" href="#${s.id}" style="flex-grow:${s.hours}" title="S${i} ${esc(s.short)}：约 ${s.hours} 小时">
        <span class="hb-fill" style="width:${pct}%"></span>
        <span class="hb-txt"><b>S${i}</b> ${s.hours}h</span></a>`;
    }).join("");
  }

  const aiSaveTotal = () => sum(STAGES.map((s) => s.aiSave || 0));

  // ---------- stages ----------
  const HARNESS_COLS = [["self", "自己动手"], ["ai", "交给 AI，你来验收"], ["skip", "别做或少做"]];
  function harnessBlock(s) {
    if (!s.harness) return "";
    const cols = HARNESS_COLS.map(([k, name]) => `<div class="hn-col hn-${k}"><p class="hn-name">${name}</p>
      <ul>${s.harness[k].map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div>`).join("");
    return `<p class="h4">和 AI 助手的分工${s.aiSave ? `<span class="hn-save">预计省约 ${s.aiSave} 小时</span>` : ""}</p>
      <div class="harness-grid">${cols}</div>`;
  }
  function targetsBlock(s) {
    const t = s.targets;
    if (!t) return "";
    return `<p class="h4">${esc(t.title)}</p>
      <div class="table-scroll"><table class="targets">
        <thead><tr>${t.head.map((h) => `<th>${esc(h)}</th>`).join("")}</tr></thead>
        <tbody>${t.rows.map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join("")}</tr>`).join("")}</tbody>
      </table></div>
      <p class="targets-note">${esc(t.note)}</p>`;
  }
  function concept(c) {
    const i = c.indexOf("：");
    return i > 0 && i < 24 ? `<b>${esc(c.slice(0, i))}</b>：${esc(c.slice(i + 1))}` : esc(c);
  }

  function envChip(s, t) {
    if (t.gpu) return `<span class="chip gpu" title="需要在 NVIDIA GPU 上运行">需 GPU</span>`;
    if (t.board) return `<span class="chip board" title="需要在 EdgeBoard FZ5D 开发板上运行验证">需上板</span>`;
    if (t.kind === "read") return `<span class="chip read">阅读</span>`;
    if (t.kind === "analysis") return `<span class="chip analysis">建模/分析</span>`;
    return `<span class="chip sim">${s.branch ? "只需电脑" : "仅电脑仿真"}</span>`;
  }

  const readKey = (s, i) => `${s.id}-r${i}`;
  function readProgress(s) {
    const list = s.reading || [];
    const done = list.filter((_, i) => state.reads && state.reads[readKey(s, i)]).length;
    return { done, total: list.length };
  }
  const levelClass = (lvl) => (lvl === "必读" ? "must" : lvl === "进阶" ? "adv" : "ref");

  // 阶段阅读清单入口条（屏幕上点击打开二级窗口；打印时渲染紧凑阅读表）
  function readingBlock(s) {
    if (!s.reading || !s.reading.length) return "";
    const rp = readProgress(s);
    const mustCount = s.reading.filter((r) => r.level === "必读").length;
    const preview = s.reading.filter((r) => r.level === "必读").slice(0, 2).map((r) => r.name).join("；");
    const printRows = s.reading.map((r) => `<tr>
      <td><span class="rd-lvl rd-lvl-${levelClass(r.level)}">${esc(r.level)}</span></td>
      <td>${r.url ? `<a href="${esc(r.url)}" target="_blank" rel="noopener">${esc(r.name)}</a>` : esc(r.name)}${r.zh ? `<span class="zh-tag">中文</span>` : ""}</td>
      <td>${esc(r.scope || "")}</td>
      <td>${esc(r.focus || "")}</td>
    </tr>`).join("");
    return `<div class="reading-bar" id="${s.id}-reading">
      <div class="reading-bar-main">
        <div class="reading-bar-title">
          <strong>推荐阅读清单</strong>
          <span class="reading-bar-meta" data-read-meta="${s.id}">共 ${rp.total} 份（含 ${mustCount} 份必读）· 已读 ${rp.done}/${rp.total}</span>
        </div>
        ${preview ? `<p class="reading-bar-preview">优先阅读：${esc(preview)}${mustCount > 2 ? " 等" : ""}</p>` : ""}
      </div>
      <button type="button" class="reading-open-btn" data-open-reading="${s.id}">查看阅读清单</button>
    </div>
    <div class="reading-print">
      <p class="h4">推荐阅读清单（书籍与资料指引）</p>
      <table class="rd-table">
        <thead><tr><th>级别</th><th>书籍 / 资料</th><th>建议阅读范围</th><th>阅读重点</th></tr></thead>
        <tbody>${printRows}</tbody>
      </table>
    </div>`;
  }

  function renderReadingModal(stageId) {
    const s = ALL.find((x) => x.id === stageId);
    if (!s || !s.reading || !s.reading.length) return;
    activeReadingStageId = stageId;
    const rp = readProgress(s);
    const kicker = $("#reading-modal-kicker");
    const title = $("#reading-modal-title");
    const prog = $("#reading-modal-progress");
    const body = $("#reading-modal-body");
    if (kicker) kicker.textContent = `${stageLabel(s)} · 书籍与资料指引`;
    if (title) title.textContent = `${s.title} — 阅读清单`;
    if (prog) prog.textContent = `已读 ${rp.done}/${rp.total}`;
    if (body) {
      const items = s.reading.map((r, i) => {
        const k = readKey(s, i);
        const checked = !!(state.reads && state.reads[k]);
        const nameHtml = r.url
          ? `<a href="${esc(r.url)}" target="_blank" rel="noopener">${esc(r.name)}</a>`
          : `<span>${esc(r.name)}</span>`;
        return `<li class="rd-item${checked ? " is-read" : ""}">
          <label class="rd-check-wrap">
            <input type="checkbox" data-read="${k}" data-read-stage="${s.id}" ${checked ? "checked" : ""}>
            <div class="rd-item-content">
              <div class="rd-item-head">
                <span class="rd-lvl rd-lvl-${levelClass(r.level)}">${esc(r.level)}</span>
                <span class="rd-item-name">${nameHtml}${r.zh ? `<span class="zh-tag">中文</span>` : ""}</span>
              </div>
              ${r.scope ? `<p class="rd-item-scope"><b>建议范围：</b>${esc(r.scope)}</p>` : ""}
              ${r.focus ? `<p class="rd-item-focus">${esc(r.focus)}</p>` : ""}
            </div>
          </label>
        </li>`;
      }).join("");
      body.innerHTML = `<p class="rd-modal-hint">按优先级列出本阶段需要查阅的教材、官方手册章节与论文。勾选可记录个人阅读进度。</p>
        <ul class="rd-modal-list">${items}</ul>`;
    }
  }

  function setReadingModalOpen(open, stageId) {
    const modal = $("#reading-modal");
    const backdrop = $("#reading-backdrop");
    if (!modal || !backdrop) return;
    if (open && stageId) renderReadingModal(stageId);
    modal.hidden = !open;
    backdrop.hidden = !open;
    document.body.classList.toggle("modal-open", open);
    if (open) {
      const closeBtn = $("#reading-modal-close");
      if (closeBtn) closeBtn.focus();
    } else {
      activeReadingStageId = "";
    }
  }

  function updateReadingMeta(stageId) {
    const s = ALL.find((x) => x.id === stageId);
    if (!s || !s.reading) return;
    const rp = readProgress(s);
    const mustCount = s.reading.filter((r) => r.level === "必读").length;
    const meta = document.querySelector(`[data-read-meta="${stageId}"]`);
    if (meta) meta.textContent = `共 ${rp.total} 份（含 ${mustCount} 份必读）· 已读 ${rp.done}/${rp.total}`;
    if (activeReadingStageId === stageId) {
      const prog = $("#reading-modal-progress");
      if (prog) prog.textContent = `已读 ${rp.done}/${rp.total}`;
    }
  }

  // 任务的“怎么做”：屏幕上折叠，打印时用 .how-print 展开
  function howBlock(t) {
    const h = t.how;
    if (!h) return "";
    const labPath = taskLab(t);
    const lab = labPath
      ? `<p class="how-lab">工作区目录：<a href="${esc(R.repo)}/tree/main/${esc(labPath)}" target="_blank" rel="noopener"><code>${esc(labPath)}</code></a>（仓库 main 分支，<code>git clone ${esc(R.repo)}.git</code> 即可拿到），详细说明见目录里的 README</p>`
      : "";
    const refs = h.refs && h.refs.length
      ? `<div class="how-refs"><b>参考资料</b><ul>${h.refs.map((r) => `<li>${r.url ? `<a href="${esc(r.url)}" target="_blank" rel="noopener">${esc(r.name)}</a>` : esc(r.name)}${r.note ? `<span class="res-note">${esc(r.note)}</span>` : ""}</li>`).join("")}</ul></div>`
      : "";
    const body = `
      ${h.why ? `<p class="how-why">${esc(h.why)}</p>` : ""}
      <ol class="how-steps">${h.steps.map((x) => `<li>${esc(x)}</li>`).join("")}</ol>
      ${h.done ? `<p class="how-done"><b>做完的标志</b>${esc(h.done)}</p>` : ""}
      ${refs}
      ${lab}`;
    return `<details class="how"><summary>怎么做</summary><div class="how-body">${body}</div></details>
      <div class="how-print">${body}</div>`;
  }

  function renderStages() {
    const main = $("#stages");
    main.innerHTML = ALL.map((s) => {
      const tasks = s.tasks.map((t, i) => {
        const k = taskKey(s, i);
        const tc = taskCode(s, i);
        const labPath = taskLab(t);
        const labLink = labPath
          ? `<a class="chip lab-chip" href="${esc(R.repo)}/tree/main/${esc(labPath)}" target="_blank" rel="noopener" title="打开代码库工作区目录 ${esc(labPath)}"><code>${esc(labPath)}</code></a>`
          : "";
        return `<li id="${esc(tc.toLowerCase())}"${t.board ? ` class="is-board"` : ""}><div class="task-row">
          <label>
            <input type="checkbox" data-task="${k}" ${state.checks[k] ? "checked" : ""}>
            <span class="task-text"><code class="task-code">${esc(tc)}</code>${esc(t.t)}</span>
          </label>
          <span class="chips">${envChip(s, t)}${labLink}${t.opt ? `<span class="chip opt">选做</span>` : ""}${t.frag ? `<span class="chip frag">1 小时可做</span>` : ""}</span>
        </div>${howBlock(t)}</li>`;
      }).join("");
      const boardTotal = s.tasks.filter((t) => t.board).length;
      const tasksSummary = s.branch
        ? `共 ${s.tasks.length} 题 · ${s.tasks.filter((t) => t.gpu).length} 题需 GPU`
        : boardTotal
          ? `共 ${s.tasks.length} 题 · ${boardTotal} 题需上板`
          : `共 ${s.tasks.length} 题 · 全部仅需电脑`;
      const hasHow = s.tasks.some((t) => !!t.how);
      const res = s.resources.map((r) =>
        `<li>${r.url ? `<a href="${esc(r.url)}" target="_blank" rel="noopener">${esc(r.name)}</a>` : esc(r.name)}${r.zh ? `<span class="zh-tag">中文</span>` : ""}${r.note ? `<span class="res-note">${esc(r.note)}</span>` : ""}</li>`
      ).join("");
      const pits = s.pitfalls.map((p) => `<li>${esc(p)}</li>`).join("");
      const qs = s.questions.length ? `<ul>${s.questions.map((q) => `<li>${esc(q)}</li>`).join("")}</ul>` : "";
      const reqTasks = s.tasks.filter((t) => !t.opt);
      const reqBoardCount = reqTasks.filter((t) => t.board).length;
      const reqNonBoardCount = reqTasks.length - reqBoardCount;
      const domainText = s.branch ? `需要 NVIDIA GPU，不需要 FPGA 板；${s.when}`
        : s.domain === "sim"
          ? (reqBoardCount ? `以仿真/分析为主，其中 ${reqBoardCount} 项必做任务上板` : "全部必做任务可在电脑上完成")
          : `模型上板阶段，其中 ${reqNonBoardCount} 项必做任务可先在电脑完成`;
      const done = isDone(s), current = s === currentStage();
      const badge = done ? `<span class="status-badge done">已完成</span>` : current ? `<span class="status-badge current">当前阶段</span>` : "";
      const tags = s.layers.map((l) => `<span class="layer-tag">${esc(l)}</span>`).join("");
      const bmIcon = `<svg width="15" height="15" viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 1.5h9a1 1 0 0 1 1 1v12l-5.5-3.3-5.5 3.3v-12a1 1 0 0 1 1-1Z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>`;
      return `<section class="stage ${s.domain}${done ? " done" : ""}${current ? " current" : ""}" id="${s.id}" aria-labelledby="${s.id}-h">
        <div class="stage-head">
          <h2 id="${s.id}-h"><span class="stage-n">${stageLabel(s)}<span class="sep">：</span></span>${esc(s.branch ? s.title.replace(/^可选支线：/, "") : s.title)}</h2>
          <button type="button" class="bm-btn" data-bm="${s.id}" aria-label="将${stageLabel(s)}加入书签" aria-pressed="false" title="加入书签">${bmIcon}</button>
        </div>
        <div class="stage-meta">
          ${badge}
          <span>约 ${s.hours} 小时</span>
          <span>${domainText}</span>
          <a class="layers" href="#stack" title="在 AI 系统栈中的层次">${tags}</a>
        </div>
        <p class="stage-goal">${esc(s.goal)}</p>
        ${done ? `<details class="stage-body"><summary>这一阶段已完成，展开查看内容</summary>` : ""}
        <p class="stage-why">${esc(s.why)}</p>

        ${readingBlock(s)}

        <p class="h4" id="${s.id}-concepts">要掌握的概念</p>
        <ul class="concepts">${s.concepts.map((c) => `<li>${concept(c)}</li>`).join("")}</ul>

        <div class="tasks-head">
          <div class="tasks-head-left">
            <p class="h4" id="${s.id}-tasks">动手任务</p>
            <span class="tasks-summary${boardTotal ? " has-board" : ""}">${tasksSummary}</span>
          </div>
          ${hasHow ? `<button type="button" class="how-toggle-all" data-how-toggle="${s.id}">展开全部「怎么做」</button>` : ""}
        </div>
        <ul class="tasks">${tasks}</ul>

        <div class="deliverable"><b>验收标准</b>${esc(s.deliverable)}</div>
        ${s.venue ? `<p class="venue-line"><b>可投方向</b>${esc(s.venue)}<a href="#venues">投稿目标</a></p>` : ""}
        ${targetsBlock(s)}
        ${harnessBlock(s)}

        <div class="stage-lower">
          <div><p class="h4" id="${s.id}-resources">学习资料</p><ul>${res}</ul></div>
          <div><p class="h4" id="${s.id}-pitfalls">容易踩的坑</p><ul>${pits}</ul></div>
          <div class="discuss">
            <p class="h4" id="${s.id}-discuss">待讨论</p>
            ${qs}
            <textarea class="notes" data-note="${s.id}" rows="3" aria-label="${stageLabel(s)}讨论笔记"
              placeholder="写下你的回答、疑问或想调整的地方"></textarea>
            <div class="print-notes" data-print-note="${s.id}"></div>
          </div>
        </div>
        ${done ? "</details>" : ""}
      </section>`;
    }).join("");

    main.querySelectorAll("textarea[data-note]").forEach((t) => { t.value = state.notes[t.dataset.note] || ""; });
    syncPrintNotes();
  }

  const EXTRA_META = [
    ["errata", "硬件资料勘误"],
    ["harness", "和 AI 助手协同"],
    ["stack", "在 AI 系统栈中的位置"],
    ["venues", "投稿目标"],
    ["boards", "实验室开发板（FZ5D）"],
    ["personal-board", "作者个人板卡专栏"],
    ["skills", "硬件周边技能要不要学"],
    ["contract", "量化与数据格式约定"],
    ["general", "总体讨论"],
  ];

  function bookmarkTitle(id) {
    const st = ALL.find((s) => s.id === id);
    if (st) return `${code(st)} ${st.short}`;
    const ex = EXTRA_META.find(([k]) => k === id);
    return ex ? ex[1] : id;
  }

  function renderToc() {
    const subItems = (s) => [
      ...(s.reading && s.reading.length ? [[`${s.id}-reading`, "阅读清单"]] : []),
      [`${s.id}-concepts`, "概念"],
      [`${s.id}-tasks`, "动手任务"],
      [`${s.id}-resources`, "学习资料"],
      [`${s.id}-pitfalls`, "容易踩的坑"],
      [`${s.id}-discuss`, "待讨论"],
    ];
    const row = (s, i, isBranch) => {
      const p = progress(s);
      const isCur = !isBranch && s === currentStage();
      const open = expandedToc.has(s.id);
      const cls = [isCur ? "toc-current" : "", open ? "toc-expanded" : ""].filter(Boolean).join(" ");
      const numCls = isBranch ? "branch" : s.domain;
      const numText = isBranch ? "支线" : `S${i}`;
      const sub = open
        ? `<ul class="toc-sub">${subItems(s).map(([id, label]) => `<li><a href="#${id}" data-toc-target="${id}">${label}</a></li>`).join("")}</ul>`
        : "";
      return `<li${cls ? ` class="${cls}"` : ""}>
        <div class="toc-item">
          <button type="button" class="toc-exp" data-toc-exp="${s.id}" aria-expanded="${open ? "true" : "false"}" aria-label="${open ? "折叠" : "展开"}${esc(s.short)}子目录">${open ? "▾" : "▸"}</button>
          <a href="#${s.id}" data-toc-target="${s.id}">
            <span class="toc-n ${numCls}">${numText}</span>
            <span class="toc-title">${esc(s.short)}</span>
            <span class="toc-count${p.done === p.total ? " full" : ""}">${p.done}/${p.total}</span>
          </a>
        </div>
        ${sub}
      </li>`;
    };
    $("#toc-list").innerHTML = STAGES.map((s, i) => {
      const cut = i === 5 ? `<li class="toc-cut">部署阶段</li>` : "";
      return `${cut}${row(s, i, false)}`;
    }).join("") + `<li class="toc-cut">可选支线</li>${row(BRANCH, 0, true)}`;
    renderBookmarks();
    if (activeTarget) applyActiveToc(activeTarget);
  }

  function renderBookmarks() {
    const bm = state.bookmarks || {};
    const order = ["errata", ...ALL.map((s) => s.id), ...EXTRA_META.map(([k]) => k).filter((k) => k !== "errata")];
    const pinned = order.filter((id) => bm[id]);
    const box = $("#toc-pinned");
    const list = $("#toc-pinned-list");
    if (box && list) {
      box.hidden = pinned.length === 0;
      list.innerHTML = pinned.map((id) => `<li>
        <a href="#${id}" data-toc-target="${id}">
          <span class="toc-pin-dot" aria-hidden="true"></span>
          <span class="toc-pin-title">${esc(bookmarkTitle(id))}</span>
        </a>
        <button type="button" class="toc-unpin" data-unpin="${id}" aria-label="移除书签 ${esc(bookmarkTitle(id))}" title="移除书签">×</button>
      </li>`).join("");
    }
    document.querySelectorAll(".bm-btn[data-bm]").forEach((btn) => {
      const on = !!bm[btn.dataset.bm];
      btn.classList.toggle("is-bookmarked", on);
      btn.setAttribute("aria-pressed", on ? "true" : "false");
      btn.title = on ? "已加入书签（点击取消）" : "加入书签";
    });
    document.querySelectorAll("#toc-drawer a[data-toc-target]").forEach((a) => {
      a.classList.toggle("is-pinned", !!bm[a.dataset.tocTarget]);
    });
  }

  function renderBoards() {
    const lb = R.labBoard;
    if (lb) {
      $("#lab-board-name").textContent = "实验室主力板：" + lb.name;
      $("#lab-board-lead").textContent = lb.lead;
      $("#lab-board").innerHTML = `
      <dl class="specs">${lb.specs.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl>
      <div class="board-side">
        <p class="h3">硬件特性与工程边界</p>
        <ul>${lb.highlights.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>
      </div>`;
      $("#board-split").innerHTML = lb.stagePlan.map(([st, what, focus]) =>
        `<tr><td>${esc(st)}</td><td>${esc(what)}</td><td>${esc(focus)}</td></tr>`).join("");
      $("#board-fallback").textContent = lb.note || "";
    }
    $("#board-rows").innerHTML = R.boards.map((b) => `<tr>
      <td>${esc(b.name)}</td>
      <td>${esc(b.chip)}</td><td>${esc(b.spec)}</td><td>${esc(b.price)}</td>
      <td>${esc(b.covers)}</td><td>${esc(b.note)}</td></tr>`).join("");
  }

  function renderPersonalBoard() {
    const pb = R.personalBoard;
    const box = $("#personal-board-content");
    const notice = $("#personal-notice");
    if (!pb || !box) return;
    if (notice) notice.innerHTML = `<p>${esc(pb.notice)}</p>`;
    const modelsHtml = (pb.models || []).map((m) => `
      <div class="pb-model">
        <p class="h3 board-name">${esc(m.name)}</p>
        <p class="board-lead">${esc(m.lead)}</p>
        <div class="board-grid">
          <dl class="specs">${m.specs.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl>
          <div class="board-side">
            <p class="h3">关键差异与边界</p>
            <ul>${m.notes.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>
            ${m.reach ? `<p class="h3">各阶段能力评估</p><dl class="reach">${m.reach.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl>` : ""}
          </div>
        </div>
      </div>`).join("");
    const cmpHtml = pb.comparisons && pb.comparisons.length
      ? `<p class="h3 later-title">个人双板对照与扩展实验（不计入实验室主线）</p>
         <div class="table-scroll"><table class="boards board-split">
           <thead><tr><th>阶段</th><th>对照实验内容</th><th>观察要点与预期体会</th></tr></thead>
           <tbody>${pb.comparisons.map(([st, what, why]) => `<tr><td>${esc(st)}</td><td>${esc(what)}</td><td>${esc(why)}</td></tr>`).join("")}</tbody>
         </table></div>`
      : "";
    const notesHtml = pb.bringupNotes && pb.bringupNotes.length
      ? `<p class="h3 later-title">个人板实测记录与避坑笔记</p>
         <ul class="pb-notes">${pb.bringupNotes.map((x) => `<li>${concept(x)}</li>`).join("")}</ul>`
      : "";
    const refsHtml = pb.refs && pb.refs.length
      ? `<p class="h3 later-title">相关资料</p>
         <ul class="pb-refs">${pb.refs.map((r) => `<li>${r.url ? `<a href="${esc(r.url)}" target="_blank" rel="noopener">${esc(r.name)}</a>` : esc(r.name)}${r.zh ? `<span class="zh-tag">中文</span>` : ""}${r.note ? `<span class="res-note">${esc(r.note)}</span>` : ""}</li>`).join("")}</ul>`
      : "";
    box.innerHTML = modelsHtml + cmpHtml + notesHtml + refsHtml;
  }

  function renderErrata() {
    const E = R.errata || [];
    const tb = $("#errata-rows");
    if (tb) tb.innerHTML = E.map((e) => `<tr>
      <td>${esc(e.where)}<span class="pick-tag">${esc(e.date)}</span></td>
      <td>${esc(e.issue)}</td>
      <td>${esc(e.fix)}</td></tr>`).join("");
  }

  function renderHarness() {
    const H = R.harness;
    $("#harness-save").textContent = aiSaveTotal();
    $("#harness-rules").innerHTML = H.rules.map((r) => `<li class="hn-rule hn-${r.k}">
      <p class="hn-name">${esc(r.name)}</p><p>${esc(r.body)}</p></li>`).join("");
    $("#harness-setup").innerHTML = H.setup.map(([when, t]) => `<li><span class="hn-when">${esc(when)}</span><span>${esc(t)}</span></li>`).join("");
    $("#harness-red").innerHTML = H.redlines.map((t) => `<li>${esc(t)}</li>`).join("");
    $("#harness-table").innerHTML = STAGES.map((s, i) => `<tr><td><a href="#${s.id}">S${i} ${esc(s.short)}</a></td>
      <td>${s.hours}</td><td>${s.aiSave ? "约 " + s.aiSave : "—"}</td><td>${esc((s.harness?.ai || []).join("；"))}</td></tr>`).join("");
  }

  function renderVenues() {
    const V = R.venues;
    const stars = (n) => "★".repeat(n) + "☆".repeat(3 - n);
    $("#venue-rows").innerHTML = V.groups.map((g) =>
      `<tr class="vg"><th colspan="4">${esc(g.name)}</th></tr>` +
      g.rows.map((r) => `<tr><td><span class="lvl lvl-${r.lvl === "—" ? "n" : r.lvl.toLowerCase()}">${esc(r.lvl === "—" ? "未收录" : "CCF " + r.lvl)}</span> ${esc(r.kind)}</td>
        <td>${esc(r.names)}</td><td class="fit" title="匹配度">${stars(r.fit)}</td><td>${esc(r.note)}</td></tr>`).join("")
    ).join("");
    $("#venue-path").innerHTML = V.path.map(([when, what, where]) =>
      `<tr><td>${esc(when)}</td><td>${esc(what)}</td><td>${esc(where)}</td></tr>`).join("");
    $("#venue-refs").innerHTML = V.refs.map(([p, v, l]) => `<li><b>${esc(p)}</b> ${esc(v)}<span class="lvl lvl-${l.toLowerCase()}">CCF ${esc(l)}</span></li>`).join("");
  }

  function renderSkills() {
    $("#skill-list").innerHTML = R.sideSkills.map((k) => `<li>
      <span class="verdict ${k.verdict}">${esc(k.label)}</span>
      <div><p class="h3">${esc(k.name)}</p><p>${esc(k.body)}</p></div></li>`).join("");
  }

  function renderStack() {
    const coverText = { full: "覆盖", part: "部分覆盖", none: "不涉及" };
    $("#stack-list").innerHTML = R.stack.map((l) => {
      const hits = ALL.filter((s) => s.layers.includes(l.key));
      const links = hits.map((s) => `<a href="#${s.id}" class="stack-stage${s.layers[0] === l.key ? " main" : ""}">${code(s)} ${esc(s.short)}</a>`).join("");
      return `<li class="stack-row ${l.cover}">
        <div class="stack-name"><p class="h3">${esc(l.name)}</p><span class="stack-cover">${coverText[l.cover]}</span></div>
        <div class="stack-body">
          <p>${esc(l.note)}</p>
          <p class="stack-gpu">GPU 世界的对应：${esc(l.gpu)}</p>
          ${links ? `<div class="stack-stages">${links}</div>` : ""}
        </div>
      </li>`;
    }).join("");
  }

  function renderContract() {
    $("#contract-list").innerHTML = R.contract.map((c) => `<li><label>
      <input type="checkbox" data-contract="${c.id}" ${state.contract[c.id] ? "checked" : ""}>
      <span class="ct"><b>${esc(c.t)}</b><span class="ct-def">默认：${esc(c.def)}</span>${c.try ? `<span class="ct-try">之后可试：${esc(c.try)}</span>` : ""}</span>
      </label></li>`).join("");
  }

  function refreshProgress() {
    renderMap();
    renderToc();
    renderPlanner();
  }

  // 打印 / 导出 PDF 时 textarea 显示不全，用纯文本镜像代替
  function syncPrintNotes() {
    document.querySelectorAll("[data-print-note]").forEach((d) => {
      const id = d.dataset.printNote;
      d.textContent = (id === "general" ? state.general : state.notes[id]) || "";
    });
  }

  // ---------- PDF export ----------
  const DEFAULT_TITLE = document.title;
  let savedDoneOpenStates = null;
  let printActive = false;

  function setPdfModalOpen(open) {
    const modal = $("#pdf-modal");
    const backdrop = $("#pdf-backdrop");
    if (!modal || !backdrop) return;
    modal.hidden = !open;
    backdrop.hidden = !open;
    if (open) {
      const btn = $("#pdf-confirm-btn");
      if (btn) btn.focus();
    }
  }

  function applyPrintState(opts) {
    if (printActive) return;
    printActive = true;
    syncPrintNotes();
    const includeReading = opts ? opts.reading : true;
    const includeHow = opts ? opts.how : true;
    const expandDone = opts ? opts.done : true;
    const includePersonal = opts ? opts.personal : false;

    document.body.classList.toggle("print-no-reading", !includeReading);
    document.body.classList.toggle("print-no-how", !includeHow);
    document.body.classList.toggle("print-hide-personal", !includePersonal);

    savedDoneOpenStates = [];
    document.querySelectorAll("details.stage-body").forEach((det) => {
      savedDoneOpenStates.push([det, det.open]);
      if (expandDone) det.open = true;
    });

    const suffix = !includeReading && !includeHow ? "-精简版" : "";
    document.title = `FPGA部署AI学习路线-FZ5D${suffix}`;
  }

  function restoreAfterPrint() {
    if (!printActive) return;
    printActive = false;
    document.body.classList.remove("print-no-reading", "print-no-how", "print-hide-personal");
    if (savedDoneOpenStates) {
      savedDoneOpenStates.forEach(([det, wasOpen]) => { det.open = wasOpen; });
      savedDoneOpenStates = null;
    }
    document.title = DEFAULT_TITLE;
  }

  function triggerPdfExport() {
    const opts = {
      reading: $("#pdf-opt-reading") ? $("#pdf-opt-reading").checked : true,
      how: $("#pdf-opt-how") ? $("#pdf-opt-how").checked : true,
      done: $("#pdf-opt-done") ? $("#pdf-opt-done").checked : true,
      personal: $("#pdf-opt-personal") ? $("#pdf-opt-personal").checked : false,
    };
    setPdfModalOpen(false);
    applyPrintState(opts);
    // 下一帧调用 print，确保弹窗已隐藏、打印样式与折叠展开已生效
    requestAnimationFrame(() => {
      window.print();
      // 部分浏览器在取消打印时不会触发 afterprint，做兜底恢复
      setTimeout(restoreAfterPrint, 1000);
    });
  }

  // ---------- persistence ----------
  function toMarkdown() {
    const now = new Date();
    const lines = [
      "# FPGA 部署 AI 学习路线：讨论记录",
      "",
      `更新时间：${now.toLocaleString("zh-CN")}　主线预计 ${sum(STAGES.map((s) => s.hours))} 小时，已完成约 ${Math.round(sum(STAGES.map(doneHours)))} 小时`,
      "",
    ];
    if (state.general.trim()) lines.push("## 总体讨论", "", state.general.trim(), "");
    STAGES.forEach((s, si) => {
      const p = progress(s);
      lines.push(`## S${si} ${s.title}（${p.done}/${p.total}，约 ${s.hours} 小时）　层次：${s.layers.join("、")}`, "");
      s.tasks.forEach((t, i) => lines.push(`- [${state.checks[taskKey(s, i)] ? "x" : " "}] ${t.t}${t.opt ? "（选做）" : ""}${t.board ? "（需板）" : ""}${t.frag ? "（1 小时可做）" : ""}${t.how && t.how.lab ? `（配套 ${t.how.lab}）` : ""}`));
      if (s.venue) lines.push("", `可投方向：${s.venue}`);
      if (s.harness) lines.push("", `AI 协同（预计省约 ${s.aiSave || 0} 小时）：自己做 ${s.harness.self.join("；")}｜交给 AI ${s.harness.ai.join("；")}｜别做 ${s.harness.skip.join("；")}`);
      const note = (state.notes[s.id] || "").trim();
      if (note) lines.push("", "**笔记：**", "", note);
      lines.push("");
    });
    {
      const p = progress(BRANCH);
      lines.push(`## 可选支线：${BRANCH.title.replace("可选支线：", "")}（${p.done}/${p.total}，约 ${BRANCH.hours} 小时）`, "");
      BRANCH.tasks.forEach((t, i) => lines.push(`- [${state.checks[taskKey(BRANCH, i)] ? "x" : " "}] ${t.t}${t.gpu ? "（需 GPU）" : ""}${t.frag ? "（1 小时可做）" : ""}`));
      const note = (state.notes[BRANCH.id] || "").trim();
      if (note) lines.push("", "**笔记：**", "", note);
      lines.push("");
    }
    lines.push("## 量化与数据格式约定", "");
    R.contract.forEach((c) => lines.push(`- [${state.contract[c.id] ? "x" : " "}] ${c.t}：${c.def}${c.try ? `（之后可试：${c.try}）` : ""}`));
    lines.push("");
    return lines.join("\n");
  }

  function setStatus(text, warn) {
    const s = $("#save-status");
    s.textContent = text;
    s.classList.toggle("warn", !!warn);
  }

  let saveTimer = null;
  function save() {
    try { localStorage.setItem(LS_KEY, JSON.stringify(state)); } catch (_) { /* 浏览器存储不可用时忽略 */ }
    if (HOSTED) { setStatus("在线版：勾选和笔记只保存在这个浏览器里"); return; }
    clearTimeout(saveTimer);
    saveTimer = setTimeout(async () => {
      try {
        const r = await fetch("api/state", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ state, markdown: toMarkdown() }),
        });
        if (!r.ok) throw new Error(r.status);
        serverOK = true;
        const t = new Date().toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
        setStatus(`已保存到 notes/ 目录 ${t}`);
      } catch (_) {
        serverOK = false;
        setStatus(HOSTED ? "在线版：勾选和笔记只保存在这个浏览器里" : "没连上本地服务，改动只存在浏览器里。请用 ./start.sh 启动。", !HOSTED);
      }
    }, 500);
  }

  async function load() {
    let loaded = null;
    if (!HOSTED) {
      try {
        const r = await fetch("api/state", { cache: "no-store" });
        if (r.ok) { loaded = await r.json(); serverOK = true; }
      } catch (_) { /* 直接双击打开 html 时没有服务端 */ }
    }
    if (!loaded || !Object.keys(loaded).length) {
      try { loaded = JSON.parse(localStorage.getItem(LS_KEY) || "null"); } catch (_) { loaded = null; }
    }
    if ((!loaded || !Object.keys(loaded).length) && !serverOK) {
      // 在线版第一次打开：读部署时一起发布的进度快照（只读，改动存在浏览器里）
      try {
        const r = await fetch("state.json", { cache: "no-store" });
        if (r.ok) loaded = await r.json();
      } catch (_) { /* 没有快照就从空白开始 */ }
    }
    if (loaded) state = { ...state, ...loaded };
    if (!state.bookmarks || typeof state.bookmarks !== "object") state.bookmarks = {};
    if (!state.reads || typeof state.reads !== "object") state.reads = {};
    delete state.hours; // 旧版本按每周小时数换算，已改为按阶段小时数
    setStatus(serverOK ? "勾选和笔记会自动保存到 notes/ 目录"
      : HOSTED ? "在线版：勾选和笔记只保存在这个浏览器里" : "没连上本地服务，改动只存在浏览器里。请用 ./start.sh 启动。", !serverOK && !HOSTED);
  }

  // ---------- reader bookmarks & scroll-spy ----------
  const isNarrowLayout = () => window.matchMedia("(max-width: 960px)").matches;

  function applyActiveToc(id) {
    activeTarget = id;
    const links = document.querySelectorAll("#toc-drawer a[data-toc-target]");
    let firstHit = null;
    links.forEach((a) => {
      const hit = a.dataset.tocTarget === id;
      a.classList.toggle("toc-active", hit);
      if (hit && !firstHit && !a.closest("#toc-pinned")) firstHit = a;
    });
    if (firstHit) {
      const scroller = $("#toc-scroll");
      if (scroller && scroller.scrollHeight > scroller.clientHeight) {
        const sr = scroller.getBoundingClientRect();
        const ar = firstHit.getBoundingClientRect();
        if (ar.top < sr.top + 8) scroller.scrollTop -= (sr.top + 8 - ar.top);
        else if (ar.bottom > sr.bottom - 8) scroller.scrollTop += (ar.bottom - sr.bottom + 8);
      }
    }
  }

  function setDrawerOpen(open) {
    document.body.classList.toggle("toc-open", open);
    const backdrop = $("#toc-backdrop");
    const fab = $("#toc-fab");
    if (backdrop) backdrop.hidden = !open;
    if (fab) fab.setAttribute("aria-expanded", open ? "true" : "false");
  }

  function setDesktopCollapsed(collapsed) {
    document.body.classList.toggle("toc-collapsed", collapsed);
    try { localStorage.setItem(TOC_COLLAPSE_KEY, collapsed ? "1" : "0"); } catch (_) {}
  }

  function openParentDetails(target) {
    const det = target && target.closest("details.stage-body");
    if (det && !det.open) det.open = true;
  }

  function setupScrollSpy() {
    const ids = [
      "top", "planner", "errata",
      ...ALL.map((s) => s.id),
      ...EXTRA_META.map(([k]) => k).filter((k) => k !== "errata"),
    ];
    let ticking = false;
    const update = () => {
      ticking = false;
      const atBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 16;
      if (atBottom) {
        applyActiveToc("general");
        return;
      }
      const probe = 130;
      let chosen = ids[0];
      for (const id of ids) {
        const el = document.getElementById(id);
        if (!el) continue;
        if (el.getBoundingClientRect().top <= probe) chosen = id;
        else break;
      }
      if (chosen !== activeTarget) applyActiveToc(chosen);
    };
    const onScroll = () => {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(update);
      }
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    update();
  }

  // ---------- events ----------
  function bind() {
    document.addEventListener("change", (e) => {
      const t = e.target;
      if (t.dataset.task) { state.checks[t.dataset.task] = t.checked; refreshProgress(); save(); }
      else if (t.dataset.contract) { state.contract[t.dataset.contract] = t.checked; save(); }
      else if (t.dataset.read) {
        state.reads[t.dataset.read] = t.checked;
        const li = t.closest(".rd-item");
        if (li) li.classList.toggle("is-read", t.checked);
        if (t.dataset.readStage) updateReadingMeta(t.dataset.readStage);
        save();
      }
    });
    document.addEventListener("input", (e) => {
      const t = e.target;
      if (t.dataset.note) { state.notes[t.dataset.note] = t.value; syncPrintNotes(); save(); }
      else if (t.id === "general-notes") { state.general = t.value; syncPrintNotes(); save(); }
    });
    document.addEventListener("click", (e) => {
      const exp = e.target.closest("[data-toc-exp]");
      if (exp) {
        const id = exp.dataset.tocExp;
        if (expandedToc.has(id)) expandedToc.delete(id);
        else expandedToc.add(id);
        renderToc();
        return;
      }
      const bm = e.target.closest(".bm-btn[data-bm]");
      if (bm) {
        const id = bm.dataset.bm;
        if (state.bookmarks[id]) delete state.bookmarks[id];
        else state.bookmarks[id] = true;
        renderBookmarks();
        save();
        return;
      }
      const unpin = e.target.closest("[data-unpin]");
      if (unpin) {
        delete state.bookmarks[unpin.dataset.unpin];
        renderBookmarks();
        save();
        return;
      }
      const openReading = e.target.closest("[data-open-reading]");
      if (openReading) {
        setReadingModalOpen(true, openReading.dataset.openReading);
        return;
      }
      const openPdf = e.target.closest("[data-open-pdf-modal]");
      if (openPdf) {
        if (isNarrowLayout()) setDrawerOpen(false);
        setPdfModalOpen(true);
        return;
      }
      const howToggle = e.target.closest("[data-how-toggle]");
      if (howToggle) {
        const sec = document.getElementById(howToggle.dataset.howToggle);
        if (sec) {
          const dets = [...sec.querySelectorAll("details.how")];
          const allOpen = dets.length > 0 && dets.every((d) => d.open);
          dets.forEach((d) => { d.open = !allOpen; });
          howToggle.textContent = allOpen ? "展开全部「怎么做」" : "收起全部「怎么做」";
        }
        return;
      }
      const tocLink = e.target.closest("#toc-drawer a[href^='#']");
      if (tocLink) {
        const id = tocLink.getAttribute("href").slice(1);
        const target = document.getElementById(id);
        if (target) {
          openParentDetails(target);
          applyActiveToc(id);
        }
        if (isNarrowLayout()) setDrawerOpen(false);
      }
    });
    const fab = $("#toc-fab");
    if (fab) {
      fab.addEventListener("click", () => {
        if (isNarrowLayout()) setDrawerOpen(!document.body.classList.contains("toc-open"));
        else setDesktopCollapsed(false);
      });
    }
    const closeBtn = $("#toc-close");
    if (closeBtn) closeBtn.addEventListener("click", () => setDrawerOpen(false));
    const backdrop = $("#toc-backdrop");
    if (backdrop) backdrop.addEventListener("click", () => setDrawerOpen(false));
    const collapseBtn = $("#toc-collapse");
    if (collapseBtn) collapseBtn.addEventListener("click", () => setDesktopCollapsed(true));
    const readingClose = $("#reading-modal-close");
    if (readingClose) readingClose.addEventListener("click", () => setReadingModalOpen(false));
    const readingBackdrop = $("#reading-backdrop");
    if (readingBackdrop) readingBackdrop.addEventListener("click", () => setReadingModalOpen(false));
    const pdfClose = $("#pdf-modal-close");
    if (pdfClose) pdfClose.addEventListener("click", () => setPdfModalOpen(false));
    const pdfCancel = $("#pdf-cancel-btn");
    if (pdfCancel) pdfCancel.addEventListener("click", () => setPdfModalOpen(false));
    const pdfBackdrop = $("#pdf-backdrop");
    if (pdfBackdrop) pdfBackdrop.addEventListener("click", () => setPdfModalOpen(false));
    const pdfConfirm = $("#pdf-confirm-btn");
    if (pdfConfirm) pdfConfirm.addEventListener("click", triggerPdfExport);
    window.addEventListener("beforeprint", () => {
      if (!printActive) applyPrintState({ reading: true, how: true, done: true, personal: true });
    });
    window.addEventListener("afterprint", restoreAfterPrint);
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        const rdModal = $("#reading-modal");
        if (rdModal && !rdModal.hidden) { setReadingModalOpen(false); return; }
        const modal = $("#pdf-modal");
        if (modal && !modal.hidden) { setPdfModalOpen(false); return; }
        if (document.body.classList.contains("toc-open")) setDrawerOpen(false);
      }
    });
    let lastMode = window.innerWidth >= 760;
    window.addEventListener("resize", () => {
      const m = window.innerWidth >= 760;
      if (m !== lastMode) { lastMode = m; renderMap(); }
      if (!isNarrowLayout() && document.body.classList.contains("toc-open")) setDrawerOpen(false);
    });
  }

  async function init() {
    await load();
    try {
      if (localStorage.getItem(TOC_COLLAPSE_KEY) === "1") document.body.classList.add("toc-collapsed");
    } catch (_) {}
    renderPlanner();
    renderStages();
    renderToc();
    renderBoards();
    renderPersonalBoard();
    renderErrata();
    renderHarness();
    renderVenues();
    renderSkills();
    renderStack();
    renderContract();
    $("#general-notes").value = state.general || "";
    syncPrintNotes();
    const pulse = renderMap();
    bind();
    playPulse(pulse);
    // 内容是异步渲染的，浏览器自带的锚点跳转发生得太早，这里补一次
    if (location.hash) {
      const target = document.getElementById(decodeURIComponent(location.hash.slice(1)));
      if (target) {
        openParentDetails(target);
        target.scrollIntoView({ block: "start", behavior: "instant" });
      }
    }
    setupScrollSpy();
  }

  init();
})();
