---
title: Get alerts on WhatsApp
category: Settings and team
order: 10
summary: Connect your own WhatsApp Business number so your store's alerts arrive on WhatsApp, step by step.
---

**Who it is for:** Store owners, and team members who can manage notifications.

Your store's alerts are sent from your own WhatsApp Business number to a phone your team reads. You set the number up once with Meta, the company that runs WhatsApp, and Meta bills you for the messages. Routeit does not provide a number.

## What it costs

Meta charges no monthly fee for this. You pay Meta for each alert that is delivered, and the price depends on the country of the phone that receives it. Routeit's alerts are utility messages, the kind Meta prices for order, delivery and payment updates, which cost far less than marketing messages. You are not charged for a message that is not delivered.

Meta sets these prices and can change them. See [Meta's current prices](https://business.whatsapp.com/products/platform-pricing).

## Before you start

Have these ready:

- A phone number for your business that is not in use in the WhatsApp app. Your alerts are sent from it.
- A different phone that has WhatsApp, to receive the alerts.
- A payment card, for Meta's charges.
- About half an hour. Meta then reviews your message templates, which usually takes a few minutes and can take up to a day.

## Step 1. Set up your account with Meta

1. Go to business.facebook.com and create a Meta Business account for your store, or open the one you have.
2. Go to developers.facebook.com, choose **My apps**, then **Create app**. Pick the **Business** type, then add the **WhatsApp** product to the app.
3. In the app, open **WhatsApp**, then **API setup**. Add your business phone number and confirm it with the code Meta sends.
4. On the same page, copy the **Phone number ID**. It is a long number, not the phone number itself.
5. In Meta Business settings, open **Users**, then **System users**. Add a system user with the Admin role and give it your app and your WhatsApp account with full control.
6. Select **Generate token** for that system user. Choose your app, set the token to never expire, and tick the two WhatsApp permissions, one for messaging and one for management. Copy the token and keep it private.
7. In WhatsApp Manager, add a payment method. Meta blocks the messages a business starts until one is in place.

## Step 2. Connect it to your store

1. In Routeit, open **Settings**, select **Integrations** and open **WhatsApp**.
2. Under **Step 1. Connect your WhatsApp Business number**, paste the token into **Access token** and the ID into **Phone number ID**.
3. Select **Connect**. Routeit checks both with Meta and shows the number and name it found.

## Step 3. Create the message templates

WhatsApp only lets a business start a conversation with a message Meta has approved in advance, called a template. There is one for each alert.

1. Select **Create missing templates**. Routeit writes the templates on your account for you.
2. Wait for Meta to review them.
3. Select **Check with Meta** to see where each one stands. An alert is sent once its template shows **Approved**.

If you already have templates of your own, type their names beside each alert and select **Save names**. Each one needs exactly two blanks in its text: the first is filled with the alert's title and the second with its details. Empty a name to switch that alert off on WhatsApp.

## Step 4. Choose who receives the alerts

1. On the same card, under **Step 2. Choose the phone that receives the alerts**, enter the phone number with its country code in **WhatsApp number**. It must be a different number from the one that sends the alerts.
2. Select **Save**.
3. Open your notification settings and tick the **WhatsApp** column for each alert you want.

## Step 5. Send a test message

Under **Send a test message**, enter a phone number, choose an alert and select **Send test message**. The message should arrive within a few seconds.

## What happens next

Alerts you ticked in the **WhatsApp** column arrive on the number you saved, sent from your own WhatsApp Business number and name.

To stop, select **Disconnect my number** and confirm. WhatsApp alerts stop until a number is connected again. Your templates stay on your Meta account.

## If something goes wrong

- If the token is not accepted, create a new one for the system user, set to never expire, and paste the whole of it.
- If the phone number ID is not recognised, copy it again from **API setup**, and check the system user has been given your WhatsApp account.
- If you see that Meta is not letting the account send messages, read the reasons listed under it. The usual one is a missing or failed payment method. Fix it in WhatsApp Manager, then select **Check with Meta**.
- If a template shows **Has a typo**, its text has leftover brackets from a blank that was pasted twice. Type a new name beside the alert, select **Save names**, then select **Create missing templates**.
- If a template shows **Wrong language**, it exists in another language than the one your account uses. Create it in the same language.
- If a template shows **Rejected by Meta**, open it in WhatsApp Manager to read why, correct it and submit it again.
- If a test message does not arrive, check that the template shows **Approved** and that the receiving phone has WhatsApp.
- If you are told that alerts cannot be sent to the number that sends them, enter a different phone as the one that receives the alerts.
- If you are told the number is already connected to another store, use a different number. One number serves one store.
