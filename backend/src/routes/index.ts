import { Router } from 'express';

import activity from './activityRoute';
import adminTask from './adminTaskRoute';
import audit from './auditRoute';
import auth from './authRoute';
import campaign from './campaignRoute';
import crmIntelligence from './crmIntelligenceRoute';
import customers from './customerRoute';
import dashboard from './dashboardRoute';
import discountRequests from './discountRequestRoute';
import exportJobs from './exportJobRoute';
import followUp from './followUpRoute';
import lead from './leadRoute';
import media from './mediaRoute';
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

app.use('/auth', auth);
app.use('/customers', customers);
app.use('/discountRequests', discountRequests);
app.use('/dashboard', dashboard);
app.use('/exports', exportJobs);
app.use('/newPhones', newPhone);
app.use('/oldPhones', oldPhone);
app.use('/otherInventory', otherInventory);
app.use('/sales', sales);
app.use('/salesAnalytics', saleAnalytic);
app.use('/stores', store);
app.use('/sync', syncs);
app.use('/users', user);
app.use('/notifications', notification);
app.use('/leads', lead);
app.use('/followUps', followUp);
app.use('/media', media);
app.use('/campaigns', campaign);
app.use('/crm', crmIntelligence);
app.use('/activities', activity);
app.use('/templates', template);
app.use('/offer-notifications', offerNotification);
app.use('/admin-tasks', adminTask);
app.use('/audit-logs', audit);

export default app;
