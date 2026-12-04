// Все подлянки Акта 2: каждая регистрирует себя в реестре (registry.js). Новая подлянка — новый модуль
// и одна строка здесь; round.js править не нужно.
import "./caravan.js";
import "./sandstorm.js";
import "./monkey.js";
import "./sleep.js";
import "./torch.js";
import "./gems.js";
import "./hack.js";
import "./lag.js";
import "./rune.js";
import "./chomp.js";

export { TRICKS, clearLive, liveBlocks, liveKey, liveKeyUp, startTrick } from "./registry.js";
