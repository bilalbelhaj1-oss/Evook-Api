const generatePaymentsTemplate = (payments) => {
  const formattedRows = payments
    .map((p, index) => {
      const date = new Date(p.createdAt).toLocaleString("en-GB", {
        dateStyle: "medium",
        timeStyle: "short",
      });

      return `
        <tr>
          <td>${index + 1}</td>
          <td>${p.senderId?.firstName || "—"} ${p.senderId?.lastName || ""}</td>
          <td>${p.recipientId?.firstName || "—"} ${p.recipientId?.lastName || ""}</td>
          <td>$${p.amount.toFixed(2)}</td>
          <td>$${p.platformFees.toFixed(2)}</td>
          <td>$${p.recievedAmount.toFixed(2)}</td>
          <td>${p.operation}</td>
          <td><span class="status ${p.status}">${p.status}</span></td>
          <td>${date}</td>
        </tr>
      `;
    })
    .join("");

  return `
  <!DOCTYPE html>
  <html>
  <head>
    <meta charset="utf-8">
    <title>Evook Payment Report</title>
    <style>
      body {
        font-family: 'Poppins', Arial, sans-serif;
        margin: 0;
        padding: 30px;
        background: #f9fafc;
        color: #333;
      }

      header {
        text-align: center;
        margin-bottom: 40px;
      }

      h1 {
        color: #2c3e50;
        margin-bottom: 8px;
      }

      .subtitle {
        color: #888;
        font-size: 14px;
      }

      table {
        width: 100%;
        border-collapse: collapse;
        margin-top: 20px;
      }

      th, td {
        border: 1px solid #ddd;
        padding: 10px 12px;
        text-align: center;
        font-size: 13px;
      }

      th {
        background: #4e73df;
        color: white;
        text-transform: uppercase;
        letter-spacing: 0.5px;
        font-size: 12px;
      }

      tr:nth-child(even) {
        background: #f4f6fb;
      }

      tr:hover {
        background: #eef1fb;
      }

      .status {
        padding: 4px 10px;
        border-radius: 12px;
        font-size: 12px;
        font-weight: 500;
        text-transform: capitalize;
      }

      .status.success {
        background: #d4edda;
        color: #155724;
      }

      .status.failed {
        background: #f8d7da;
        color: #721c24;
      }

      .status.pending {
        background: #fff3cd;
        color: #856404;
      }

      footer {
        text-align: center;
        margin-top: 40px;
        font-size: 12px;
        color: #999;
      }

      .total-summary {
        margin-top: 30px;
        font-size: 14px;
        text-align: right;
      }

      .total-summary strong {
        color: #2c3e50;
      }
    </style>
  </head>
  <body>
    <header>
      <h1>Evook Payment History</h1>
      <p class="subtitle">Generated on ${new Date().toLocaleString()}</p>
    </header>

    <table>
      <thead>
        <tr>
          <th>#</th>
          <th>From</th>
          <th>To</th>
          <th>Amount</th>
          <th>Fees</th>
          <th>Received</th>
          <th>Operation</th>
          <th>Status</th>
          <th>Date</th>
        </tr>
      </thead>
      <tbody>
        ${formattedRows || `<tr><td colspan="9">No payments found</td></tr>`}
      </tbody>
    </table>

    <div class="total-summary">
      <p><strong>Total Payments:</strong> ${payments.length}</p>
      <p><strong>Total Received:</strong> $${payments
        .reduce((acc, p) => acc + p.recievedAmount, 0)
        .toFixed(2)}</p>
    </div>

    <footer>
      <p>© ${new Date().getFullYear()} Evook Platform — Payment Report</p>
    </footer>
  </body>
  </html>
  `;
};

module.exports = {generatePaymentsTemplate};
