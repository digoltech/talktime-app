import { Expo } from 'expo-server-sdk';

const expo = new Expo();

interface ExpoPushInput {
  to: string;
  title: string;
  body: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  data?: Record<string, any>;
}

export async function sendExpoPush(input: ExpoPushInput) {
  if (!Expo.isExpoPushToken(input.to)) {
    throw new Error('Invalid Expo push token');
  }

  const messages = [
    {
      to: input.to,
      sound: 'default',
      title: input.title,
      body: input.body,
      data: input.data,
    },
  ];

  const tickets = await expo.sendPushNotificationsAsync(messages);

  const ticket = tickets[0];
  if (ticket.status === 'error') {
    throw new Error(ticket.message);
  }
}
