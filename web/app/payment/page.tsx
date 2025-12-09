import MpesaPayment from '@/components/MpesaPayment';

export default function PaymentPage() {
  return (
    <main className="min-h-screen flex flex-col items-center justify-center bg-gray-50 p-4">
      <div className="text-center mb-8">
        <h1 className="text-3xl font-bold text-gray-900">Checkout</h1>
        <p className="text-gray-600 mt-2">Complete your shipment payment securely</p>
      </div>

      {/* Render the Payment Component */}
      <MpesaPayment />
      
      <p className="text-xs text-gray-400 mt-8">
        Secured by Safaricom Daraja 3.0
      </p>
    </main>
  );
}