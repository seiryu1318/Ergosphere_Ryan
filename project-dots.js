(() => {
  const lifetime = 15 * 24 * 60 * 60 * 1000;
  const refreshInterval = 30 * 60 * 1000;
  const storageKey = "ryan-project-publication-times-v1";
  const manifest = "https://raw.githubusercontent.com/seiryu1318/Ergosphere_Ryan/main/project-updates.json";
  const links = [...document.querySelectorAll(".category-project-link, .mobile-category-link")];
  const items = [...links, ...document.querySelectorAll(".roadmap-card[data-project], .mobile-roadmap-item[data-project]")];
  const projects = Object.create(null);
  const debuts = Object.create(null);
  // The history snapshot also works during the initial fetch and offline.
  // Mark a first publication once. A later deployment is an update.
  for (const card of document.querySelectorAll(".roadmap-card[data-published-at]")) {
    const id = card.dataset.project;
    const time = Date.parse(card.dataset.publishedAt);
    if (!Number.isFinite(time) || time > Date.now()) continue;
    projects[id] = time;
    if (card.hasAttribute("data-debut")) debuts[id] = time;
  }
  let expiryTimer;
  let pending = false;
  let lastRefresh = 0;

  function remember(dates) {
    for (const link of links) {
      const id = link.dataset.project;
      const published = Date.parse(dates?.[id]);
      if (Number.isFinite(published) && published <= Date.now()) {
        projects[id] = Math.max(projects[id] || 0, published);
      }
    }
  }

  function decorate(element, fresh, updated, showLabel = false) {
    if (!element) return;
    if (element.classList.contains("has-work-change") !== updated) {
      element.classList.toggle("has-work-change", updated);
      if (updated) element.setAttribute("aria-description", "최근 업데이트");
      else element.removeAttribute("aria-description");
    }
    if (element.classList.contains("has-new-project") === fresh) return;
    element.classList.toggle("has-new-project", fresh);
    if (fresh) {
      const shine = document.createElement("span");
      shine.className = "project-shine";
      shine.setAttribute("aria-hidden", "true");
      element.append(shine);
      if (showLabel) {
        const badge = document.createElement("span");
        badge.className = "project-new-label";
        badge.textContent = "New";
        const host = element.matches(".mobile-category-link") ? element.querySelector("strong")
          : element.querySelector(".password-primary") || element;
        host.append(badge);
      }
    } else {
      element.querySelectorAll(".project-shine, .project-new-label").forEach(node => node.remove());
    }
  }

  function render() {
    const now = Date.now();
    let nextExpiry = Infinity;
    for (const item of items) {
      const id = item.dataset.project;
      const time = projects[id];
      const expiry = time + lifetime;
      const active = time <= now && now < expiry;
      const fresh = active && time === debuts[id];
      decorate(item, fresh, active && !fresh, true);
      if (active) nextExpiry = Math.min(nextExpiry, expiry);
    }
    document.querySelectorAll("[data-category-column], .mobile-menu-category").forEach(section => {
      const updated = Boolean(section.querySelector("a.has-work-change"));
      const fresh = Boolean(section.querySelector("a.has-new-project"));
      const trigger = section.matches("details") ? section.querySelector("summary")
        : document.querySelector('.category-trigger[data-category="' + section.dataset.categoryColumn + '"]');
      decorate(trigger, fresh, updated);
      decorate(section.querySelector("h2"), false, updated);
    });
    clearTimeout(expiryTimer);
    if (Number.isFinite(nextExpiry)) expiryTimer = setTimeout(render, nextExpiry - now);
  }

  async function refresh() {
    render();
    if (pending || document.hidden || Date.now() - lastRefresh < refreshInterval) return;
    pending = true;
    try {
      for (const url of [manifest, "./project-updates.json"]) {
        try {
          const response = await fetch(url, {cache: "no-cache", signal: AbortSignal.timeout(8000)});
          if (!response.ok) continue;
          const payload = await response.json();
          if (!payload.projects || typeof payload.projects !== "object") continue;
          remember(payload.projects);
          render();
          const dates = Object.fromEntries(Object.entries(projects).map(([id, time]) => [id, new Date(time).toISOString()]));
          try { localStorage.setItem(storageKey, JSON.stringify(dates)); } catch {}
          lastRefresh = Date.now();
          break;
        } catch { /* Try the copy served with the portal when GitHub is unavailable. */ }
      }
    } finally {
      pending = false;
    }
  }

  try { remember(JSON.parse(localStorage.getItem(storageKey))); } catch {}
  refresh();
  window.addEventListener("pageshow", refresh);
  document.addEventListener("visibilitychange", refresh);
  window.addEventListener("online", refresh);
  setInterval(refresh, refreshInterval);
})();
