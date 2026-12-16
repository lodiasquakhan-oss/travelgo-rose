import { Router, type Response } from 'express';
import { requireAuth, toPublicUser, type AuthedRequest } from '../auth.ts';
import { CONFIG } from '../config.ts';
import {
  listUserNotifications,
  updateSnsSubscription,
} from '../services/snsService.ts';

export const notificationRouter = Router();

notificationRouter.use(requireAuth);

notificationRouter.get('/', (req: AuthedRequest, res: Response) => {
  const notifications = listUserNotifications(req.authUser!.user_id);
  res.json({
    topicArn: CONFIG.snsTopicArn,
    subscribed: Boolean(req.authUser!.sns_subscribed),
    notifications,
  });
});

notificationRouter.post('/subscribe', (req: AuthedRequest, res: Response) => {
  const subscribed = Boolean(req.body?.subscribed);
  const updatedUser = updateSnsSubscription(req.authUser!, subscribed);
  res.json({ user: toPublicUser(updatedUser) });
});
