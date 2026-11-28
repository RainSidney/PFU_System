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
     <p style="color:#888;font-size:12px;margin-top:32px">PFU Clothing Line</p>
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
