"use client";

import { useState, useEffect } from "react";
import axios from "axios";
import { io } from "socket.io-client";

// Ensure this matches your backend URL
const socket = io("http://localhost:4000");

export default function MpesaPayment() {
  const [phone, setPhone] = useState("");
  const [amount, setAmount] = useState<number>(1);
  const [loading, setLoading] = useState(false);
  const [checkoutId, setCheckoutId] = useState<string | null>(null);
  const [status, setStatus] = useState<{ type: 'success' | 'error' | 'info'; msg: string } | null>(null);

  useEffect(() => {
    // DEBUG: Check connection
    socket.on("connect", () => console.log("🟢 Socket Connected:", socket.id));
    socket.on("disconnect", () => console.log("🔴 Socket Disconnected"));

    // Listen for payment updates
    socket.on("payment_update", (data: any) => {
      console.log("📡 SIGNAL RECEIVED:", data); // Check if this logs in your browser!

      // IMPORTANT: Matches the specific transaction ID
      if (data.checkoutRequestId === checkoutId) {
        if (data.status === 'success') {
          setStatus({ 
            type: 'success', 
            msg: `🎉 PAYMENT CONFIRMED!\nReceipt: ${data.receipt}\nAmount: KES ${data.amount}` 
          });
          setLoading(false);
        } else {
          setStatus({ 
            type: 'error', 
            msg: `❌ Transaction Failed: ${data.reason}` 
          });
          setLoading(false);
        }
      } else {
        console.log("⚠️ Ignored signal for different checkout ID:", data.checkoutRequestId);
      }
    });

    return () => {
      socket.off("payment_update");
      socket.off("connect");
    };
  }, [checkoutId]); // Important dependency

  const handlePayment = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setStatus({ type: 'info', msg: "Check your phone for the PIN prompt..." });

    try {
      const { data } = await axios.post("http://localhost:4000/api/mpesa/stkpush", {
        phoneNumber: phone,
        amount: amount,
      });

      console.log("Initiation Response:", data);

      if (data.ResponseCode === "0") {
        setCheckoutId(data.CheckoutRequestID);
        // We stay in 'loading' state until the socket event arrives
      } else {
        setStatus({ type: 'error', msg: `⚠️ Error: ${data.CustomerMessage}` });
        setLoading(false);
      }
    } catch (err: any) {
      console.error(err);
      setStatus({ type: 'error', msg: "❌ Connection failed." });
      setLoading(false);
    }
  };

  return (
    <div className="p-6 bg-white border rounded-xl shadow-sm max-w-sm mx-auto mt-6">
      <h2 className="text-xl font-bold text-gray-800 mb-4">Pay with M-Pesa</h2>
      
      <form onSubmit={handlePayment} className="space-y-4">
        <div>
          <label className="text-sm font-medium text-gray-700 block mb-1">Phone Number</label>
          <input
            type="text"
            placeholder="2547..."
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="w-full p-2 border rounded-lg focus:ring-2 focus:ring-green-500 outline-none transition"
            required
          />
        </div>

        <div>
          <label className="text-sm font-medium text-gray-700 block mb-1">Amount (KES)</label>
          <input
            type="number"
            value={amount}
            onChange={(e) => setAmount(Number(e.target.value))}
            className="w-full p-2 border rounded-lg focus:ring-2 focus:ring-green-500 outline-none transition"
            required
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          className={`w-full py-2.5 rounded-lg font-semibold text-white transition-all
            ${loading ? 'bg-yellow-500 animate-pulse cursor-wait' : 'bg-green-600 hover:bg-green-700'}`}
        >
          {loading ? "Waiting for PIN..." : "Pay Now"}
        </button>
      </form>

      {status && (
        <div className={`mt-4 p-3 rounded-lg text-sm whitespace-pre-wrap font-medium text-center
          ${status.type === 'success' ? 'bg-green-100 text-green-800 border border-green-200' : 
            status.type === 'error' ? 'bg-red-50 text-red-700 border border-red-200' : 
            'bg-blue-50 text-blue-700 border border-blue-200'}`}>
          {status.msg}
        </div>
      )}
    </div>
  );
}