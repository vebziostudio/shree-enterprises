/**
 * Main storefront entrypoint: mobile drawer, brand directory interactivity,
 * offering card shortcuts, and resilient map fallback.
 */

import { renderBrandsDirectory } from "./brand-filter.js";
import { initQrAndCopyControls, showToast } from "./qr-switcher.js";
import { initInquiryForm } from "./inquiry.js";

function initMobileDrawer() {
  const toggleBtn = document.getElementById("menu-toggle");
  const drawer = document.getElementById("mobile-drawer");
  const closeBtn = document.getElementById("drawer-close");
  if (!toggleBtn || !drawer) return;

  const drawerLinks = drawer.querySelectorAll("a");

  function openDrawer() {
    drawer.hidden = false;
    toggleBtn.setAttribute("aria-expanded", "true");
    closeBtn?.focus();
    document.body.classList.add("drawer-open");
  }

  function closeDrawer(restoreFocus = true) {
    drawer.hidden = true;
    toggleBtn.setAttribute("aria-expanded", "false");
    document.body.classList.remove("drawer-open");
    if (restoreFocus) toggleBtn.focus();
  }

  toggleBtn.addEventListener("click", () => {
    const isExpanded = toggleBtn.getAttribute("aria-expanded") === "true";
    if (isExpanded) closeDrawer();
    else openDrawer();
  });

  closeBtn?.addEventListener("click", () => closeDrawer());
  drawer.addEventListener("click", (event) => {
    if (event.target === drawer) closeDrawer();
  });

  drawerLinks.forEach((link) => {
    link.addEventListener("click", () => closeDrawer(false));
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !drawer.hidden) {
      closeDrawer();
    }
  });
}

function initBrandDirectory() {
  const gridEl = document.getElementById("brands-grid");
  const emptyEl = document.getElementById("brands-empty");
  const countEl = document.getElementById("brands-count");
  const searchInput = document.getElementById("brand-search");
  const clearSearchBtn = document.getElementById("brand-search-clear");
  const resetEmptyBtn = document.getElementById("reset-brand-filters");
  const filterButtons = Array.from(document.querySelectorAll("[data-brand-filter]"));
  const brandSelect = document.getElementById("inquiry-brand");

  if (!gridEl || !emptyEl || !countEl) return;

  let activeCategory = "all";
  let activeQuery = "";

  function handleInquireBrand(brandName) {
    if (brandSelect) {
      brandSelect.value = brandName;
    }
    document.getElementById("contact")?.scrollIntoView({ behavior: "smooth" });
    document.getElementById("inquiry-name")?.focus();
    showToast(`Selected ${brandName} in Quick Inquiry`);
  }

  function updateView() {
    for (const btn of filterButtons) {
      btn.setAttribute(
        "aria-pressed",
        btn.dataset.brandFilter === activeCategory ? "true" : "false"
      );
    }
    if (clearSearchBtn) {
      clearSearchBtn.hidden = activeQuery.length === 0;
    }
    renderBrandsDirectory({
      gridEl,
      emptyEl,
      countEl,
      category: activeCategory,
      query: activeQuery,
      onInquireBrand: handleInquireBrand,
    });
  }

  filterButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      activeCategory = btn.dataset.brandFilter || "all";
      updateView();
    });
  });

  searchInput?.addEventListener("input", () => {
    activeQuery = searchInput.value;
    updateView();
  });

  clearSearchBtn?.addEventListener("click", () => {
    if (searchInput) searchInput.value = "";
    activeQuery = "";
    updateView();
    searchInput?.focus();
  });

  resetEmptyBtn?.addEventListener("click", () => {
    activeCategory = "all";
    activeQuery = "";
    if (searchInput) searchInput.value = "";
    updateView();
  });

  document.querySelectorAll("[data-offering-filter]").forEach((btn) => {
    btn.addEventListener("click", () => {
      activeCategory = btn.getAttribute("data-offering-filter") || "all";
      updateView();
      document.getElementById("brands")?.scrollIntoView({ behavior: "smooth" });
    });
  });

  updateView();
}

function initMapResilience() {
  const iframe = document.getElementById("store-map-iframe");
  const fallback = document.getElementById("map-fallback");
  if (!iframe || !fallback) return;

  iframe.addEventListener("error", () => {
    iframe.hidden = true;
    fallback.classList.add("is-active");
  });
}

document.addEventListener("DOMContentLoaded", () => {
  initMobileDrawer();
  initBrandDirectory();
  initQrAndCopyControls();
  initInquiryForm();
  initMapResilience();
});
