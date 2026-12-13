// Tranduil's built-in extension: the service worker. Each feature registers its own listeners
// here, at the top level, so Chromium wakes the worker for them after it has stopped.
// No feature may keep state only in this worker's memory: it stops after 30 s idle.
import { capture, startCapture, watchCapture } from "./capture/capture.js";
import { applyDusk, chooseDusk, watchDusk } from "./dusk/dusk-worker.js";
import { onVeil, startPicker, watchHiding } from "./hide/hide.js";
import { watchEarly } from "./hide/early.js";
import { saveStyle, saveVeils } from "./hide/store.js";
import { enter, watchOmnibox } from "./omni/omni.js";
import { toggleReader, watchReader } from "./reader/reader.js";
import { applyShield, watchShield } from "./shield/shield.js";
import { closeIdle, watchIdle } from "./tabs/idle.js";
import { openSwitcher, watchTabs } from "./tabs/tabs.js";

watchShield();
applyShield();
watchHiding();
watchEarly();
watchReader();
watchTabs();
watchIdle();
watchDusk();
applyDusk();
watchCapture();
watchOmnibox();

// For the browser tests (tests/ext): the same entry points the keyboard shortcuts use.
self.tranduil = { startPicker, saveVeils, saveStyle, toggleReader, openSwitcher, closeIdle, chooseDusk, capture, startCapture, enter, onVeil };
