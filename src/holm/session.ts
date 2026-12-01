import { app } from "@/app";
import { BeforeUnloadService } from "@/service/BeforeUnloadService";

export type Member = {
  member: true;
  scope: string;
  account: string;
  logout: string;
  picture?: string;
};
export type Session = Member | { member: false; login: string };
function local(value: unknown, path?: string): string {
  if (typeof value !== "string" || !value) {
    throw Error("Missing account link");
  }
  const url = new URL(value, window.location.origin);
  if (
    url.origin !== window.location.origin ||
    url.username ||
    url.password ||
    (path && url.pathname !== path)
  ) {
    throw Error("Invalid account link");
  }
  return url.href;
}
export async function session(): Promise<Session> {
  const example = new URLSearchParams(window.location.search).get("example");
  const back =
    "/p/create/sprite/" +
    (example && /^(moon-moth|pond-scout|ember-lamp)$/.test(example)
      ? `?example=${example}`
      : "");
  const response = await fetch(
    `/api/session?return=${encodeURIComponent(back)}`,
    { cache: "no-store", signal: AbortSignal.timeout(7000) }
  );
  if (!response.ok) {
    throw Error("Account unavailable");
  }
  const s = await response.json();
  if (s.member === false) {
    return { member: false, login: local(s.login, "/auth/login") };
  }
  if (
    s.member !== true ||
    typeof s.scope !== "string" ||
    !/^[a-f0-9]{64}$/.test(s.scope)
  ) {
    throw Error("Invalid session");
  }
  let picture;
  try {
    picture = local(s.picture);
  } catch {
    /* neutral fallback */
  }
  return {
    member: true,
    scope: s.scope,
    account: local(s.account, "/auth/account"),
    logout: local(s.logout, "/auth/logout"),
    picture
  };
}
export function button(text: string): HTMLButtonElement {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "button button-primary";
  b.textContent = text;
  return b;
}
export function installAccount(s: Session | null, isBusy: () => boolean): void {
  const root = document.createElement("div"),
    toggle = button(""),
    panel = document.createElement("div");
  root.className = "holm-account";
  toggle.className = "holm-avatar";
  toggle.setAttribute("aria-label", "Holm account");
  toggle.setAttribute("aria-expanded", "false");
  panel.className = "holm-panel";
  panel.hidden = true;
  root.append(toggle, panel);
  document.querySelector(".fake-piskelapp-header")?.append(root);
  const icon = document.createElement("span");
  icon.className = "holm-person";
  icon.setAttribute("aria-hidden", "true");
  toggle.append(icon);
  if (s?.member && s.picture) {
    const img = document.createElement("img");
    img.alt = "";
    img.src = s.picture;
    img.onerror = () => {
      img.hidden = true;
    };
    toggle.append(img);
  }
  function link(text: string, href: string) {
    const a = document.createElement("a");
    a.textContent = text;
    a.href = href;
    panel.append(a);
  }
  const channel =
    typeof BroadcastChannel !== "undefined"
      ? new BroadcastChannel("piskel-session-change")
      : null;
  let leaving = false,
    checkNumber = 0;
  async function leave() {
    if (leaving) {
      return;
    }
    leaving = true;
    document.body.classList.add("holm-locked");
    // Keep the old member's recovery snapshot in the old member's browser database.
    try {
      await Promise.race([
        app.backupService?.backup(),
        new Promise((resolve) => window.setTimeout(resolve, 900))
      ]);
    } catch {
      /* best effort */
    }
    BeforeUnloadService.confirmedSessionExit = true;
    window.location.reload();
  }
  const status = document.createElement("div");
  status.setAttribute("role", "status");
  async function recheck() {
    const n = ++checkNumber;
    if (s?.member) {
      document.body.classList.add("holm-locked");
    }
    try {
      const current = await session();
      if (n !== checkNumber || leaving) {
        return;
      }
      if (
        !s ||
        current.member !== s.member ||
        (s.member && current.member && s.scope !== current.scope)
      ) {
        if (!s?.member && app.savedStatusService?.isDirty()) {
          status.textContent =
            "Account changed. Save your local edits, then reload to use the account.";
          return;
        }
        await leave();
        return;
      }
      document.body.classList.remove("holm-locked");
    } catch {
      if (n === checkNumber && s?.member) {
        document.body.classList.add("holm-locked");
      }
    }
  }
  const lock = document.createElement("div");
  lock.className = "holm-lock";
  lock.textContent = "Checking your Holm session… ";
  const retry = button("Retry");
  retry.onclick = () => void recheck();
  lock.append(retry);
  document.body.append(lock);
  if (channel) {
    channel.onmessage = () => void recheck();
  }
  window.addEventListener("piskel-check-session", () => void recheck());
  window.addEventListener("pageshow", (e) => {
    if (e.persisted) {
      void recheck();
    }
  });
  document.addEventListener("visibilitychange", () => {
    if (s?.member && document.hidden) {
      document.body.classList.add("holm-locked");
    } else if (!document.hidden) {
      void recheck();
    }
  });
  if (!s) {
    status.textContent = "Account unavailable. Local editing is available.";
    const again = button("Retry");
    again.onclick = () => void recheck();
    panel.append(again);
  } else if (s.member) {
    link("Account", s.account);
    const logout = button("Sign out");
    panel.append(logout);
    logout.onclick = async () => {
      if (isBusy()) {
        status.textContent = "Wait for the current save operation.";
        return;
      }
      if (
        app.savedStatusService?.isDirty() &&
        !window.confirm(
          "Sign out and leave unsaved changes? Cancel to save first."
        )
      ) {
        return;
      }
      logout.disabled = true;
      try {
        const r = await fetch(s.logout, {
          method: "POST",
          headers: { Accept: "application/json" },
          redirect: "error"
        });
        if (!r.ok) {
          throw Error();
        }
        channel?.postMessage("changed");
        await leave();
      } catch {
        logout.disabled = false;
        status.textContent = "Sign out failed. Try again.";
      }
    };
  } else {
    link("Sign in", s.login);
  }
  panel.append(status);
  link("Credits", "/notices.txt");
  const close = () => {
    panel.hidden = true;
    toggle.setAttribute("aria-expanded", "false");
  };
  toggle.onclick = () => {
    if (!panel.hidden) {
      close();
      return;
    }
    panel.hidden = false;
    toggle.setAttribute("aria-expanded", "true");
    panel.querySelector<HTMLElement>("a,button")?.focus();
  };
  document.addEventListener("pointerdown", (e) => {
    if (!root.contains(e.target as Node)) {
      close();
    }
  });
  root.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      e.preventDefault();
      close();
      toggle.focus();
    }
  });
}
