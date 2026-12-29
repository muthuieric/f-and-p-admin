import React from 'react';

export default function PrivacyPolicy() {
  return (
    <div className="mx-auto w-full max-w-3xl flex-1 bg-white px-6 py-14 sm:px-12">
      <h1 className="font-display mb-4 text-5xl">Privacy Policy</h1>
      <p className="text-stone-600 mb-8">Last Updated: October 25, 2025</p>

      <div className="space-y-6 text-stone-700">
        <section>
          <h2 className="text-xl font-semibold text-ink mb-3">1. Introduction</h2>
          <p>
            F&P Courier (&ldquo;we&rdquo;, &ldquo;us&rdquo;, or &ldquo;our&rdquo;) respects your privacy and is committed to protecting your personal data. 
            This privacy policy will inform you as to how we look after your personal data when you visit our website 
            or use our delivery services and tell you about your privacy rights and how the law protects you.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-semibold text-ink mb-3">2. Data We Collect</h2>
          <p>We may collect, use, store and transfer different kinds of personal data about you which we have grouped together follows:</p>
          <ul className="list-disc pl-5 mt-2 space-y-1">
            <li><strong>Identity Data:</strong> First name, last name, username or similar identifier.</li>
            <li><strong>Contact Data:</strong> Billing address, delivery address, email address and telephone numbers (including M-Pesa numbers).</li>
            <li><strong>Transaction Data:</strong> Details about payments to and from you and other details of services you have purchased from us.</li>
            <li><strong>Technical Data:</strong> Internet protocol (IP) address, your login data, browser type and version, time zone setting and location.</li>
          </ul>
        </section>

        <section>
          <h2 className="text-xl font-semibold text-ink mb-3">3. How We Use Your Data</h2>
          <p>We will only use your personal data when the law allows us to. Most commonly, we will use your personal data in the following circumstances:</p>
          <ul className="list-disc pl-5 mt-2 space-y-1">
            <li>To register you as a new customer.</li>
            <li>To process and deliver your orders (including managing payments via M-Pesa).</li>
            <li>To manage our relationship with you (notifying you about changes to our terms or privacy policy).</li>
            <li>To send you tracking updates via SMS or Email regarding your package status.</li>
          </ul>
        </section>

        <section>
          <h2 className="text-xl font-semibold text-ink mb-3">4. Data Security</h2>
          <p>
            We have put in place appropriate security measures to prevent your personal data from being accidentally lost, used or accessed in an unauthorized way, altered or disclosed. 
            In addition, we limit access to your personal data to those employees, agents, contractors and other third parties who have a business need to know.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-semibold text-ink mb-3">5. Contact Us</h2>
          <p>
            If you have any questions about this privacy policy or our privacy practices, please contact us at: <br />
            Email: privacy@fp-courier.com <br />
            Address: Westlands Commercial Center, Nairobi, Kenya
          </p>
        </section>
      </div>
    </div>
  );
}