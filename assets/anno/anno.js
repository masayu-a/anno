(function () {
  "use strict";
  document.querySelectorAll(".doi-badge img").forEach(img => {
    const fallback = img.parentElement.querySelector(".doi-text");
    const finish = () => {
      const loaded = img.naturalWidth > 0;
      img.hidden = !loaded;
      if (fallback) fallback.hidden = loaded;
    };
    img.addEventListener("load", finish);
    img.addEventListener("error", finish);
    if (img.complete) finish();
  });
  const article = document.getElementById("article");
  const toc = document.getElementById("toc");
  if (!article || !toc) return;
  const tocPanel = toc.closest("details");
  if (tocPanel && window.matchMedia("(max-width: 760px)").matches) tocPanel.open = false;
  // Each marker is added beside the existing citation in Markdown.
  // Without JavaScript, all original citations and URLs are still visible.
  function linkLabel(anchor) {
    let url;
    try { url = new URL(anchor.href); } catch (_) { return "掲載情報"; }
    const host = url.hostname.toLowerCase();
    if (host === "doi.org" || host === "dx.doi.org") {
      return /^\/10\.5281\/zenodo\./i.test(url.pathname) ? "Zenodo DOI" : "DOI";
    }
    if (host === "aclanthology.org" || host === "www.aclanthology.org") return "ACL Anthology";
    if (/\.pdf$/i.test(url.pathname) || /\/_pdf$/i.test(url.pathname)) return "PDF";
    if (host === "researchmap.jp") return "researchmap";
    return "掲載情報";
  }
  article.querySelectorAll(".anno-paper-data").forEach(marker => {
    const parent = marker.closest("p,li");
    if (!parent) return;
    const title = marker.dataset.title;
    const meta = marker.dataset.meta;
    if (!title || !meta) return;
    const entry = document.createElement("div");
    entry.className = "paper-entry";
    const full = document.createElement("div");
    full.className = "paper-full";
    marker.remove();
    if (parent.tagName === "P") {
      parent.replaceWith(entry);
      while (parent.firstChild) full.appendChild(parent.firstChild);
    } else {
      // Keep sublists and their descriptions in their original place.
      Array.from(parent.childNodes).forEach(node => {
        if (node.nodeType === 1 && /^(UL|OL)$/.test(node.tagName)) return;
        full.appendChild(node);
      });
      parent.prepend(entry);
    }
    const listParent = entry.closest("li");
    if (listParent) listParent.classList.add("has-paper");
    const quote = entry.closest("blockquote");
    if (quote) quote.classList.add("paper-quote");
    const heading = document.createElement("div");
    heading.className = "paper-title";
    heading.textContent = title;
    const row = document.createElement("div");
    row.className = "paper-meta";
    const byline = document.createElement("span");
    byline.textContent = meta;
    row.appendChild(byline);
    const seen = new Set();
    full.querySelectorAll("a[href]").forEach(original => {
      if (seen.has(original.href)) return;
      seen.add(original.href);
      const link = document.createElement("a");
      link.href = original.href;
      link.className = "paper-link";
      link.textContent = linkLabel(original);
      link.title = original.textContent.trim() || original.href;
      link.setAttribute("aria-label", link.textContent + "： " + title);
      row.appendChild(link);
    });
    const details = document.createElement("details");
    details.className = "paper-details";
    const summary = document.createElement("summary");
    summary.textContent = "書誌詳細";
    details.append(summary, full);
    entry.append(heading, row, details);
  });

  const headings = Array.from(article.querySelectorAll("h1,h2,h3,h4"));
  const used = new Set(Array.from(document.querySelectorAll("[id]"), n => n.id));
  function ensureId(el, prefix, i) {
    if (el.id) return el.id;
    let id = prefix + i;
    while (used.has(id)) id += "-x";
    used.add(id);
    el.id = id;
    return id;
  }
  const tocLinks = [];
  headings.forEach((h, i) => {
    const id = ensureId(h, "anno-heading-", i);
    if (h.tagName === "H1") return;
    const link = document.createElement("a");
    link.href = "#" + encodeURIComponent(id);
    link.textContent = h.textContent.trim();
    link.dataset.level = h.tagName.slice(1);
    toc.appendChild(link);
    tocLinks.push([h, link]);
  });
  function activeHeading() {
    let current = null;
    tocLinks.forEach(pair => {
      if (pair[0].getBoundingClientRect().top <= 45) current = pair;
    });
    tocLinks.forEach(pair => {
      const active = pair === current;
      pair[1].classList.toggle("active", active);
      if (active) pair[1].setAttribute("aria-current", "location");
      else pair[1].removeAttribute("aria-current");
    });
  }
  let queued = false;
  window.addEventListener("scroll", () => {
    if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; activeHeading(); }); }
  }, {passive:true});
  activeHeading();

  const panel = document.getElementById("search-panel");
  const input = document.getElementById("search");
  const list = document.getElementById("search-results");
  const status = document.getElementById("search-status");
  const clear = document.getElementById("clear-search");
  if (!panel || !input || !list || !status || !clear) return;
  panel.hidden = false;
  const normal = s => s.normalize("NFKC").toLowerCase().replace(/\s+/g, " ").trim();
  const entries = [];
  let section = "";
  Array.from(article.querySelectorAll("h1,h2,h3,h4,li,p,.paper-entry")).forEach((el, i) => {
    if (/^H[1-4]$/.test(el.tagName)) {section = el.textContent.trim(); return;}
    if (el.closest(".paper-details")) return;
    if (el.tagName === "P" && el.closest("li")) return;
    if (el.tagName === "LI" && el.classList.contains("has-paper")) return;
    // Nested lists are indexed separately, avoiding repeated results.
    const copy = el.cloneNode(true);
    copy.querySelectorAll("ul,ol").forEach(n => n.remove());
    const searchable = copy.textContent.replace(/\s+/g," ").trim();
    copy.querySelectorAll(".paper-details").forEach(n => n.remove());
    const text = copy.textContent.replace(/\s+/g," ").trim();
    if (!text) return;
    entries.push({id: ensureId(el, "anno-result-", i), text, section, key:normal(searchable+" "+section)});
  });
  function search() {
    const q = normal(input.value);
    list.replaceChildren();
    clear.hidden = !q;
    list.hidden = !q;
    status.textContent = "";
    if (!q) return;
    const words = q.split(" ");
    const matches = entries.filter(e => words.every(w => e.key.includes(w)));
    status.textContent = matches.length + " 件" + (matches.length > 20 ? "（先頭20件を表示）" : "");
    matches.slice(0,20).forEach(e => {
      const li = document.createElement("li");
      const a = document.createElement("a");
      a.href = "#" + encodeURIComponent(e.id);
      a.textContent = e.text.length > 190 ? e.text.slice(0,190) + "…" : e.text;
      li.appendChild(a);
      if (e.section) {
        const label = document.createElement("div");
        label.textContent = e.section;
        label.style.color = "#5b6a7d";
        label.style.fontSize = "12px";
        li.appendChild(label);
      }
      list.appendChild(li);
    });
  }
  input.addEventListener("input", search);
  clear.addEventListener("click", () => {input.value="";search();input.focus();});
})();
