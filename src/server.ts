import { createApp } from "./app.js";
import { createDb } from "./db.js";
import { InMemoryEmailService } from "./email.js";
import { startOverdueReminderJob } from "./overdueReminders.js";

const db = createDb("data.sqlite");
const emailService = new InMemoryEmailService();
const configuredIntervalMs = Number(process.env.OVERDUE_REMINDER_INTERVAL_MS);
const reminderIntervalMs =
  Number.isFinite(configuredIntervalMs) && configuredIntervalMs > 0
    ? configuredIntervalMs
    : 60_000;

startOverdueReminderJob(db, emailService, reminderIntervalMs);

const app = createApp(db);
const port = process.env.PORT ?? 3000;
app.listen(port, () => {
  console.log(`listening on port ${port}`);
});
