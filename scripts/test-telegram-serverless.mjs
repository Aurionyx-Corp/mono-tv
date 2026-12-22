import assert from "node:assert/strict";
import { monoTvAppUrl, resolveMessage } from "../tgcloud/lib/messages.js";

assert.equal(monoTvAppUrl, "https://aurionyx-corp.github.io/mono-tv/");

assert.match(resolveMessage("/start").text, /Mono TV — AURIONYX Media/);
assert.equal(resolveMessage("/start").openApp, true);
assert.match(resolveMessage("/start@MonoTV_app_Bot").text, /выпуски, передачи и архив/i);
assert.match(resolveMessage("/help").text, /\/start, \/help, \/about, \/open/);
assert.equal(resolveMessage("/help").openApp, true);
assert.match(resolveMessage("/about").text, /AURIONYX Media/);
assert.equal(resolveMessage("/about").openApp, false);
assert.equal(resolveMessage("/open").openApp, true);
assert.match(resolveMessage("/unknown").text, /Такой команды пока нет/);
assert.equal(resolveMessage("/unknown").openApp, true);
assert.match(resolveMessage("Привет").text, /Я бот-помощник Mono TV/);
assert.equal(resolveMessage("Привет").openApp, true);
assert.match(resolveMessage("").text, /Я бот-помощник Mono TV/);

console.log("✓ Telegram Serverless bot message tests passed.");
