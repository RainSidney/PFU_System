import { z } from 'zod';

const COMMON_PASSWORDS = [
  'password', 'password1', 'password123', '12345678', '123456789', '1234567890',
  'qwertyui', 'qwerty123', 'iloveyou', '11111111', 'admin123', 'letmein1',
];

const name = (label) => z.string().trim().min(1, `${label} is required`).max(60);

const password = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(100, 'Password is too long')
  .refine((p) => !COMMON_PASSWORDS.includes(p.toLowerCase()), 'That password is too common');

const email = z.string().trim().toLowerCase().email('Enter a valid email').max(150);

export const registerSchema = z.object({
  first_name: name('First name'),
  last_name: name('Last name'),
  email,
  phone: z.string().trim().max(30).optional(),
  password,
});

export const loginSchema = z.object({
  email,
  password: z.string().min(1, 'Password is required'),
});

export const forgotPasswordSchema = z.object({ email });

export const resetPasswordSchema = z.object({
  token: z.string().min(10),
  password,
});

export const tokenSchema = z.object({ token: z.string().min(10) });

export const profileSchema = z.object({
  first_name: name('First name'),
  last_name: name('Last name'),
  phone: z.string().trim().max(30).optional(),
});

export const changePasswordSchema = z.object({
  current_password: z.string().min(1, 'Current password is required'),
  new_password: password,
});

const addressFields = {
  recipient_name: z.string().trim().min(1, 'Recipient name is required').max(120),
  phone: z.string().trim().min(5, 'Phone number is required').max(30),
  line1: z.string().trim().min(1, 'Address is required').max(150),
  line2: z.string().trim().max(150).optional(),
  city: z.string().trim().min(1, 'City is required').max(80),
  province: z.string().trim().min(1, 'Province or state is required').max(80),
  postal_code: z.string().trim().min(1, 'Postal code is required').max(20),
};

export const addressSchema = z.object({
  ...addressFields,
  label: z.string().trim().max(40).optional(),
  is_default: z.boolean().optional(),
});

const cartItem = z.object({
  variantId: z.number().int().positive(),
  quantity: z.number().int().min(1).max(10),
});

export const cartValidateSchema = z.object({
  items: z.array(cartItem).max(50),
});

export const checkoutSchema = z
  .object({
    items: z.array(cartItem).min(1, 'Your cart is empty').max(50),
    addressId: z.number().int().positive().optional(),
    address: z.object(addressFields).optional(),
    saveAddress: z.boolean().optional(),
    paymentMethod: z.enum(['cod', 'bank_transfer', 'ewallet']),
    note: z.string().trim().max(500).optional(),
  })
  .refine((d) => d.addressId || d.address, {
    message: 'A shipping address is required',
    path: ['address'],
  });

export const paymentReferenceSchema = z.object({
  payment_reference: z.string().trim().min(3, 'Enter your payment reference').max(100),
});

export const contactSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(120),
  email,
  message: z.string().trim().min(5, 'Message is too short').max(2000),
});
