import axios from 'axios';
import cron from 'node-cron';

cron.schedule(
  '0 * 9-18 * * 1-5',
  async () => {
    // eslint-disable-next-line no-console
    console.log(
      'Starting hourly sync at',
      new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })
    );
    try {
      await axios.post('http://localhost:3000/api/sync/inventory'); // Replace with VPS URL
      await axios.post('http://localhost:3000/api/sync/sales');
    } catch (error) {
      console.error('Cron sync error:', error);
    }
  },
  {
    timezone: 'Asia/Kolkata',
  }
);
