---
title: Connect your own Telegram bot
category: Settings and team
order: 9
summary: Get order alerts, check orders and message drivers and customers from Telegram, with a bot that carries your store name.
---

**Who it is for:** Store owners, and team members who can manage notifications.

Your store can have its own Telegram bot. It sends your alerts to a chat you choose, answers questions about your orders, and passes your messages on to drivers and customers.

## Create the bot in Telegram

1. In Telegram, open the chat with **BotFather**, the official account Telegram uses to create bots.
2. Send /newbot.
3. Choose a name for your bot, then a username that ends in "bot".
4. BotFather replies with a token, a long code made of numbers and letters. Copy it.

Keep the token private. Anyone who has it can control your bot.

## Connect it to your store

1. Open **Settings** and select **Integrations**.
2. Open **Telegram** and find **Your own Telegram bot**.
3. Paste the token into **Bot token** and select **Connect**.
4. Select **Open your bot and press Start**. Telegram opens your bot. Press **Start** there.

Pressing **Start** links that chat to your store. Alerts are sent to it, and commands are accepted from it. Until a chat is linked, nothing can be sent.

To link another chat later, select **Link a chat**, then open the bot from the link and press **Start**. To link a teammate's chat, select **Copy link** and send them the link: whoever opens it and presses **Start** is linked. Each link works once and stops working after 15 minutes.

## Choose which alerts you get

Open your notification settings and use the **Telegram** column to choose the alerts that go to Telegram.

## Commands your bot understands

Type these in the linked chat. The same list is shown in **Settings** once the bot is connected, and in the bot's own menu in Telegram.

- /orders shows your active orders.
- /order followed by an order number shows that order.
- /today shows today at a glance.
- /drivers shows the drivers on duty.
- /driver followed by an order number and your message sends the message to the driver on that order.
- /customer followed by an order number and your message sends the message to the customer on that order.
- /help shows what the bot can do.

## Remove a chat or disconnect the bot

- To stop one chat getting alerts, select **Remove** beside it.
- To stop everything, select **Disconnect bot** and confirm. Alerts and commands stop at once and the linked chats are removed. You can connect a bot again at any time.

## If something goes wrong

- If the token is not accepted, copy it again from BotFather and paste the whole of it.
- If you are told the bot is already connected to another store, create a new bot for this store. One bot serves one store.
- If your bot does not answer at all, open **Settings**, select **Integrations** and open **Telegram**. Routeit checks the bot's connection with Telegram when that page opens and repairs it if needed. Then send the command again. You can also select **Reconnect to Telegram** if it is shown.
- If the bot answers that the chat is not linked, select **Link a chat**, open the link and press **Start**.
- If no alerts arrive, check that a chat is listed under your bot. If none is, open the bot and press **Start**. Then check the **Telegram** column in your notification settings.
- If you are told that Telegram no longer accepts your token, paste a new token to connect again.
- If the bot answers that it could not find an order, check the order number.
- If you cannot connect a bot at all, contact Routeit support.
