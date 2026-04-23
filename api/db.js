const { Pool } = require('pg');

let pool;
if (process.env.DATABASE_URL) {
  pool = new Pool({
    connectionString: process.env.DATABASE_URL
  });
} else {
  // Functional mock for local testing
  const memoryDb = { emails: [], checkouts: [] };
  pool = {
    query: async (text, params) => {
      if (text.includes('INSERT INTO emails')) {
        const row = { id: memoryDb.emails.length + 1, to_email: params[0], subject: params[1], status: params[2], created_at: new Date() };
        memoryDb.emails.push(row);
        return { rows: [row] };
      }
      if (text.includes('INSERT INTO checkouts')) {
        const row = { id: memoryDb.checkouts.length + 1, session_id: params[0], tx_hash: params[1], status: params[2], created_at: new Date() };
        memoryDb.checkouts.push(row);
        return { rows: [row] };
      }
      if (text.includes('SELECT * FROM emails')) {
        return { rows: [...memoryDb.emails].reverse().slice(0, 5) };
      }
      if (text.includes('SELECT * FROM checkouts')) {
        return { rows: [...memoryDb.checkouts].reverse().slice(0, 5) };
      }
      return { rows: [] };
    }
  };
}

module.exports = pool;

