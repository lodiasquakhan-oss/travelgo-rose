import crypto from 'node:crypto';
import type { SnsNotification } from '../../src/types/travel.ts';
import { CONFIG } from '../config.ts';
import { getDb, maskEmail, type NotificationRow, type UserRow } from '../db.ts';

function toNotification(row: NotificationRow): SnsNotification {
  return {
    id: row.id,
    pk: row.pk,
    sk: row.sk,
    userId: row.user_id,
    topicArn: row.topic_arn,
    eventType: row.event_type as SnsNotification['eventType'],
    subject: row.subject,
    message: row.message,
    recipientMasked: row.recipient_masked,
    sentAt: row.sent_at,
  };
}

export function publishSnsAlert(
  user: UserRow,
  eventType: SnsNotification['eventType'],
  subject: string,
  message: string
): SnsNotification {
  const db = getDb();
  const sentAt = new Date().toISOString();
  const id = `sns_${crypto.randomBytes(4).toString('hex')}`;
  const pk = `USER#${user.user_id}`;
  const sk = `SNS#${sentAt}#${id}`;
  const recipientMasked = maskEmail(user.email);

  db.prepare(`
    INSERT INTO notifications (
      id, pk, sk, user_id, topic_arn, event_type, subject, message, recipient_masked, sent_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    pk,
    sk,
    user.user_id,
    CONFIG.snsTopicArn,
    eventType,
    subject,
    message,
    recipientMasked,
    sentAt
  );

  return {
    id,
    pk,
    sk,
    userId: user.user_id,
    topicArn: CONFIG.snsTopicArn,
    eventType,
    subject,
    message,
    recipientMasked,
    sentAt,
  };
}

export function listUserNotifications(userId: string): SnsNotification[] {
  const db = getDb();
  const rows = db
    .prepare(
      'SELECT * FROM notifications WHERE user_id = ? ORDER BY sent_at DESC LIMIT 100'
    )
    .all(userId) as unknown as NotificationRow[];
  return rows.map(toNotification);
}

export function updateSnsSubscription(
  user: UserRow,
  subscribed: boolean
): UserRow {
  const db = getDb();
  db.prepare('UPDATE users SET sns_subscribed = ? WHERE user_id = ?').run(
    subscribed ? 1 : 0,
    user.user_id
  );
  if (subscribed) {
    publishSnsAlert(
      user,
      'SUBSCRIPTION_CONFIRMED',
      'TravelGo Rose — SNS Subscription Active',
      `Email notifications enabled for topic ${CONFIG.snsTopicArn}.`
    );
  }
  return db
    .prepare('SELECT * FROM users WHERE user_id = ?')
    .get(user.user_id) as unknown as UserRow;
}
