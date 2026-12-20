import asyncio,os
from aiogram import Bot,Dispatcher
from aiogram.filters import CommandStart
from aiogram.types import Message,InlineKeyboardMarkup,InlineKeyboardButton,WebAppInfo
from apps.api.app.main import settings
async def main():
 if not settings.telegram_bot_token: raise RuntimeError('TELEGRAM_BOT_TOKEN is required')
 bot=Bot(settings.telegram_bot_token); dp=Dispatcher()
 @dp.message(CommandStart())
 async def start(message:Message):
  url=os.getenv('MINI_APP_URL','')
  kb=InlineKeyboardMarkup(inline_keyboard=[[InlineKeyboardButton(text='Открыть GoodVoog',web_app=WebAppInfo(url=url))]]) if url.startswith('https://') else None
  await message.answer('GoodVoog Control\nПанель продавца и уведомления. Сейчас доступен демонстрационный режим.',reply_markup=kb)
 await dp.start_polling(bot)
if __name__=='__main__': asyncio.run(main())
