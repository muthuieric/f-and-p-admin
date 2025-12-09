import { Router } from 'express';
import { triggerStkPush } from '../services/mpesaService.js';

const router = Router();

// 🔒 SECURITY LAYER 1: Safaricom IP Whitelist
const SAFARICOM_IPS = [
  '196.201.214.200', '196.201.214.206', '196.201.213.114',
  '196.201.214.207', '196.201.214.208', '196.201.213.44',
  '196.201.212.127', '196.201.212.138', '196.201.212.129',
  '196.201.212.136', '196.201.212.74', '196.201.212.69'
];

router.post('/stkpush', async (req, res) => {
  try {
    const { phoneNumber, amount } = req.body;
    const result = await triggerStkPush(phoneNumber, amount);
    
    // Send back the ID so frontend can track it
    res.json(result);
  } catch (error) {
    console.error("STK Push Error:", error.message);
    res.status(500).json({ error: 'Payment initiation failed' });
  }
});

router.post('/callback', (req, res) => {
  try {
    // 🔒 SECURITY LAYER 1: IP Validation
    // 'x-forwarded-for' is needed if you are behind Nginx or a Load Balancer
    const rawIp = req.headers['x-forwarded-for'] || req.socket.remoteAddress;
    const ip = rawIp.split(',')[0].trim(); // Get the first IP in the list

    if (process.env.MPESA_ENV === 'production') {
      const isSafaricom = SAFARICOM_IPS.includes(ip);
      if (!isSafaricom) {
        console.error(`🚨 SECURITY ALERT: Blocked callback from unauthorized IP: ${ip}`);
        return res.status(403).json({ message: 'Forbidden' });
      }
    }

    // 🔒 SECURITY LAYER 2: Secret Token Verification
    // We check if the ?secret=... in the URL matches our .env
    const { secret } = req.query;
    if (!secret || secret !== process.env.MPESA_CALLBACK_SECRET) {
      console.error(`🚨 SECURITY ALERT: Invalid or missing secret token.`);
      return res.status(401).json({ message: 'Unauthorized' });
    }

    // --- PROCESSING THE PAYMENT ---
    const { Body } = req.body;
    if (!Body.stkCallback) return res.json({ result: 'ignored' });

    const { ResultCode, ResultDesc, CallbackMetadata, CheckoutRequestID } = Body.stkCallback;

    // 🔒 SECURITY LAYER 3: Idempotency (Prevent Double Payment)
    // TODO: In your actual DB code, check if this 'CheckoutRequestID' 
    // is already marked as 'PAID' in your database. 
    // if (database.find(CheckoutRequestID).status === 'PAID') return res.json({result: 'success'});

    if (ResultCode === 0) {
      const amount = CallbackMetadata.Item.find(i => i.Name === 'Amount').Value;
      const receipt = CallbackMetadata.Item.find(i => i.Name === 'MpesaReceiptNumber').Value;
      
      console.log(`✅ SECURE PAYMENT RECEIVED: ${receipt} | KES ${amount}`);

      // Emit to frontend
      if (req.io) {
        console.log(`📡 Emitting 'payment_update' for ID: ${CheckoutRequestID}`);
        req.io.emit('payment_update', {
          checkoutRequestId: CheckoutRequestID,
          status: 'success',
          receipt: receipt,
          amount: amount
        });
      }
    } else {
      console.log(`❌ PAYMENT FAILED: ${ResultDesc}`);
      if (req.io) {
        req.io.emit('payment_update', {
          checkoutRequestId: CheckoutRequestID,
          status: 'failed',
          reason: ResultDesc
        });
      }
    }

    res.json({ result: 'success' });
  } catch (error) {
    console.error("Callback Processing Error:", error);
    res.status(500).json({ result: 'error' });
  }
});

export default router;