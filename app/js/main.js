/* 앱 시작: 모듈 연결 */
import { $, initButtonEffects, initFullscreen, initDialogs } from "./util.js";
import { initSettings } from "./settings.js";
import { initDrawer } from "./drawer.js";
import { initSession, startSession, resumeFromNote } from "./session.js";
import { initNotes } from "./notes.js";
import { initChips } from "./rich.js";
import { initSelectionTools } from "./selection.js";

initButtonEffects();
initDialogs();
initFullscreen($("btnFull"));
initSettings();
initDrawer({ onStart: startSession });
document.getElementById("dock").inert = true;
initSession();
initNotes({ onResume: resumeFromNote });
initChips();
initSelectionTools();

if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
