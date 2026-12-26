// The homepage rail (index.qmd): Quarto puts the listing's categories in its own margin
// column, which the rail layout replaces, so move them into the rail's folded Categories.
// Also tag each post in the feed that is one of the recent projects.
(function () {
  const cats = document.querySelector("#quarto-margin-sidebar .quarto-listing-category");
  const fold = document.querySelector(".home-cats");
  if (cats && fold) {
    const n = cats.querySelectorAll(".category").length - 1; // less "All"
    fold.querySelector("summary").insertAdjacentHTML("beforeend", ` <span>(${n})</span>`);
    fold.append(cats);
  }

  const norm = (h) => new URL(h, document.baseURI).pathname.replace(/index\.html$/, "");
  const posts = new Map([...document.querySelectorAll("#listing-blog-listings .quarto-post")]
    .map((el) => [norm(el.querySelector(".listing-title a")?.getAttribute("href") || ""), el]));
  document.querySelectorAll(".proj-list [data-post]").forEach((li) => {
    const el = posts.get(norm(li.dataset.post)); if (!el) return;
    const tag = document.createElement("span");
    tag.className = "proj-feed-tag";
    tag.append(li.querySelector(".proj-status").cloneNode(true), "project");
    el.querySelector(".listing-title").append(tag);
  });
})();

// The feed, tightened: each post's date and reading time move up into its tag line,
// the first post of each year shows the year in the margin, and the heading counts the posts.
(function () {
  const items = [...document.querySelectorAll("#listing-blog-listings .quarto-post")];
  let year = null;
  items.forEach((el) => {
    const meta = el.querySelector(".metadata");
    const date = el.querySelector(".listing-date")?.textContent.trim() || "";
    const mins = el.querySelector(".listing-reading-time")?.textContent.trim() || "";
    let cats = el.querySelector(".listing-categories");
    if (!cats) {
      cats = document.createElement("div");
      cats.className = "listing-categories";
      el.querySelector(".listing-description")?.before(cats);
    }
    const ms = +el.dataset.listingDateSort;
    const d = ms ? new Date(ms) : null;
    const inline = document.createElement("span");
    inline.className = "meta-inline";
    inline.textContent = [d ? d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" }) : date, mins].filter(Boolean).join(" · ");
    cats.append(inline);
    meta?.remove();
    const y = d ? d.getUTCFullYear() : null;
    if (y && y !== year) {
      year = y;
      const mark = document.createElement("span");
      mark.className = "yr"; mark.textContent = y; mark.setAttribute("aria-hidden", "true");
      el.append(mark);
    }
  });
  const h = document.querySelector("#blog-feed > h2, .home-main > h2");
  if (h && items.length) {
    const n = document.createElement("span");
    n.className = "feed-count"; n.textContent = `${items.length} posts`;
    h.append(n);
  }
})();
