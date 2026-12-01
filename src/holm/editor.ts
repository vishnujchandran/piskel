// Only the opt-in build uses this entry. Initialize recovery storage before starting Piskel.
import "@/main";
import { app } from "@/app";
import { BackupDatabase } from "@/database/BackupDatabase";
import { PiskelDatabase } from "@/database/PiskelDatabase";
import { PaletteService } from "@/service/palette/PaletteService";
import { installAccount, session } from "./session";
import { installSaves } from "./saves";
import { openExample } from "./examples";
import "./style.css";

async function start() {
  // This flag is authored only in the static Kids entry point. No session
  // lookup, account UI, gallery fetch or private writes in this mode.
  const kids = document.documentElement.dataset.piskelMode === "kids";
  const s = kids ? null : await session().catch(() => null);
  if (kids) {
    PiskelDatabase.DB_NAME = "PiskelKidsSprites";
    BackupDatabase.DB_NAME = "PiskelKidsSessions";
    PaletteService.storageKey = "piskel.kids.palettes";
  } else if (s?.member) {
    BackupDatabase.DB_NAME = `PiskelSessionsDatabase.account.${s.scope}`;
  }
  app.init?.();
  window.pskl._releaseVersion = "0.15.2-SNAPSHOT";
  if (!kids) {
    const isBusy = s?.member ? installSaves(s) : () => false;
    installAccount(s, isBusy);
    await openExample(new URLSearchParams(window.location.search));
  }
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
