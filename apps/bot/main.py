import asyncio
import logging
import os

from aiogram import Bot, Dispatcher
from aiogram.filters import CommandStart
from aiogram.types import InlineKeyboardButton, InlineKeyboardMarkup, Message, WebAppInfo

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("goodvoog.bot")


async def main():
    token = os.getenv("TELEGRAM_BOT_TOKEN", "").strip()
    if not token:
        logger.warning("TELEGRAM_BOT_TOKEN is not configured; bot is idle until a token is added.")
        await asyncio.Event().wait()

    bot = Bot(token)
    dp = Dispatcher()

    @dp.message(CommandStart())
    async def start(message: Message):
        url = os.getenv("MINI_APP_URL", "").strip()
        keyboard = None
        if url.startswith("https://"):
            keyboard = InlineKeyboardMarkup(
                inline_keyboard=[
                    [InlineKeyboardButton(text="Открыть GoodVoog", web_app=WebAppInfo(url=url))]
                ]
            )
        await message.answer(
            "GoodVoog Control\nПанель продавца и уведомления. "
            "Часть функций пока находится в разработке.",
            reply_markup=keyboard,
        )

    try:
        await dp.start_polling(bot)
    finally:
        await bot.session.close()


if __name__ == "__main__":
    asyncio.run(main())
