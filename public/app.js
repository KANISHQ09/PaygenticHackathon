document.addEventListener('DOMContentLoaded', () => {
  
  // Elements
  const emailForm = document.getElementById('emailForm');
  const payForm = document.getElementById('payForm');
  const btnEmail = document.getElementById('btnEmail');
  const btnPay = document.getElementById('btnPay');
  const modeBadge = document.getElementById('modeBadge');
  
  const emailMsg = document.getElementById('emailMsg');
  const payMsg = document.getElementById('payMsg');
  
  const valEmails = document.getElementById('valEmails');
  const valCheckouts = document.getElementById('valCheckouts');
  const valInbox = document.getElementById('valInbox');
  const valBalance = document.getElementById('valBalance');
  
  const emailList = document.getElementById('emailList');
  const checkoutList = document.getElementById('checkoutList');

  let isMock = true;

  // Utility to show messages
  const showMessage = (el, type, text) => {
    el.className = `msg ${type}`;
    el.textContent = text;
    el.style.display = 'block';
    setTimeout(() => { 
      el.style.display = 'none'; 
    }, 6000);
  };

  // Fetch and update dashboard stats
  const refreshStats = async () => {
    try {
      const res = await fetch('/api/stats');
      const data = await res.json();
      
      if (data.success) {
        valEmails.textContent = data.stats.emails;
        valCheckouts.textContent = data.stats.checkouts;
        valInbox.textContent = data.inboxId || "Not initialized";
        
        // Fetch balance
        try {
          const balRes = await fetch('/api/balance');
          const balData = await balRes.json();
          if (balData.success) valBalance.textContent = balData.balance;
        } catch (e) { console.warn("Balance load fail", e); }
        
        // Update badge
        if (data.mockMode) {
          modeBadge.textContent = "Mock Mode";
          modeBadge.className = "badge mode-badge";
        } else {
          modeBadge.textContent = "Live Mode";
          modeBadge.className = "badge status-paid";
        }

        // Update lists
        renderList(emailList, data.recentEmails, (e) => `
          <div class="list-meta">
            <strong>${e.to_email}</strong>
            <span>${e.subject}</span>
          </div>
          <span class="status-badge status-${e.status}">${e.status}</span>
        `, "No emails sent yet.");

        renderList(checkoutList, data.recentCheckouts, (c) => `
          <div class="list-meta">
            <strong>...${c.session_id.slice(-8)}</strong>
            <span>TX: ${c.tx_hash !== 'pending' ? '...'+c.tx_hash.slice(-8) : 'pending'}</span>
          </div>
          <span class="status-badge status-${c.status}">${c.status}</span>
        `, "No checkouts paid yet.");
      }
    } catch (e) {
      console.error("Failed to load stats", e);
    }
  };

  const renderList = (el, items, template, emptyMsg) => {
    if (!items || items.length === 0) {
      el.innerHTML = `<li style="justify-content:center;color:#8b949e;border-style:dashed;">${emptyMsg}</li>`;
      return;
    }
    el.innerHTML = items.map(item => `<li>${template(item)}</li>`).join('');
  };

  // Init Inbox automatically
  const initInbox = async () => {
    try {
      valInbox.textContent = "Initializing...";
      const res = await fetch('/api/init-inbox', { method: 'POST' });
      const data = await res.json();
      if (!data.success) {
        valInbox.textContent = "Locus Offline";
        valInbox.style.color = "var(--error-red)";
      }
      await refreshStats();
    } catch (e) {
      console.error(e);
      valInbox.textContent = "Error";
    }
  };

  // Email form submission
  emailForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    btnEmail.disabled = true;
    const originalText = btnEmail.innerHTML;
    btnEmail.innerHTML = '<i data-lucide="loader" class="spin"></i> Sending...';
    lucide.createIcons();
    
    const payload = {
      to: document.getElementById('toEmail').value,
      subject: document.getElementById('subject').value,
      body: document.getElementById('body').value
    };
    
    try {
      const res = await fetch('/api/email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      
      if (data.success) {
        showMessage(emailMsg, 'success', 'Email dispatched via Locus x402!');
        emailForm.reset();
        refreshStats();
      } else {
        showMessage(emailMsg, 'error', data.error);
      }
    } catch (err) {
      showMessage(emailMsg, 'error', err.message);
    } finally {
      btnEmail.disabled = false;
      btnEmail.innerHTML = originalText;
      lucide.createIcons();
    }
  });

  // Pay form submission
  payForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    btnPay.disabled = true;
    const originalText = btnPay.innerHTML;
    btnPay.innerHTML = '<i data-lucide="loader" class="spin"></i> Processing...';
    lucide.createIcons();
    
    const payload = {
      sessionId: document.getElementById('sessionId').value
    };
    
    try {
      const res = await fetch('/api/pay', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      
      if (data.success) {
        // Confetti!
        confetti({
          particleCount: 150,
          spread: 70,
          origin: { y: 0.6 },
          colors: ['#58a6ff', '#bc8cff', '#39c5cf']
        });
        
        showMessage(payMsg, 'success', 'Embedded Payment Successful!');
        payForm.reset();
        refreshStats();
      } else {
        let msg = data.error;
        if (data.blockers) msg += " - " + data.blockers.join(", ");
        showMessage(payMsg, 'error', msg);
      }
    } catch (err) {
      showMessage(payMsg, 'error', err.message);
    } finally {
      btnPay.disabled = false;
      btnPay.innerHTML = originalText;
      lucide.createIcons();
    }
  });

  // Initial loads
  initInbox();
  
  // Refresh stats every 10s
  setInterval(refreshStats, 10000);
});

