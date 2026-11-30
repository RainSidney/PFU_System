// ONE place that decides what counts as revenue and which date it belongs to.
// Both fragments use the alias "o" for the orders table.
//
// Right now: an order counts once its status is paid, packed, shipped, or completed, dated by when it was placed.
// When cash on delivery is reworked (status "confirmed" + payment_status), only these two lines change.
export const REVENUE_FILTER = "o.status IN ('paid', 'packed', 'shipped', 'completed')";
export const REVENUE_DATE = 'o.created_at';
