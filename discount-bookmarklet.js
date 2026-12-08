(() => {
  const old = document.querySelector("[data-dc-panel]");
  if (old) {
    old.remove();
    return;
  }

  /*H*/
  const CUR = "€|\\$|£|eur\\b|usd\\b|gbp\\b|czk\\b|pln\\b|huf\\b|ron\\b|kč|zł|ft\\b|lei\\b";
  const NUM = "\\d[\\d .\\u00a0,]*\\d|\\d";
  const PRICE = new RegExp("(?:[€$£]\\s*(" + NUM + "))|(?:(" + NUM + ")(?:[.,][-–])?\\s*(?:" + CUR + "))", "gi");
  const NUMPCT = "(\\d{1,2}(?:[.,]\\d+)?)\\s*%";
  const DISCOUNT = new RegExp("[-−–—‑‐﹣－]\\s*" + NUMPCT + "|" + NUMPCT + "\\s*(?:off|sleva|zľava|zlava|discount|rabatt|reduced)|(?:save|saved|sleva|zľava|zlava|discount|rabatt)\\s*:?\\s*" + NUMPCT, "i");
  const pctText = (m) => m[1] || m[2] || m[3];
  const parseNum = (str) => {
    let s = str.replace(/[ \u00a0]/g, "");
    const sep = Math.max(s.lastIndexOf("."), s.lastIndexOf(","));
    if (sep > -1 && s.length - sep - 1 <= 2) {
      s = s.slice(0, sep).replace(/[.,]/g, "") + "." + s.slice(sep + 1);
    } else {
      s = s.replace(/[.,]/g, "");
    }
    const n = parseFloat(s);
    return isNaN(n) ? null : n;
  };
  const extractPrices = (text) => [...text.matchAll(PRICE)].map((m) => parseNum(m[1] || m[2])).filter((v) => v);
  /*E*/

  const isStruck = (el) => getComputedStyle(el).textDecorationLine.includes("line-through");

  const make = (tag, css, text) => {
    const e = document.createElement(tag);
    if (css) Object.assign(e.style, css);
    if (text !== undefined) e.textContent = text;
    return e;
  };

  const showPanel = (results, info) => {
    const bad = results.filter((r) => !r.good).length;
    const accent = results.length && !bad ? "#5cb85c" : "#e69500";

    const host = make("div", { position: "fixed", top: "12px", right: "12px", zIndex: 2147483647 });
    host.dataset.dcPanel = "1";
    const root = host.attachShadow({ mode: "open" });

    const wrap = make("div", {
      width: "min(340px, calc(100vw - 24px))", maxHeight: "80vh", overflowY: "auto",
      background: "#fff", color: "#111", font: "13px/1.4 system-ui,sans-serif",
      borderRadius: "8px", boxShadow: "0 4px 16px rgba(0,0,0,.35)", border: "2px solid " + accent
    });

    const head = make("div", {
      display: "flex", alignItems: "center", justifyContent: "space-between", padding: "8px 10px",
      position: "sticky", top: "0", background: "#f4f4f6", borderBottom: "1px solid #ddd", fontWeight: "600"
    });
    head.appendChild(make("span", null, "Discount check"));
    const close = make("button", {
      border: "none", background: "transparent", cursor: "pointer", color: "#444", font: "16px/1 system-ui,sans-serif"
    }, "✕");
    close.title = "Close";
    close.addEventListener("click", () => host.remove());
    head.appendChild(close);
    wrap.appendChild(head);

    if (!results.length) {
      wrap.appendChild(make("div", { padding: "10px" }, info));
    } else {
      wrap.appendChild(make("div", { padding: "8px 10px", color: "#444" },
        results.length + " product(s) · " + (results.length - bad) + " OK · " + bad + " higher than promised"));

      for (const r of results) {
        const row = make("div", {
          padding: "8px 10px", borderTop: "1px solid #eee", cursor: "pointer",
          borderLeft: "4px solid " + (r.good ? "#5cb85c" : "#e69500"), background: r.good ? "#f3fbf3" : "#fff6e8"
        });
        row.title = "Click to show this product on the page";
        row.appendChild(make("div", { fontWeight: "600", marginBottom: "4px" }, r.verdict));

        const grid = make("div", { display: "grid", gridTemplateColumns: "auto 1fr", columnGap: "10px", rowGap: "1px" });
        const line = (k, v, strong) => {
          grid.appendChild(make("span", { color: "#555" }, k));
          grid.appendChild(make("span", strong ? { fontWeight: "700" } : null, v));
        };
        line("Original", r.original);
        line("Promised", "−" + r.pct + "%");
        line("Should be", r.expected, true);
        line("Shown", r.actual + " (real −" + r.real + "%)");
        row.appendChild(grid);

        row.addEventListener("click", () => {
          r.box.scrollIntoView({ behavior: "smooth", block: "center" });
          const prev = r.box.style.outline;
          r.box.style.outline = "3px solid #e69500";
          setTimeout(() => { r.box.style.outline = prev; }, 2500);
        });
        wrap.appendChild(row);
      }
      wrap.appendChild(make("div", { padding: "6px 10px", fontSize: "11px", color: "#777", borderTop: "1px solid #eee" },
        "Click a result to jump to the product. Click the bookmark again to close."));
    }

    root.appendChild(wrap);
    document.body.appendChild(host);
  };

  const findStruck = (box) => {
    for (const el of box.querySelectorAll("*")) {
      if (el.childElementCount > 2) continue;
      const t = el.textContent.trim();
      if (t.length > 20 || !/\d/.test(t) || !isStruck(el)) continue;
      const v = extractPrices(t)[0] ?? parseNum((t.match(/\d[\d .\u00a0,]*\d|\d/) || [""])[0]);
      if (v) return v;
    }
    return null;
  };

  const run = () => {
    const pctEls = [];
    for (const el of document.body.querySelectorAll("*")) {
      if (el.childElementCount > 4 || /^(SCRIPT|STYLE|NOSCRIPT)$/.test(el.tagName)) continue;
      const t = el.textContent;
      if (t.length <= 60 && DISCOUNT.test(t)) pctEls.push(el);
    }
    const leaves = pctEls.filter((el) => !pctEls.some((o) => o !== el && el.contains(o)));

    const results = [];
    for (const leaf of leaves) {
      let box = leaf.parentElement;
      let vals = [];
      for (let i = 0; i < 6 && box && box !== document.body; i++, box = box.parentElement) {
        if (leaves.filter((l) => box.contains(l)).length > 1) { box = null; break; }
        vals = [...new Set(extractPrices(box.innerText ?? box.textContent))];
        if (vals.length >= 2) break;
      }
      if (!box || box === document.body || vals.length < 2) continue;

      const m = leaf.textContent.match(DISCOUNT);
      const pct = parseFloat(pctText(m).replace(",", "."));
      const struck = findStruck(box);
      const original = struck ?? Math.max(...vals);
      const lower = vals.filter((v) => v < original);
      if (!lower.length) continue;
      const actual = Math.max(...lower);

      const cm = box.textContent.match(/[€$£]|\b(?:eur|usd|czk|pln|huf|ron)\b|kč|zł/i);
      const cur = cm ? cm[0] : "";
      const prefix = /^[$£]$/.test(cur);
      const fmt = (n) => (prefix ? cur : "") + n.toFixed(2) + (!prefix && cur ? " " + cur : "");

      const expected = original * (1 - pct / 100);
      const tol = Math.max(0.05, expected * 0.01);
      const slack = /[.,]/.test(pctText(m)) ? 0.05 : 0.5;
      const real = (1 - actual / original) * 100;
      const near = Math.abs(actual - expected) <= tol || Math.abs(real - pct) <= slack;
      let verdict;
      let good = true;
      if (near) verdict = "✅ Discount matches";
      else if (actual < expected) verdict = "✅ Cheaper than promised";
      else { verdict = "⚠️ Higher than promised"; good = false; }

      results.push({
        box, good, verdict, pct,
        original: fmt(original), expected: fmt(expected), actual: fmt(actual), real: real.toFixed(1)
      });
    }

    results.sort((a, b) => a.good - b.good);
    showPanel(results, leaves.length
      ? "Found " + leaves.length + " discount badge(s) but could not find two prices next to them."
      : "No discount badge like “−9 %” found on this page.");
  };

  try {
    run();
  } catch (e) {
    showPanel([], "Discount check error: " + e.message);
  }
})();
