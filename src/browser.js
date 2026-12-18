import { chromium } from "playwright";

// Keeps one browser page open between MCP tool calls.
class BrowserSession {
  constructor() {
    this.browser = null;
    this.page = null;
  }

  async ensurePage() {
    if (this.page && !this.page.isClosed()) {
      return this.page;
    }
    if (!this.browser || !this.browser.isConnected()) {
      this.browser = await chromium.launch({
        headless: process.env.HEADLESS !== "false",
        // Optional: use an installed browser, e.g. BROWSER_CHANNEL=chrome
        channel: process.env.BROWSER_CHANNEL || undefined,
      });
    }
    this.page = await this.browser.newPage({ viewport: { width: 1280, height: 720 } });
    return this.page;
  }

  getActivePage() {
    if (!this.page || this.page.isClosed()) {
      throw new Error("No page is open. Call browser_navigate first.");
    }
    return this.page;
  }

  async close() {
    const hadSession = Boolean(this.browser);
    if (this.browser) {
      await this.browser.close().catch(() => {});
    }
    this.browser = null;
    this.page = null;
    return hadSession;
  }
}

export const browserSession = new BrowserSession();
