// Only the opt-in build uses this entry. Initialize recovery storage before starting Piskel.
import "@/main";
import { app } from "@/app";
import { BackupDatabase } from "@/database/BackupDatabase";
import { installAccount, session } from "./session";
import { installSaves } from "./saves";
import { openExample } from "./examples";
import "./style.css";

async function start() {
  const s = await session().catch(() => null);
  if (s?.member) {
    BackupDatabase.DB_NAME = `PiskelSessionsDatabase.account.${s.scope}`;
  }
  app.init?.();
  window.pskl._releaseVersion = "0.15.2-SNAPSHOT";
  const isBusy = s?.member ? installSaves(s) : () => false;
  installAccount(s, isBusy);
  await openExample(new URLSearchParams(window.location.search).get("example"));
  for (const cb of window.piskelReadyCallbacks ?? []) {
    cb();
  }
  document.getElementById("loading-mask")?.remove();
}
start().catch(() => {
  const mask = document.getElementById("loading-mask");
  if (mask) {
    mask.textContent = "The editor could not start. Reload to try again.";
  }
});
