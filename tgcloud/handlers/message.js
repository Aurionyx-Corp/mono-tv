import { api } from "sdk";
import { monoTvAppUrl, resolveMessage } from "../lib/messages.js";

const APP_BUTTON = {
  inline_keyboard: [[
    {
      text: "Открыть Mono TV",
      web_app: { url: monoTvAppUrl }
    }
  ]]
};

export default async function (message) {
  const chatId = message?.chat?.id;
  if (!chatId || message.chat.type !== "private") return;

  const response = resolveMessage(message.text ?? message.caption ?? "");
  await api.sendMessage({
    chat_id: chatId,
    text: response.text,
    ...(response.openApp ? { reply_markup: APP_BUTTON } : {}),
    disable_web_page_preview: true
  });
}
