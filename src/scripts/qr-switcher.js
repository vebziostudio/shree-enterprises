/**
 * Interactive QR code switcher and accessible clipboard copy helper.
 */

import { QR_MODES } from "../data/catalog.js";

/**
 * Displays a polite live toast message.
 * @param {string} message
 */
export function showToast(message) {
  const toastEl = document.getElementById("live-toast");
  if (!toastEl) return;
  toastEl.textContent = message;
  toastEl.classList.add("is-visible");
  window.clearTimeout(showToast._timer);
  showToast._timer = window.setTimeout(() => {
    toastEl.classList.remove("is-visible");
  }, 2800);
}

/**
 * Initializes the QR switcher tabs and copy-to-clipboard actions.
 */
export function initQrAndCopyControls() {
  const tabs = Array.from(document.querySelectorAll("[data-qr-mode]"));
  const imgEl = document.getElementById("qr-preview-img");
  const titleEl = document.getElementById("qr-preview-title");
  const captionEl = document.getElementById("qr-preview-caption");

  function selectQrMode(modeId) {
    const mode = QR_MODES.find((item) => item.id === modeId) || QR_MODES[0];
    for (const tab of tabs) {
      const selected = tab.dataset.qrMode === mode.id;
      tab.setAttribute("aria-selected", selected ? "true" : "false");
      tab.tabIndex = selected ? 0 : -1;
    }
    if (imgEl) {
      imgEl.src = mode.imgPath;
      imgEl.alt = mode.alt;
    }
    if (titleEl) titleEl.textContent = mode.title;
    if (captionEl) captionEl.textContent = mode.caption;
  }

  tabs.forEach((tab, index) => {
    tab.addEventListener("click", () => selectQrMode(tab.dataset.qrMode));
    tab.addEventListener("keydown", (event) => {
      if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
      event.preventDefault();
      const delta = event.key === "ArrowRight" ? 1 : -1;
      const nextIndex = (index + delta + tabs.length) % tabs.length;
      const nextTab = tabs[nextIndex];
      selectQrMode(nextTab.dataset.qrMode);
      nextTab.focus();
    });
  });

  const copyButtons = document.querySelectorAll("[data-copy-value]");
  copyButtons.forEach((btn) => {
    btn.addEventListener("click", async () => {
      const value = btn.getAttribute("data-copy-value") || "";
      const label = btn.getAttribute("data-copy-label") || "Value";
      try {
        if (navigator.clipboard && window.isSecureContext) {
          await navigator.clipboard.writeText(value);
        } else {
          const temp = document.createElement("textarea");
          temp.value = value;
          temp.setAttribute("readonly", "");
          temp.style.position = "fixed";
          temp.style.opacity = "0";
          document.body.appendChild(temp);
          temp.select();
          document.execCommand("copy");
          document.body.removeChild(temp);
        }
        showToast(`${label} copied: ${value}`);
      } catch {
        showToast(`Copy manually: ${value}`);
      }
    });
  });
}

