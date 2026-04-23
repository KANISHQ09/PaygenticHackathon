const LOCUS_API_BASE = process.env.LOCUS_API_BASE || "https://beta-api.paywithlocus.com/api";
const API_KEY = process.env.LOCUS_API_KEY || "claw_dev_7_AemcyX3aMEn6R6MZhlovvFzYMhUXto";
const MOCK_MODE = process.env.MOCK_LOCUS === 'true';

async function request(endpoint, method = 'POST', body = null) {
  if (MOCK_MODE) {
    console.log(`[MOCK] Request to ${endpoint} (${method})`);
    return mockResponse(endpoint);
  }

  const options = {
    method,
    headers: {
      'Authorization': `Bearer ${API_KEY}`,
      'Content-Type': 'application/json'
    }
  };
  if (body) options.body = JSON.stringify(body);
  
  try {
    const response = await fetch(`${LOCUS_API_BASE}${endpoint}`, options);
    const data = await response.json();
    return data;
  } catch (err) {
    console.error("Locus API Fetch Error:", err.message);
    return { success: false, message: err.message };
  }
}

function mockResponse(endpoint) {
  if (endpoint.includes('create-inbox')) {
    return { success: true, data: { inbox_id: "inbox_mock_" + Math.floor(Math.random()*1000) } };
  }
  if (endpoint.includes('send-message')) {
    return { success: true, data: { message_id: "msg_" + Date.now() } };
  }
  if (endpoint.includes('preflight')) {
    return { success: true, data: { canPay: true } };
  }
  if (endpoint.includes('pay')) {
    return { success: true, data: { transaction: { tx_hash: "0xmockhash" + Date.now() } } };
  }
  return { success: true };
}

async function createInbox() {
  return await request('/x402/agentmail-create-inbox', 'POST', {});
}

async function sendAiEmail(inbox_id, to, subject, messageBody) {
  return await request(`/x402/agentmail-send-message`, 'POST', {
    inbox_id,
    to: [{ email: to }],
    subject,
    body: messageBody
  });
}

async function preflightCheckout(sessionId) {
  return await request(`/checkout/agent/preflight/${sessionId}`, 'GET');
}

async function payCheckout(sessionId, payerEmail = "agent@locus.com") {
  return await request(`/checkout/agent/pay/${sessionId}`, 'POST', { payerEmail });
}

async function getBalance() {
    if (MOCK_MODE) {
        return { success: true, balance: "142.50 USDC (Mock)" };
    }
    // real API call placeholder
    return { success: false, error: "Real balance API requires production endpoint" };
}

module.exports = {
  createInbox,
  sendAiEmail,
  preflightCheckout,
  payCheckout,
  getBalance
};
