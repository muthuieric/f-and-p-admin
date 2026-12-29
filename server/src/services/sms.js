import axios from 'axios';
import { logger } from '../lib/logger.js';
import { normalizeKenyanPhone } from '../lib/phone.js';
import { deliveryCode } from './deliveryOtp.js';
import { canRetry, receiverKey } from './receiver.js';

// Work sent late by a phone that had no signal must not text people about the past
const TOO_LATE_MS = 30 * 60_000;

/** Sends one text through Africa's Talking. */
export function createSmsSender(config, http = axios) {
  const sandbox = config.AT_USERNAME === 'sandbox';
  const url = `https://api.${sandbox ? 'sandbox.' : ''}africastalking.com/version1/messaging`;
  return async function sendSms(to, message) {
    const form = new URLSearchParams({ username: config.AT_USERNAME, to: `+${to}`, message, ...(config.AT_SENDER_ID && { from: config.AT_SENDER_ID }) });
    const { data } = await http.post(url, form, { headers: { apiKey: config.AT_API_KEY, Accept: 'application/json' }, timeout: 15_000 });
    const result = data?.SMSMessageData?.Recipients?.[0];
    // 100-102: processed, sent, queued
    if (!result || ![100, 101, 102].includes(result.statusCode)) throw new Error(`SMS refused: ${result?.status ?? data?.SMSMessageData?.Message ?? 'no answer'}`);
  };
}

/** Texts to the person receiving the package. Does nothing until SMS is set up. */
export function createReceiverSms({ config, sendSms }) {
  const enabled = Boolean(config.AT_USERNAME && config.AT_API_KEY);

  async function text(shipment, at, message) {
    const phone = normalizeKenyanPhone(shipment.receiverPhone);
    if (!enabled || !phone || Date.now() - at > TOO_LATE_MS) return;
    try {
      await sendSms(phone, message);
    } catch (error) {
      logger.error('receiver sms failed', { trackingNumber: shipment.trackingNumber, reason: error.message });
    }
  }
  // The key lets the receiver pin their location, choose a new time and rate the delivery
  const url = (s) => {
    const key = receiverKey(config.DELIVERY_OTP_SECRET, s.id);
    return config.WEB_URL ? `${config.WEB_URL}/track?number=${s.trackingNumber}${key ? `&key=${key}` : ''}` : null;
  };
  const link = (s, words) => (url(s) ? ` ${words}: ${url(s)}` : '');

  return {
    collected(s, at) {
      if (config.SMS_ASK_LOCATION && url(s) && config.DELIVERY_OTP_SECRET && !s.pinnedByReceiver) {
        void text(s, at, `F&P Courier has a package for you, ${s.trackingNumber}. Help the rider find you, pin your exact location: ${url(s)}`);
      }
    },
    failed(s, at) {
      if (canRetry(s)) void text(s, at, `F&P Courier could not deliver ${s.trackingNumber}.${link(s, 'Choose a new time')}`);
    },
    // Never awaited: a slow SMS provider must not hold up the rider
    onTheWay(s, at) {
      const code = deliveryCode(config.DELIVERY_OTP_SECRET, s.id);
      void text(s, at, `F&P Courier: package ${s.trackingNumber} is on its way to you.${link(s, 'Track it')}${code ? ` Delivery code: ${code}. Give it to the rider only when you have the package.` : ''}`);
    },
    leftWith(s, at) {
      void text(s, at, `F&P Courier: package ${s.trackingNumber} was delivered and left with ${s.receivedBy}. Not right? Contact the sender.${link(s, 'Rate us')}`);
    },
  };
}
