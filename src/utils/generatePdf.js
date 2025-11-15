const puppeteer = require("puppeteer");

async function generatePdf(htmlContent) {
  let browser;
  try {
    browser = await puppeteer.launch({
      headless: true,
      args: ["--no-sandbox", "--disable-setuid-sandbox"],
    });

    const page = await browser.newPage();

    await page.setContent(htmlContent, {
      waitUntil: "domcontentloaded",
      timeout: 0,
    });

    await new Promise((r) => setTimeout(r, 500));

    const pdfBuffer = await page.pdf({
      format: "A4",
      printBackground: true,
    });

    return pdfBuffer;
  } catch (err) {
    console.error("❌ Error generating PDF:", err);
    return null;
  } finally {
    if (browser) await browser.close();
  }
}

module.exports = { generatePdf };
