// ONE place that decides what counts as revenue and which date it belongs to.
// Both fragments use the alias "o" for the orders table.
//
// An order counts as revenue once its payment has been RECEIVED (payment_status = 'paid') and it is not cancelled.
// For cash on delivery that is the day the cash is collected or remitted; for transfers it is the day staff verify it.
export const REVENUE_FILTER = "o.payment_status IN ('paid', 'partially_refunded') AND o.status <> 'cancelled'";
// What is kept after refunds (a returned item's refund comes off the day the sale was recorded)
export const REVENUE_AMOUNT = '(o.total_amount - o.refunded_amount)';
export const REVENUE_DATE = 'COALESCE(o.paid_at, o.created_at)';
