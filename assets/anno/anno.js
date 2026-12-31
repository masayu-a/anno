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
      if (pair[0].getBoundingClientRect().top <= 110) current = pair;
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
  Array.from(article.querySelectorAll("h1,h2,h3,h4,li,p")).forEach((el, i) => {
    if (/^H[1-4]$/.test(el.tagName)) {section = el.textContent.trim(); return;}
    if (el.tagName === "P" && el.closest("li")) return;
    // Nested lists are indexed separately, avoiding repeated results.
    const copy = el.cloneNode(true);
    copy.querySelectorAll("ul,ol").forEach(n => n.remove());
    const text = copy.textContent.replace(/\s+/g," ").trim();
    if (!text) return;
    entries.push({id: ensureId(el, "anno-result-", i), text, section, key:normal(text+" "+section)});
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
