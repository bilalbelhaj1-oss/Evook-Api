function generateTicketHtml({ eventData, ticket, theme }) {
  return `
  <!DOCTYPE html>
  <html>
  <head>
    <meta charset="utf-8">
    <title>Ticket</title>
  </head>
  <body style="margin:0; padding:0; background:#f0f2f5; font-family:Arial,sans-serif;">
    <table width="100%" cellpadding="0" cellspacing="0" border="0" align="center">
      <tr>
        <td align="center">
          <table width="600" cellpadding="15" cellspacing="0" border="0" style="background:${theme.bg}; color:${theme.color}; border-radius:15px; border:1px solid #ccc;">
            
            <!-- Evook Header -->
            <tr>
              <td style="font-weight:700; font-size:24px; letter-spacing:2px; padding-bottom:5px;">
                <span style="color:${theme.color}">E</span><span style="opacity:0.8;">vook</span>
              </td>
            </tr>

            <!-- Event Name -->
            <tr>
              <td style="text-align:center; font-weight:bold; font-size:20px; text-transform:uppercase; padding:5px 0;">
                ${eventData.title}
              </td>
            </tr>

            <!-- Separator -->
            <tr>
              <td style="padding:5px 0;">
                <hr style="border-top:2px dashed ${theme.color}33; margin:5px 0;">
              </td>
            </tr>

            <!-- Ticket Info -->
            <tr>
              <td style="padding-top:5px;">
                <table width="100%" cellpadding="0" cellspacing="0">
                  <tr>
                    <!-- User Details -->
                    <td style="vertical-align:top;">
                      <p style="margin:0; line-height:1.2; font-weight:700;">${ticket.userInfo.firstName} ${ticket.userInfo.lastName}</p>
                      <p style="margin:2px 0 0 0; line-height:1.2; font-size:14px; opacity:0.9;">${eventData.date || 'Date TBD'}</p>
                      <p style="margin:2px 0 0 0; line-height:1.2; font-size:14px; opacity:0.9;">${eventData.country}, ${eventData.city}, ${eventData.address}</p>
                      <p style="margin:4px 0 0 0; display:inline-block; background:${theme.color}; color:${theme.bg}; padding:3px 8px; font-size:12px; font-weight:bold; border-radius:5px;">
                        ${ticket.ticketType}
                      </p>
                      <p style="margin:2px 0 0 0; font-size:12px;">ID: ${ticket._id}</p>
                    </td>

                    <!-- QR Code -->
                    <td style="text-align:right; vertical-align:top;">
                      <img src="${ticket.QRcode}" alt="QR Code" width="90" height="90" style="border-radius:10px;">
                    </td>
                  </tr>
                </table>
              </td>
            </tr>

            <!-- Footer -->
            <tr>
              <td style="text-align:center; font-size:12px; opacity:0.75; padding-top:5px;">
                🎟️ powered by Evook
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
  </html>
  `;
}
module.exports = { generateTicketHtml };
