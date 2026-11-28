// The only customer fields the browser is ever sent
export const publicCustomer = (c) => ({
  id: c.id,
  first_name: c.first_name,
  last_name: c.last_name,
  email: c.email,
  phone: c.phone || '',
  email_verified: Boolean(c.email_verified_at),
});
