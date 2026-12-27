import React from 'react';

export default function TermsOfService() {
  return (
    <div className="max-w-4xl mx-auto px-4 py-12 sm:px-6 lg:px-8 bg-white min-h-screen">
      <h1 className="text-3xl font-bold text-slate-900 mb-6">Terms of Service</h1>
      <p className="text-slate-600 mb-8">Effective Date: October 25, 2025</p>

      <div className="space-y-6 text-slate-700">
        <section>
          <h2 className="text-xl font-semibold text-slate-900 mb-3">1. Agreement to Terms</h2>
          <p>
            By accessing our website and using our delivery services, you agree to be bound by these Terms of Service. 
            If you do not agree to these terms, please do not use our services.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-semibold text-slate-900 mb-3">2. Services</h2>
          <p>
            F&P Courier provides logistics and delivery services within Nairobi and surrounding environs. 
            We reserve the right to refuse service to anyone for any reason at any time.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-semibold text-slate-900 mb-3">3. Prohibited Items</h2>
          <p>You agree not to use our service to transport illegal or hazardous goods, including but not limited to:</p>
          <ul className="list-disc pl-5 mt-2 space-y-1">
            <li>Explosives, firearms, or ammunition.</li>
            <li>Illegal drugs or narcotics.</li>
            <li>Live animals (unless explicitly agreed upon).</li>
            <li>Stolen goods.</li>
          </ul>
        </section>

        <section>
          <h2 className="text-xl font-semibold text-slate-900 mb-3">4. Payments</h2>
          <p>
            Payments must be made via the approved methods (M-Pesa or Cash on Delivery). 
            Prepaid orders are prioritized. For Cash on Delivery (COD), the receiver must pay the full amount upon receipt of the package.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-semibold text-slate-900 mb-3">5. Liability and Insurance</h2>
          <p>
            While we take every precaution to ensure safe delivery, F&P Courier&apos;s liability for lost or damaged packages is limited to the declared value of the item, 
            up to a maximum of KES 50,000, provided that the loss or damage occurred while the item was in our custody. 
            Claims must be filed within 48 hours of the delivery date.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-semibold text-slate-900 mb-3">6. Governing Law</h2>
          <p>
            These terms shall be governed by and defined following the laws of Kenya. F&P Courier and yourself irrevocably consent that the courts of Kenya shall have exclusive jurisdiction to resolve any dispute which may arise in connection with these terms.
          </p>
        </section>
      </div>
    </div>
  );
}