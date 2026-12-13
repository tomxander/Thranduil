// Tranduil's built-in extension: the service worker. Each feature registers its own listeners
// here, at the top level, so Chromium wakes the worker for them after it has stopped.
// No feature may keep state only in this worker's memory: it stops after 30 s idle.
import { applyShield, watchShield } from "./shield/shield.js";

watchShield();
applyShield();
