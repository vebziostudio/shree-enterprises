/**
 * Inquiry form controller: client validation, anti-spam cooldown, WhatsApp/Email dispatch,
 * and optional Web3Forms submission when PUBLIC_WEB3FORMS_KEY is configured at build time.
 */

import { BUSINESS_PROFILE } from "../data/catalog.js";
import {
  buildMailtoUrl,
  buildWhatsAppUrl,
  canSubmitNow,
  validateInquiry,
} from "./validators.js";

const FIELD_IDS = ["name", "contact", "category", "message"];

function setFieldError(fieldName, errorText) {
  const input = document.getElementById(`inquiry-${fieldName}`);
  const errorEl = document.getElementById(`error-${fieldName}`);
  if (input) {
    input.setAttribute("aria-invalid", errorText ? "true" : "false");
  }
  if (errorEl) {
    errorEl.textContent = errorText || "";
  }
}

function showFormStatus(type, message) {
  const statusEl = document.getElementById("inquiry-status");
  if (!statusEl) return;
  statusEl.hidden = false;
  statusEl.className = `form-status form-status--${type}`;
  statusEl.textContent = message;
}

export function initInquiryForm() {
  const form = document.getElementById("inquiry-form");
  if (!form) return;

  const web3KeyMeta = document.querySelector('meta[name="web3forms-key"]');
  const web3FormsKey = (web3KeyMeta?.getAttribute("content") || "").trim();
  const directSubmitBtn = document.getElementById("btn-submit-web3forms");
  const emailBtn = document.getElementById("btn-submit-email");

  if (directSubmitBtn && web3FormsKey && !web3FormsKey.startsWith("__")) {
    directSubmitBtn.hidden = false;
  }

  let lastSubmitMs = 0;

  function collectPayload() {
    return {
      name: document.getElementById("inquiry-name")?.value || "",
      contact: document.getElementById("inquiry-contact")?.value || "",
      category: document.getElementById("inquiry-category")?.value || "",
      brand: document.getElementById("inquiry-brand")?.value || "",
      message: document.getElementById("inquiry-message")?.value || "",
      botcheck: document.getElementById("inquiry-botcheck")?.value || "",
    };
  }

  function runValidation() {
    const result = validateInquiry(collectPayload());
    for (const field of FIELD_IDS) {
      setFieldError(field, result.errors[field] || "");
    }
    if (!result.valid) {
      const firstInvalid = FIELD_IDS.find((field) => Boolean(result.errors[field]));
      if (firstInvalid) {
        document.getElementById(`inquiry-${firstInvalid}`)?.focus();
      }
    }
    return result;
  }

  for (const field of FIELD_IDS) {
    const el = document.getElementById(`inquiry-${field}`);
    el?.addEventListener("blur", () => {
      const result = validateInquiry(collectPayload());
      setFieldError(field, result.errors[field] || "");
    });
  }

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const check = runValidation();
    if (!check.valid) {
      showFormStatus("error", "Please fix the highlighted fields before sending your inquiry.");
      return;
    }

    const rate = canSubmitNow(lastSubmitMs, Date.now(), 5000);
    if (!rate.allowed) {
      showFormStatus("error", `Please wait ${rate.waitSeconds}s before opening another dispatch.`);
      return;
    }

    lastSubmitMs = Date.now();
    const waUrl = buildWhatsAppUrl(check.normalized, BUSINESS_PROFILE.whatsappDigits);
    window.open(waUrl, "_blank", "noopener,noreferrer");
    showFormStatus(
      "success",
      "WhatsApp inquiry prepared! If WhatsApp did not open automatically, use Send via Email or call +91 8446081010."
    );
  });

  emailBtn?.addEventListener("click", () => {
    const check = runValidation();
    if (!check.valid) {
      showFormStatus("error", "Please complete the required fields before emailing.");
      return;
    }
    const mailUrl = buildMailtoUrl(check.normalized, BUSINESS_PROFILE.email);
    window.location.href = mailUrl;
    showFormStatus(
      "success",
      `Email draft opened for ${BUSINESS_PROFILE.email}.`
    );
  });

  directSubmitBtn?.addEventListener("click", async () => {
    const check = runValidation();
    if (!check.valid) {
      showFormStatus("error", "Please fix the highlighted fields before sending.");
      return;
    }

    const rate = canSubmitNow(lastSubmitMs, Date.now(), 30000);
    if (!rate.allowed) {
      showFormStatus("error", `Please wait ${rate.waitSeconds} seconds before sending again.`);
      return;
    }

    directSubmitBtn.disabled = true;
    directSubmitBtn.textContent = "Sending...";

    try {
      const response = await fetch("https://api.web3forms.com/submit", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          access_key: web3FormsKey,
          subject: `New Inquiry: ${check.normalized.category} - Shree Enterprises`,
          from_name: "Shree Enterprises Website",
          name: check.normalized.name,
          contact: check.normalized.contact,
          category: check.normalized.category,
          brand: check.normalized.brand || "Not specified",
          message: check.normalized.message,
          botcheck: false,
        }),
      });
      const json = await response.json();
      if (!response.ok || !json.success) {
        throw new Error(json.message || "Submission rejected");
      }
      lastSubmitMs = Date.now();
      form.reset();
      showFormStatus(
        "success",
        "Thank you! Your inquiry has been sent to Shree Enterprises. You can also message +91 7875359705 on WhatsApp for urgent stock checks."
      );
    } catch {
      showFormStatus(
        "error",
        "Online relay could not be reached. Please click 'Send via WhatsApp' or 'Send via Email' right below—your message is preserved."
      );
    } finally {
      directSubmitBtn.disabled = false;
      directSubmitBtn.textContent = "Send Direct Message";
    }
  });
}

