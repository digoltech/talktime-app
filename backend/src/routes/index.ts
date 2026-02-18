import { Router } from 'express';

import activity from './activityRoute';
import adminTask from './adminTaskRoute';
import audit from './auditRoute';
import auth from './authRoute';
import campaign from './campaignRoute';
import customers from './customerRoute';
import discountRequests from './discountRequestRoute';
import followUp from './followUpRoute';
import lead from './leadRoute';
import newPhone from './newPhoneRoute';
import notification from './notificationRoute';
import offerNotification from './offerNotificationRoute';
import oldPhone from './oldPhoneRoute';
import otherInventory from './otherInventoryRoute';
import saleAnalytic from './saleAnalyticRoute';
import sales from './saleRoute';
import store from './storeRoute';
import syncs from './syncRoute';
import template from './templateRoute';
import user from './userRoute';


const app = Router();

app.use('/api/v1/auth', auth);
app.use('/api/v1/customers', customers);
app.use('/api/v1/discountRequests', discountRequests);
app.use('/api/v1/newPhones', newPhone);
app.use('/api/v1/oldPhones', oldPhone);
app.use('/api/v1/otherInventory', otherInventory);
app.use('/api/v1/sales', sales);
app.use('/api/v1/salesAnalytics', saleAnalytic);
app.use('/api/v1/stores', store);
app.use('/api/v1/sync', syncs);
app.use('/api/v1/users', user);
app.use('/api/v1/notifications', notification);
app.use('/api/v1/leads', lead);
app.use('/api/v1/followUps', followUp);
app.use('/api/v1/campaigns', campaign);
app.use('/api/v1/activities', activity);
app.use('/api/v1/templates', template);
app.use('/api/v1/offer-notifications', offerNotification);
app.use('/api/v1/admin-tasks', adminTask);
app.use('/api/v1/audit-logs', audit);

export default app;
