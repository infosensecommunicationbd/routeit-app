---
title: Take card payments with your own Stripe account
category: Settings and team
order: 8
summary: Connect your Stripe account so customers can pay for their orders by card, with the money going straight to you.
---

**Who it is for:** Store owners and admins.

When your store is connected to Stripe, customers can choose **Card** when they place an order. The payment goes straight to your own Stripe account.

## Before you start

You need a Stripe account. In your Stripe dashboard, open **Developers**, then **API keys**. You will copy two keys from there:

- the **Publishable key**, which starts with pk
- the **Secret key**, which starts with sk

Use your live keys to take real payments. Test keys only accept Stripe test cards.

## Steps

1. Open **Settings** and select **Integrations**.
2. Find **Stripe** and select it to open it.
3. Turn on **Enable Stripe**.
4. Paste your **Publishable key** and your **Secret key**.
5. Select **Save**.

## What happens next

Customers ordering from your store now see **Card** among the ways to pay.

A card is charged when the order is placed. If the order is cancelled, or the delivery fails, the payment is refunded to the customer's card automatically.

Your secret key is stored encrypted. After you save, it is shown masked, with only its last characters visible. Leave it as it is to keep using it, or paste a new one to replace it.

## Stop taking card payments

- To pause card payments, turn off **Enable Stripe** and select **Save**. Customers can no longer choose **Card**. Orders already paid by card are still refunded if they are cancelled.
- To remove your keys altogether, select **Remove saved details** and confirm.

## If something goes wrong

- If customers do not see **Card**, check that **Enable Stripe** is on and that both keys are saved.
- If payments fail for every customer, check that you pasted both keys from the same Stripe account, and that they are live keys.
- If you cannot remove your saved details, a card-paid order is still in progress or a refund is still on its way. Try again once those orders are finished.
- If saving fails, try again, and check you are signed in as a role that can manage settings.
