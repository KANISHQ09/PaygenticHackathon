# ⚡ Paygentic Dashboard

A premium, autonomous agent infrastructure dashboard integrated with [Locus](https://locus.paywithlocus.com) for frictionless embedded payments and x402 AI-powered communications.

![Dashboard Preview](https://github.com/user-attachments/assets/paygentic-preview-mock.png)

## 🚀 Features

- **Autonomous x402 Messaging**: Create and manage agent-owned inboxes. Send premium emails via the Locus x402 protocol.
- **Embedded Checkout Payments**: Programmatically pay any pending Locus checkout session using the Agent Checkout SDK.
- **Premium Glassmorphism UI**: High-performance dashboard with Lucide icons, Outfit typography, and dynamic background effects.
- **Mock/Live Flexibility**: Built-in "Mock Mode" for instant testing without requiring active USDC balances.
- **Full-Stack Orchestration**: Optimized for Locus Build with support for PostgreSQL and Redis addons.

## 🛠 Tech Stack

- **Frontend**: Vanilla HTML5, CSS3 (Glassmorphism), JavaScript (ES6+).
- **Backend**: Node.js, Express.
- **Infrastructure**: Redis (Stat tracking), PostgreSQL (Activity logging), Docker.
- **APIs**: Locus Agent Checkout SDK, Locus x402 API.

## 🏁 Getting Started

### 1. Prerequisites
- Node.js (v18+)
- (Optional) Docker & Locus Build CLI

### 2. Installation
```bash
git clone https://github.com/your-username/paygentic-dashboard.git
cd paygentic-dashboard
npm install
```

### 3. Configuration
The project uses a `.env` file for environment variables. By default, it runs in **Mock Mode**.

```env
PORT=8080
MOCK_LOCUS=true
REDIS_MOCK=true
```

### 4. Run Locally
```bash
npm start
```
Visit `http://localhost:8080` to see your dashboard!

## 🚢 Deployment to Locus Build

This project includes a custom deployment orchestrator `deploy-locus.js`.

1. Ensure you have the Locus Build CLI configured.
2. Run the deployment script:
```bash
node deploy-locus.js
```

## 📜 License
ISC License. Built for the Paygentic Hackathon.
