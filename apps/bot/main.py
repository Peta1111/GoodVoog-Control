import asyncio
import logging
import os

from aiogram import Bot, Dispatcher
from aiogram.filters import Command, CommandStart
from aiogram.types import (
    BotCommand,
    InlineKeyboardButton,
    InlineKeyboardMarkup,
    MenuButtonWebApp,
    Message,
    WebAppInfo,
)

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("goodvoog.bot")


def mini_app_keyboard(url: str) -> InlineKeyboardMarkup | None:
    if not url.startswith("https://"):
        return None
    return InlineKeyboardMarkup(
        inline_keyboard=[
            [InlineKeyboardButton(text="Открыть GoodVoog", web_app=WebAppInfo(url=url))]
        ]
    )


async def main():
    token = os.getenv("TELEGRAM_BOT_TOKEN", "").strip()
    if not token:
        logger.warning(
            "TELEGRAM_BOT_TOKEN is not configured; bot is idle until a token is added."
        )
        await asyncio.Event().wait()
        return

    bot = Bot(token)
    dp = Dispatcher()
    mini_app_url = os.getenv("MINI_APP_URL", "").strip()
    keyboard = mini_app_keyboard(mini_app_url)

    @dp.message(CommandStart())
    async def start(message: Message):
        text = (
            "GoodVoog Control\n"
            "Панель управления товарами и настройками продавца.\n\n"
            "Часть возможностей появится после подключения разрешённой интеграции с площадкой."
        )
        if keyboard:
            text += "\nОткрой Mini App, чтобы перейти в панель."
        else:
            text += "\nMini App пока не настроен. Попробуй позже."
        await message.answer(text, reply_markup=keyboard)

    @dp.message(Command("app"))
    async def open_app(message: Message):
        if keyboard:
            await message.answer("Открыть панель GoodVoog:", reply_markup=keyboard)
        else:
            await message.answer("Адрес Mini App пока не настроен.")

    @dp.message(Command("help"))
    async def help_command(message: Message):
        await message.answer(
            "Команды GoodVoog:\n"
            "/start — главное меню\n"
            "/app — открыть Mini App\n"
            "/help — помощь\n\n"
            "Не отправляй сюда пароли Playerok, cookies или другие секреты. "
            "Подключение площадки пока не активировано."
        )

    @dp.message(Command("status"))
    async def status_command(message: Message):
        await message.answer(
            "Статус: бот запущен.\n"
            "Mini App: " + ("настроен" if keyboard else "не настроен") + ".\n"
            "Playerok: не подключён. Автоматические действия не выполняются."
        )

    try:
        await bot.set_my_commands(
            [
                BotCommand(command="start", description="Главное меню"),
                BotCommand(command="app", description="Открыть GoodVoog"),
                BotCommand(command="status", description="Статус сервиса"),
                BotCommand(command="help", description="Помощь"),
            ]
        )
        if keyboard:
            await bot.set_chat_menu_button(
                menu_button=MenuButtonWebApp(
                    text="GoodVoog", web_app=WebAppInfo(url=mini_app_url)
                )
            )
        await dp.start_polling(bot)
    finally:
        await bot.session.close()


if __name__ == "__main__":
    asyncio.run(main())
