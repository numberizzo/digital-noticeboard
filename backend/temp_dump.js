const Database = require("C:\\Users\\NUMBEKI\\Downloads\\eduboard-final\\backend\\node_modules\\better-sqlite3");
const db = new Database("./database/eduboard.db");
const tables = db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all();
tables.forEach(t => {
  console.log('=== ' + t.name + ' ===');
  const rows = db.prepare('SELECT * FROM "' + t.name + '"').all();
  console.log(JSON.stringify(rows, null, 2));
});
db.close();
