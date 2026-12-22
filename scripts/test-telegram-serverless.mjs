import assert from "node:assert/strict";
import { monoTvAppUrl, resolveMessage } from "../tgcloud/lib/messages.js";

assert.equal(monoTvAppUrl, "https://aurionyx-corp.github.io/mono-tv/");

assert.match(resolveMessage("/start").text, /Mono TV — AURIONYX Media/);
assert.match(resolveMessage("/start@MonoTV_app_Bot").text, /выпуски, передачи и архив/i);
assert.match(resolveMessage("/help").text, /\/start, \/help, \/about, \/open/);
assert.match(resolveMessage("/about").text, /AURIONYX Media/);
assert.equal(resolveMessage("/open").openApp, true);
assert.match(resolveMessage("/unknown").text, /Такой команды пока нет/);
assert.match(resolveMessage("Привет").text, /Я бот-помощник Mono TV/);
assert.match(resolveMessage("").text, /Я бот-помощник Mono TV/);

console.log("✓ Telegram Serverless bot message tests passed.");
