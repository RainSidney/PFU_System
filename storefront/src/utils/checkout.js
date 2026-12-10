// Checkout intents let the cart and the product page hand items to the
// checkout page without putting "buy now" products into the cart.
export const SELECTED_CHECKOUT_KEY = 'pfu_selected_checkout_variants';
export const BUY_NOW_KEY = 'pfu_buy_now_item';

// An abandoned buy-now intent must never hijack a normal cart checkout later.
const BUY_NOW_TTL_MS = 2 * 60 * 60 * 1000;

export const saveBuyNowItem = ({ variantId, quantity }) => {
  const intent = { variantId, quantity, savedAt: Date.now() };
  try {
    sessionStorage.setItem(BUY_NOW_KEY, JSON.stringify(intent));
  } catch {
    // The page still works when session storage is unavailable.
  }
  return intent;
};

export const readBuyNowItem = () => {
  try {
    const raw = sessionStorage.getItem(BUY_NOW_KEY);
    if (!raw) return null;

    const parsed = JSON.parse(raw);
    if (!Number.isInteger(parsed?.variantId) || !(parsed.quantity > 0)) return null;
    if (!parsed.savedAt || Date.now() - parsed.savedAt > BUY_NOW_TTL_MS) return null;

    return parsed;
  } catch {
    return null;
  }
};

export const clearBuyNowItem = () => {
  try {
    sessionStorage.removeItem(BUY_NOW_KEY);
  } catch {
    // Nothing to clear.
  }
};
