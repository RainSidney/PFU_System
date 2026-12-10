import nodemailer from 'nodemailer';

const port = Number(process.env.SMTP_PORT) || 587;

const transporter = process.env.SMTP_HOST
  ? nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port,
      secure: port === 465,
      auth: process.env.SMTP_USER
        ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
        : undefined,
    })
  : null;

const storeUrl = () => process.env.STORE_ORIGIN || 'http://localhost:5174';

const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const wrap = (title, body) =>
  `<div style="font-family:Arial,sans-serif;max-width:520px;margin:auto;color:#222">
     <h2>${title}</h2>${body}
     <p style="color:#888;font-size:12px;margin-top:32px">PrayForUs (PFU)</p>
   </div>`;

// Never throws: a failed email must never break an order or a signup.
// With no SMTP settings the email is printed to the server console (handy in development).
export const sendMail = async ({ to, subject, text, html }) => {
  if (!transporter) {
    console.log(`\n[email - dev mode, not sent]\nTo: ${to}\nSubject: ${subject}\n${text}\n`);
    return;
  }
  try {
    await transporter.sendMail({ from: process.env.MAIL_FROM, to, subject, text, html });
  } catch (err) {
    console.error('Email failed:', err.message);
  }
};

export const sendVerificationEmail = (customer, token) => {
  const link = `${storeUrl()}/verify-email/${token}`;
  return sendMail({
    to: customer.email,
    subject: 'Verify your email',
    text: `Hi ${customer.first_name}, verify your email here (valid for 24 hours): ${link}`,
    html: wrap('Verify your email', `<p>Hi ${esc(customer.first_name)},</p><p><a href="${link}">Verify my email</a> (valid for 24 hours).</p>`),
  });
};

export const sendPasswordResetEmail = (customer, token) => {
  const link = `${storeUrl()}/reset-password/${token}`;
  return sendMail({
    to: customer.email,
    subject: 'Reset your password',
    text: `Reset your password here (valid for 1 hour): ${link}\nIf you did not ask for this, ignore this email.`,
    html: wrap('Reset your password', `<p><a href="${link}">Choose a new password</a> (valid for 1 hour).</p><p>If you did not ask for this, you can ignore this email.</p>`),
  });
};

export const sendOrderPlacedEmail = ({ customer, order, lines, instructions }) => {
  const rows = lines
    .map((l) => `<li>${esc(l.name)} (${esc(l.size)} / ${esc(l.color)}) x ${l.quantity}</li>`)
    .join('');
  const textRows = lines.map((l) => `- ${l.name} (${l.size} / ${l.color}) x ${l.quantity}`).join('\n');
  const pay = instructions ? `\n\nHow to pay:\n${instructions}` : '';

  return sendMail({
    to: customer.email,
    subject: `Order ${order.order_number} received`,
    text: `Thanks for your order!\nOrder: ${order.order_number}\nTotal: ${order.total_amount}\n${textRows}${pay}`,
    html: wrap(
      `Thanks for your order, ${esc(customer.first_name)}!`,
      `<p>Order <strong>${esc(order.order_number)}</strong></p><ul>${rows}</ul>
       <p>Total: <strong>${order.total_amount}</strong></p>
       ${instructions ? `<p><strong>How to pay</strong><br>${esc(instructions).replace(/\n/g, '<br>')}</p>` : ''}
       <p><a href="${storeUrl()}/account/orders/${order.order_number}">View your order</a></p>`
    ),
  });
};

export const notifyContactMessage = ({ to, name, email, message }) =>
  sendMail({
    to,
    subject: `New contact message from ${name}`,
    text: `From: ${name} <${email}>\n\n${message}`,
  });

// What each fulfilment step means to the customer. Anything not listed here is
// internal only and never emailed.
const STATUS_COPY = {
  confirmed: {
    subject: 'is confirmed',
    title: 'Your order is confirmed',
    body: 'We have your order and are preparing it for packing.',
  },
  packed: {
    subject: 'is packed',
    title: 'Your order is packed',
    body: 'Your order is packed and waiting to be handed to the courier.',
  },
  shipped: {
    subject: 'has shipped',
    title: 'Your order is on its way',
    body: 'Your order has been handed to the courier and is on its way to you.',
  },
  completed: {
    subject: 'is complete',
    title: 'Your order is complete',
    body: 'Your order is complete. Thank you for shopping with PrayForUs.',
  },
  cancelled: {
    subject: 'was cancelled',
    title: 'Your order was cancelled',
    body: 'Your order was cancelled.',
  },
};

// One email per fulfilment step the customer cares about.
// Sent after the database transaction commits, so a mail failure can never
// undo a status change (sendMail never throws).
export const sendOrderStatusEmail = ({ customer, order, status }) => {
  const copy = STATUS_COPY[status];
  if (!copy || !customer?.email) return;

  const link = `${storeUrl()}/account/orders/${order.order_number}`;
  const extra = [];

  if (status === 'shipped' && order.tracking_number) {
    extra.push(`Shipped via ${order.courier || 'courier'}. Tracking number: ${order.tracking_number}.`);
  }
  if (status === 'cancelled' && order.cancelled_reason) {
    extra.push(`Reason: ${order.cancelled_reason}`);
  }
  if (status === 'cancelled') {
    extra.push('If you already paid, we will process your refund.');
  }
  if (status === 'completed') {
    extra.push('If you would like to, you can now leave a review for the items you received.');
  }

  const extraText = extra.length ? `\n\n${extra.join('\n')}` : '';
  const extraHtml = extra.length
    ? `<p>${extra.map((line) => esc(line)).join('<br>')}</p>`
    : '';

  return sendMail({
    to: customer.email,
    subject: `Order ${order.order_number} ${copy.subject}`,
    text: `Hi ${customer.first_name},\n\n${copy.body}${extraText}\n\nOrder: ${order.order_number}\nView your order: ${link}`,
    html: wrap(
      `${copy.title}, ${esc(customer.first_name)}`,
      `<p>Order <strong>${esc(order.order_number)}</strong></p>
       <p>${esc(copy.body)}</p>
       ${extraHtml}
       <p><a href="${link}">View your order</a></p>`
    ),
  });
};
