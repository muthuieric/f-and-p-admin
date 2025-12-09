import { Router } from 'express';
import prisma from '../db.js';
import { triggerStkPush } from '../services/mpesaService.js';

const router = Router();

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
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/callback', async (req, res) => {
  try {
    // 1. IP Validation
    const rawIp = req.headers['x-forwarded-for'] || req.socket.remoteAddress;
    const ip = rawIp.split(',')[0].trim();

    if (process.env.MPESA_ENV === 'production') {
      if (!SAFARICOM_IPS.some(safeIp => ip.includes(safeIp))) {
        console.warn(`⚠️ Blocked callback from: ${ip}`);
        return res.status(403).send('Forbidden');
      }
    }

    // 2. Secret Validation
    if (req.query.secret !== process.env.MPESA_CALLBACK_SECRET) {
       console.warn(`⚠️ Invalid secret.`);
       return res.status(401).send('Unauthorized');
    }

    // 3. Process Data
    const { Body } = req.body;
    if (!Body.stkCallback) return res.json({ result: 'ignored' });

    const { ResultCode, ResultDesc, CallbackMetadata, CheckoutRequestID } = Body.stkCallback;

    if (ResultCode === 0) {
      // Extract Data safely
      const amountVal = CallbackMetadata.Item.find(i => i.Name === 'Amount')?.Value;
      const receipt = CallbackMetadata.Item.find(i => i.Name === 'MpesaReceiptNumber')?.Value;
      const phoneVal = CallbackMetadata.Item.find(i => i.Name === 'PhoneNumber')?.Value;
      const dateVal = CallbackMetadata.Item.find(i => i.Name === 'TransactionDate')?.Value;

      console.log(`✅ PAYMENT CONFIRMED: ${receipt} | Amount: ${amountVal}`);

      // Parse Safaricom Date (YYYYMMDDHHmmss) to JS Date
      let transactionDate = new Date();
      if (dateVal) {
        const str = String(dateVal);
        const year = str.substring(0, 4);
        const month = str.substring(4, 6) - 1; // Months are 0-indexed in JS
        const day = str.substring(6, 8);
        const hour = str.substring(8, 10);
        const minute = str.substring(10, 12);
        const second = str.substring(12, 14);
        transactionDate = new Date(year, month, day, hour, minute, second);
      }

      // UPDATE DATABASE: Save Receipt, Amount, Date, and Phone
      await prisma.shipment.updateMany({
        where: { checkoutRequestId: CheckoutRequestID },
        data: { 
          paymentStatus: 'Paid', 
          mpesaReceipt: receipt,
          amountPaid: amountVal,
          mpesaPhoneNumber: String(phoneVal),
          paidAt: transactionDate
        }
      });

      if (req.io) {
        req.io.emit('payment_update', {
          checkoutRequestId: CheckoutRequestID,
          status: 'success',
          receipt: receipt,
          amount: amountVal
        });
      }

    } else {
      console.log(`❌ PAYMENT FAILED: ${ResultDesc}`);
      
      // Rollback: Delete the shipment if payment fails immediately
      await prisma.shipment.deleteMany({
        where: { checkoutRequestId: CheckoutRequestID }
      });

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
    console.error("Callback Error:", error);
    res.status(500).json({ result: 'error' });
  }
});

export default router;