// Navigation for the local design proof. No remote scripts, services or tracking.
const examples = document.querySelector('a[href="#more-examples"]');
examples?.addEventListener("click", (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey || e.shiftKey || e.button !== 0)
    return;
  e.preventDefault();
  document.getElementById("more-examples").scrollIntoView({
    behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
      ? "instant"
      : "smooth"
  });
});
const triggers = [...document.querySelectorAll("header button[aria-controls]")];
function closeAll(except) {
  for (const b of triggers)
    if (b !== except) {
      b.setAttribute("aria-expanded", "false");
      document.getElementById(b.getAttribute("aria-controls")).hidden = true;
    }
}
for (const button of triggers)
  button.addEventListener("click", () => {
    const menu = document.getElementById(button.getAttribute("aria-controls"));
    closeAll(button);
    menu.hidden = !menu.hidden;
    button.setAttribute("aria-expanded", String(!menu.hidden));
    if (!menu.hidden) menu.querySelector("a").focus();
  });
document.addEventListener("click", (e) => {
  if (!e.target.closest("header button[aria-controls]")) closeAll();
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    const b = triggers.find(
      (el) => el.getAttribute("aria-expanded") === "true"
    );
    closeAll();
    b?.focus();
  }
});
