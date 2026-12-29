import React from 'react';

export default function CookiePolicy() {
  return (
    <div className="mx-auto w-full max-w-3xl flex-1 bg-white px-6 py-14 sm:px-12">
      <h1 className="font-display mb-4 text-5xl">Cookie Policy</h1>
      
      <div className="space-y-6 text-stone-700">
        <section>
          <h2 className="text-xl font-semibold text-ink mb-3">What are cookies?</h2>
          <p>
            Cookies are small text files that are placed on your computer or mobile device when you browse websites. 
            They are widely used to make websites work, or work more efficiently, as well as to provide information to the owners of the site.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-semibold text-ink mb-3">How we use cookies</h2>
          <p>F&P Courier uses cookies for the following purposes:</p>
          <ul className="list-disc pl-5 mt-2 space-y-1">
            <li><strong>Essential Cookies:</strong> These are necessary for the website to function (e.g., allowing you to log in to your portal securely).</li>
            <li><strong>Performance Cookies:</strong> These help us understand how visitors interact with our website by collecting and reporting information anonymously.</li>
            <li><strong>Functionality Cookies:</strong> These allow the website to remember choices you make (such as your language or the region you are in).</li>
          </ul>
        </section>

        <section>
          <h2 className="text-xl font-semibold text-ink mb-3">Managing Cookies</h2>
          <p>
            Most web browsers allow some control of most cookies through the browser settings. 
            To find out more about cookies, including how to see what cookies have been set, visit <a href="https://www.aboutcookies.org" className="text-brand-strong hover:underline">www.aboutcookies.org</a> or <a href="https://www.allaboutcookies.org" className="text-brand-strong hover:underline">www.allaboutcookies.org</a>.
          </p>
        </section>
      </div>
    </div>
  );
}