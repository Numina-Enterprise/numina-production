const offers = Object.freeze({
  diagnostic: ["Operational Agent Diagnostic", "$10,000 USD"],
  audit: ["Agentic Systems & Operations Audit", "$25,000 USD"],
  retainer: ["Strategic Operations Retainer", "$50,000 USD / month"],
  "credits-10k": ["Numina Compute - 10K Credits", "$10 USD"],
  "credits-100k": ["Numina Compute - 100K Credits", "$100 USD"],
  "credits-1m": ["Numina Compute - 1M Credits", "$1,000 USD"]
});

const params = new URLSearchParams(location.search);
const key = params.get("offering");
const orderId = params.get("order_id");
const selected = Object.hasOwn(offers, key) ? offers[key] : null;
const invoiceLink = document.querySelector("#invoice");

if (selected) {
  document.querySelector("#offering").textContent = selected[0];
  document.querySelector("#price").textContent = selected[1];
  const ref = orderId ? ` [Order ${orderId}]` : "";
  const subject = `Numina checkout request: ${selected[0]}${ref}`;
  const body = `Please confirm scope, availability, and approved USD payment instructions for: ${selected[0]} (${selected[1]})${ref}. No payment has been made.`;
  invoiceLink.href = `mailto:skott34@numinalabs.xyz?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
} else {
  invoiceLink.href = "/contact";
}
