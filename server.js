require('dotenv').config();
const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const db = require('./api/db');
const { client: redis, connectRedis } = require('./api/redis');
const locus = require('./api/locus');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 8080;

app.use(cors());
app.use(bodyParser.json());
app.use(express.static(path.join(__dirname, 'public')));

// Track stats
async function incrementStat(key) {
  try {
    if (redis.isOpen) await redis.incr(key);
  } catch (err) {
    console.error("Redis Error", err.message);
  }
}

// Ensure tables exist
async function initDb() {
  try {
    await db.query(`
      CREATE TABLE IF NOT EXISTS emails (
        id SERIAL PRIMARY KEY,
        to_email VARCHAR(255),
        subject VARCHAR(255),
        status VARCHAR(50),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);
    await db.query(`
      CREATE TABLE IF NOT EXISTS checkouts (
        id SERIAL PRIMARY KEY,
        session_id VARCHAR(255),
        tx_hash VARCHAR(255),
        status VARCHAR(50),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);
    console.log("DB initialized");
  } catch (err) {
    console.log("DB Init Error (likely no DB attached yet), continuing...", err.message);
  }
}

// In-memory fallback
let autoInboxId = null;

app.post('/api/init-inbox', async (req, res) => {
  try {
    if (!autoInboxId) {
      console.log("Creating new inbox via Locus x402...");
      const resp = await locus.createInbox();
      if (resp.success && resp.data && resp.data.inbox_id) {
        autoInboxId = resp.data.inbox_id;
        console.log("Inbox created:", autoInboxId);
      } else {
        console.error("Inbox creation failed:", resp);
        return res.status(400).json({ error: resp.message || "Could not spawn inbox" });
      }
    }
    res.json({ success: true, inboxId: autoInboxId });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/email', async (req, res) => {
  const { to, subject, body } = req.body;
  try {
    if (!autoInboxId) return res.status(400).json({ error: "Inbox not initialized. Please init first." });
    
    console.log(`Sending email to ${to}...`);
    const resp = await locus.sendAiEmail(autoInboxId, to, subject, body);
    
    if (resp.success) {
      try { await db.query('INSERT INTO emails (to_email, subject, status) VALUES ($1, $2, $3)', [to, subject, 'sent']); } catch(e){}
      await incrementStat('total_emails');
      res.json({ success: true, data: resp });
    } else {
      res.status(400).json({ error: resp.message || "Failed to send" });
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/pay', async (req, res) => {
  const { sessionId } = req.body;
  try {
    // 1. Preflight
    console.log(`Preflight checkout session ${sessionId}...`);
    const pre = await locus.preflightCheckout(sessionId);
    if (!pre.success || !pre.data?.canPay) {
      return res.status(400).json({ error: "Cannot pay session", blockers: pre.data?.blockers || [pre.message] });
    }
    
    // 2. Pay
    console.log(`Paying checkout session ${sessionId}...`);
    const resp = await locus.payCheckout(sessionId);
    if (resp.success) {
      try { await db.query('INSERT INTO checkouts (session_id, tx_hash, status) VALUES ($1, $2, $3)', [sessionId, resp.data?.transaction?.tx_hash || 'pending', 'paid']); } catch(e){}
      await incrementStat('total_checkouts_paid');
      res.json({ success: true, data: resp.data });
    } else {
      res.status(400).json({ error: resp.message || "Failed to pay checkout" });
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/stats', async (req, res) => {
  try {
    const emails = redis.isOpen ? await redis.get('total_emails') : 0;
    const checkouts = redis.isOpen ? await redis.get('total_checkouts_paid') : 0;
    
    // Get latest from DB
    let recentEmails = [];
    let recentCheckouts = [];
    try {
      const eRes = await db.query('SELECT * FROM emails ORDER BY id DESC LIMIT 5');
      recentEmails = eRes.rows || [];
      const cRes = await db.query('SELECT * FROM checkouts ORDER BY id DESC LIMIT 5');
      recentCheckouts = cRes.rows || [];
    } catch(err) {} 

    res.json({
      success: true,
      stats: {
        emails: emails || 0,
        checkouts: checkouts || 0
      },
      recentEmails,
      recentCheckouts,
      inboxId: autoInboxId,
      mockMode: process.env.MOCK_LOCUS === 'true'
    });

  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/balance', async (req, res) => {
  try {
    const data = await locus.getBalance();
    res.json(data);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.listen(PORT, async () => {
  console.log(`Server listening on port ${PORT}`);
  connectRedis().catch(err => console.log("Redis not immediately available", err.message));
  initDb();
});
