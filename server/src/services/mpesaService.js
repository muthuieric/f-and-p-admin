import axios from 'axios';
import { ApiError } from '../lib/errors.js';
import { logger } from '../lib/logger.js';

const nairobiTimestamp = (date) =>
  new Date(date.getTime() + 3 * 3_600_000).toISOString().replace(/\D/g, '').slice(0, 14);

/** Daraja sends times such as 20251209143000 in Nairobi time (UTC+3). */
export function parseMpesaDate(value) {
  const m = /^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})$/.exec(String(value ?? ''));
  return m ? new Date(`${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6]}+03:00`) : new Date();
}

export function createMpesaClient(config, http = axios) {
  const baseURL = config.MPESA_ENV === 'production' ? 'https://api.safaricom.co.ke' : 'https://sandbox.safaricom.co.ke';
  let cached = { token: null, expires: 0 };

  async function accessToken() {
    if (cached.token && Date.now() < cached.expires - 300_000) return cached.token;
    const { data } = await http.get(`${baseURL}/oauth/v1/generate?grant_type=client_credentials`, {
      auth: { username: config.MPESA_CONSUMER_KEY ?? '', password: config.MPESA_CONSUMER_SECRET ?? '' },
      timeout: 15_000,
    });
    cached = { token: data.access_token, expires: Date.now() + Number(data.expires_in) * 1000 };
    return cached.token;
  }

  const signed = () => {
    const Timestamp = nairobiTimestamp(new Date());
    return { BusinessShortCode: config.MPESA_SHORTCODE, Password: Buffer.from(`${config.MPESA_SHORTCODE}${config.MPESA_PASSKEY}${Timestamp}`).toString('base64'), Timestamp };
  };

  return {
    /**
     * Asks what became of a prompt. Returns null while there is no final answer.
     * A success here has no receipt number: only the callback carries it.
     */
    async stkQuery(checkoutRequestId) {
      if (!config.MPESA_SHORTCODE || !config.MPESA_PASSKEY) return null;
      try {
        const token = await accessToken();
        const { data } = await http.post(`${baseURL}/mpesa/stkpushquery/v1/query`, { ...signed(), CheckoutRequestID: checkoutRequestId }, { headers: { Authorization: `Bearer ${token}` }, timeout: 20_000 });
        // 4999 means the customer hasn't answered yet
        if (data.ResponseCode !== '0' || !/^\d+$/.test(String(data.ResultCode ?? '')) || String(data.ResultCode) === '4999') return null;
        return { resultCode: Number(data.ResultCode), resultDesc: String(data.ResultDesc ?? '').slice(0, 500) };
      } catch (error) {
        // Safaricom answers "still being processed" with a 500, so this is usually not a fault
        logger.warn('mpesa query had no answer', { status: error.response?.status, code: error.response?.data?.errorCode ?? error.code });
        return null;
      }
    },

    async stkPush({ phoneNumber, amount, reference }) {
      if (!config.MPESA_CALLBACK_SECRET || !config.MPESA_CALLBACK_URL) {
        throw new ApiError(503, 'PAYMENTS_NOT_CONFIGURED', 'M-Pesa payments are not available right now.');
      }
      try {
        const token = await accessToken();
        const callback = new URL(config.MPESA_CALLBACK_URL);
        callback.searchParams.set('secret', config.MPESA_CALLBACK_SECRET);
        const { data } = await http.post(
          `${baseURL}/mpesa/stkpush/v1/processrequest`,
          {
            ...signed(),
            TransactionType: 'CustomerPayBillOnline',
            Amount: amount,
            PartyA: phoneNumber,
            PartyB: config.MPESA_SHORTCODE,
            PhoneNumber: phoneNumber,
            CallBackURL: callback.toString(),
            AccountReference: reference.slice(0, 12),
            TransactionDesc: 'Shipment',
          },
          { headers: { Authorization: `Bearer ${token}` }, timeout: 20_000 },
        );
        if (data.ResponseCode !== '0') throw Object.assign(new Error('STK push rejected'), { response: { data } });
        return data;
      } catch (error) {
        logger.warn('mpesa stk push failed', { status: error.response?.status, code: error.response?.data?.errorCode ?? error.code });
        throw new ApiError(502, 'MPESA_UNAVAILABLE', 'M-Pesa could not start the payment. Check the number and try again.');
      }
    },
  };
}
