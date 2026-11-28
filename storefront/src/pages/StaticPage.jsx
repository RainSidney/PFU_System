import { useEffect } from 'react';

// Starter text only. Replace it with the shop's real policies and have the legal pages reviewed
// by a qualified person for the country the shop operates in before launch.
const PAGES = {
  about: {
    title: 'About PFU Clothing Line',
    body: [
      'PFU Clothing Line is a small local brand making simple, comfortable everyday clothing.',
      'Every piece is designed to last, and every order is packed by hand.',
    ],
  },
  faq: {
    title: 'Frequently asked questions',
    body: [
      'How do I pay? You can pay cash on delivery, or by bank or e-wallet transfer. Payment details appear after you place the order.',
      'How long does delivery take? Delivery time depends on your location. We will update your order when it ships and include a tracking number.',
      'Can I change or cancel my order? You can cancel from your account while the order is still pending. After that, please contact us.',
      'What if an item is sold out? Sold-out sizes and colors are disabled on the product page. Check back later or contact us.',
    ],
  },
  shipping: {
    title: 'Shipping and returns',
    body: [
      'Shipping: a flat shipping fee applies, and orders over the free-shipping amount ship free. The exact amounts are shown in your cart.',
      'Orders are packed and shipped after payment is confirmed (or the order is confirmed, for cash on delivery).',
      'Returns: tell us within 7 days of delivery if an item is wrong or damaged and we will arrange a replacement or refund. Items must be unworn with tags attached.',
      '[Replace this text with the shop\'s real shipping and returns policy.]',
    ],
  },
  privacy: {
    title: 'Privacy policy',
    body: [
      'We collect only the information needed to process your orders: your name, email, phone number, and delivery address.',
      'We use it to fulfil orders, send order updates, and reply to your messages. We do not sell your personal information.',
      'You can update or delete your saved details from your account, or contact us to ask for a copy or deletion of your data.',
      '[Template text. Have a qualified person review and complete this policy for your country before launch.]',
    ],
  },
  terms: {
    title: 'Terms of service',
    body: [
      'By placing an order you confirm that the information you provide is accurate.',
      'Prices and availability can change. An order is confirmed once we verify payment, or confirm a cash-on-delivery order with you.',
      'Unpaid prepaid orders are cancelled automatically after the payment deadline and their items are released.',
      '[Template text. Have a qualified person review and complete these terms before launch.]',
    ],
  },
};

export default function StaticPage({ page }) {
  const content = PAGES[page];

  useEffect(() => {
    document.title = `${content.title} | PFU Clothing Line`;
  }, [content.title]);

  return (
    <div className="mx-auto max-w-2xl px-4 py-12">
      <h1 className="mb-6 text-3xl font-bold">{content.title}</h1>
      <div className="space-y-4 text-neutral-700">
        {content.body.map((paragraph, i) => (
          <p key={i}>{paragraph}</p>
        ))}
      </div>
    </div>
  );
}
