import axios from 'axios';
import 'dotenv/config';

const getBaseUrl = () => {
  return process.env.MPESA_ENV === 'production'
    ? 'https://api.safaricom.co.ke'
    : 'https://sandbox.safaricom.co.ke';
};

let tokenCache = {
  token: null,
  expiry: 0
};

export const getAccessToken = async () => {
  const now = Date.now();
  if (tokenCache.token && now < tokenCache.expiry - 300000) {
    return tokenCache.token;
  }

  const credentials = Buffer.from(
    `${process.env.MPESA_CONSUMER_KEY}:${process.env.MPESA_CONSUMER_SECRET}`
  ).toString('base64');

  try {
    const { data } = await axios.get(
      `${getBaseUrl()}/oauth/v1/generate?grant_type=client_credentials`,
      {
        headers: { Authorization: `Basic ${credentials}` },
      }
    );

    tokenCache.token = data.access_token;
    tokenCache.expiry = now + (parseInt(data.expires_in) * 1000);
    return tokenCache.token;
  } catch (error) {
    console.error('M-Pesa Auth Error:', error.response?.data || error.message);
    throw new Error('Failed to authenticate with Safaricom');
  }
};

export const triggerStkPush = async (phoneNumber, amount) => {
  const token = await getAccessToken();
  const date = new Date();
  const timestamp = date.toISOString().replace(/[^0-9]/g, '').slice(0, 14);

  const password = Buffer.from(
    `${process.env.MPESA_SHORTCODE}${process.env.MPESA_PASSKEY}${timestamp}`
  ).toString('base64');

  let formattedPhone = phoneNumber.replace(/\+/g, '');
  if (formattedPhone.startsWith('0')) {
    formattedPhone = `254${formattedPhone.slice(1)}`;
  }

  // --- SECURITY UPDATE: Append the secret to the URL ---
  // Safaricom will return this exact URL to us.
  const secureCallbackUrl = `${process.env.MPESA_CALLBACK_URL}?secret=${process.env.MPESA_CALLBACK_SECRET}`;

  const payload = {
    BusinessShortCode: process.env.MPESA_SHORTCODE,
    Password: password,
    Timestamp: timestamp,
    TransactionType: 'CustomerPayBillOnline',
    Amount: Math.floor(amount),
    PartyA: formattedPhone,
    PartyB: process.env.MPESA_SHORTCODE,
    PhoneNumber: formattedPhone,
    CallBackURL: secureCallbackUrl, // <--- Using the secure URL
    AccountReference: 'LogisticsApp',
    TransactionDesc: 'Shipment Payment'
  };

  try {
    const response = await axios.post(
      `${getBaseUrl()}/mpesa/stkpush/v1/processrequest`,
      payload,
      { headers: { Authorization: `Bearer ${token}` } }
    );
    return response.data;
  } catch (error) {
    throw error.response ? error.response.data : error;
  }
};