const copyButtons = document.querySelectorAll("[data-copy]");
const statusEl = document.querySelector("[data-copy-status]");

async function copyText(text) {
  if (navigator.clipboard && window.isSecureContext) {
    await navigator.clipboard.writeText(text);
    return true;
  }
  const area = document.createElement("textarea");
  area.value = text;
  area.setAttribute("readonly", "");
  area.style.position = "fixed";
  area.style.opacity = "0";
  document.body.appendChild(area);
  area.select();
  const ok = document.execCommand("copy");
  area.remove();
  return ok;
}

for (const btn of copyButtons) {
  btn.addEventListener("click", async () => {
    const value = btn.getAttribute("data-copy") || "";
    try {
      const ok = await copyText(value);
      if (!ok) throw new Error("copy failed");
      btn.textContent = "Copied";
      btn.dataset.copied = "true";
      if (statusEl) statusEl.textContent = `${value} copied to clipboard.`;
      window.setTimeout(() => {
        btn.textContent = "Copy";
        delete btn.dataset.copied;
        if (statusEl) statusEl.textContent = "";
      }, 2200);
    } catch {
      if (statusEl) statusEl.textContent = `Could not copy automatically — select ${value} and copy it manually.`;
    }
  });
}

for (const el of document.querySelectorAll("[data-year]")) {
  el.textContent = String(new Date().getFullYear());
}
