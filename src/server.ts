import { createApp } from "./app.js";
import { createDb } from "./db.js";

const db = createDb("data.sqlite");
const app = createApp(db);
const port = process.env.PORT ?? 3000;
app.listen(port, () => {
  console.log(`listening on port ${port}`);
});
