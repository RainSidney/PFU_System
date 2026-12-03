// ONE place that decides what counts as revenue and which date it belongs to.
// Both fragments use the alias "o" for the orders table.
//
// An order counts as revenue once its payment has been RECEIVED (payment_status = 'paid') and it is not cancelled.
// For cash on delivery that is the day the cash is collected or remitted; for transfers it is the day staff verify it.
export const REVENUE_FILTER = "o.payment_status = 'paid' AND o.status <> 'cancelled'";
export const REVENUE_DATE = 'COALESCE(o.paid_at, o.created_at)';
