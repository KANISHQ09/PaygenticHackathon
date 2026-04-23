const { createClient } = require('redis');

const MOCK_MODE = process.env.REDIS_MOCK === 'true' || !process.env.REDIS_URL;

let client;
if (MOCK_MODE) {
  const store = {};
  client = {
    isOpen: true,
    connect: async () => {},
    get: async (key) => store[key] || null,
    set: async (key, val) => { store[key] = val; },
    incr: async (key) => { store[key] = (parseInt(store[key]) || 0) + 1; return store[key]; },
    on: () => {}
  };
} else {

  client = createClient({
    url: process.env.REDIS_URL || 'redis://localhost:6379'
  });
  client.on('error', (err) => console.log('Redis Client Error:', err.message));
}

async function connectRedis() {
  if (!MOCK_MODE && !client.isOpen) {
    try {
      await client.connect();
      console.log('Connected to Redis');
    } catch (e) {
      console.log('Redis connection failed, continuing in limited mode...');
    }
  }
}

module.exports = { client, connectRedis };


