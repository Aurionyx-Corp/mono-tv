const APP_URL = "https://aurionyx-corp.github.io/mono-tv/";

export function resolveMessage(input) {
  const text = typeof input === "string" ? input.trim() : "";
  const firstToken = text.split(/\s+/, 1)[0] || "";
  const command = firstToken.split("@", 1)[0].toLowerCase();

  if (command === "/start") {
    return {
      text: [
        "Привет! Это Mono TV — AURIONYX Media.",
        "",
        "Здесь собраны выпуски, передачи и архив Mono TV.",
        "Открой приложение кнопкой ниже. Если кнопка меню уже доступна внизу чата, она тоже ведёт в Mono TV."
      ].join("\n"),
      openApp: true
    };
  }

  if (command === "/help") {
    return {
      text: [
        "Помощь по Mono TV",
        "",
        "• Открой Mono TV кнопкой ниже или через кнопку меню.",
        "• Выбирай выпуск в каталоге и запускай просмотр.",
        "• Раздел Mono AI пока работает в архивном режиме и отвечает по опубликованным материалам.",
        "",
        "Команды: /start, /help, /about, /open"
      ].join("\n"),
      openApp: true
    };
  }

  if (command === "/about") {
    return {
      text: "Mono TV — медиаплатформа AURIONYX Media: выпуски, передачи и архив в одном месте.",
      openApp: false
    };
  }

  if (command === "/open") {
    return { text: "Открывай Mono TV:", openApp: true };
  }

  if (command.startsWith("/")) {
    return {
      text: "Такой команды пока нет. Используй /help, чтобы посмотреть доступные команды.",
      openApp: true
    };
  }

  return {
    text: "Я бот-помощник Mono TV. Чтобы перейти к выпускам и передачам, открой приложение кнопкой ниже. Список команд: /help.",
    openApp: true
  };
}

export const monoTvAppUrl = APP_URL;
