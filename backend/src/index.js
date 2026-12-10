import express from 'express';
import 'dotenv/config';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import {db} from './config/db.js';

import authRoutes from './routes/auth.routes.js';
import productRoutes from './routes/products.routes.js';
import categoriesRoutes from './routes/categories.routes.js'
import ordersRoutes from './routes/orders.routes.js';
import staffRoutes from './routes/staff.routes.js';
import customersRoutes from './routes/customers.routes.js';
import dashboardRoutes from './routes/dashboard.routes.js';
import settingsRoutes from './routes/settings.routes.js';

import storeRoutes from './routes/store.routes.js';
import customerAuthRoutes from './routes/customerAuth.routes.js';
import customerRoutes from './routes/customer.routes.js';
import { startExpiryJob } from './jobs/expireUnpaidOrders.js';
import { verifyToken } from './middleware/auth.js';
import { registerAuditHooks } from './auditHooks.js';
import categoriesManageRoutes from './routes/categoriesManage.routes.js';
import orderSearchRoutes from './routes/orderSearch.routes.js';
import activityRoutes from './routes/activity.routes.js';
import reportsRoutes from './routes/reports.routes.js';
import { UPLOADS_ROOT } from './config/uploads.js';
import productImageRoutes from './routes/productImages.routes.js';
import customerReturnRoutes from './routes/customerReturns.routes.js';
import returnRoutes from './routes/returns.routes.js';
import customerReviewRoutes from './routes/customerReviews.routes.js';
import reviewRoutes from './routes/reviews.routes.js';
import { ensureVisitsTable } from './services/visits.js';


const app = express();

if (process.env.NODE_ENV === 'production') app.set('trust proxy', 1);

app.use(helmet());
app.use(
    '/uploads',
    (req, res, next) => {
    res.set('Cross-Origin-Resource-Policy', 'cross-origin');
    next();
    },
    express.static(UPLOADS_ROOT, { maxAge: '7d', index: false })
);
app.use(cors({ origin: [process.env.ADMIN_ORIGIN, process.env.STORE_ORIGIN], credentials: true }));
app.use(cookieParser());
app.use(express.json());
registerAuditHooks(app);    
app.use('/api/products', productImageRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/products', productRoutes);
app.use('/api/categories', categoriesRoutes);
app.use('/api/orders/search', verifyToken, orderSearchRoutes);
app.use('/api/orders', ordersRoutes);
app.use('/api/staff', staffRoutes);
app.use('/api/customers', customersRoutes);
app.use('/api/dashboard', dashboardRoutes); 
app.use('/api/settings', settingsRoutes);
app.use('/api/store', storeRoutes);
app.use('/api/customer/auth', customerAuthRoutes);
app.use('/api/customer', customerReturnRoutes);
app.use('/api/customer', customerReviewRoutes);
app.use('/api/customer', customerRoutes);
app.use('/api/activity', activityRoutes);
app.use('/api/reports', reportsRoutes);
app.use('/api/returns', returnRoutes);
app.use('/api/reviews', reviewRoutes);



app.get('/api/health', (req, res) => {
    res.json({status: 'ok'});
})

app.get('/api/db-test', async (req, res) => {
    try {
        const [rows] = await db.query('SELECT 1 + 1 AS result');
        res.json(rows);
    } catch (err) {
        console.error(err)
        res.status(500).json({error: 'Database connection failed' });
    }
})

const PORT = process.env.PORT || 5000;
startExpiryJob();
await ensureVisitsTable().catch((err) =>
    console.error('[visits] could not prepare site_visits table:', err.message)
);
app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
});