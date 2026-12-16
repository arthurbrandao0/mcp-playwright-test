import { chromium } from "playwright";

class BrowserSession {
  constructor() {
    this.browser = null;
    this.context = null;
    this.page = null;
  }

  async ensurePage() {
    if (this.page && !this.page.isClosed()) {
      return this.page;
    }

    const headless = process.env.HEADLESS !== "false";

    if (!this.browser || !this.browser.isConnected()) {
      this.browser = await chromium.launch({ headless });
    }

    if (!this.context) {
      this.context = await this.browser.newContext({
        viewport: { width: 1280, height: 720 },
      });
    }

    this.page = await this.context.newPage();
    return this.page;
  }

  getActivePage() {
    if (!this.page || this.page.isClosed()) {
      throw new Error(
        "Nenhuma página aberta no momento. Use `browser_navigate` primeiro."
      );
    }
    return this.page;
  }

  async close() {
    const hadSession = Boolean(this.browser || this.context || this.page);

    if (this.page && !this.page.isClosed()) {
      await this.page.close().catch(() => {});
    }
    if (this.context) {
      await this.context.close().catch(() => {});
    }
    if (this.browser) {
      await this.browser.close().catch(() => {});
    }

    this.page = null;
    this.context = null;
    this.browser = null;

    return hadSession;
  }
}

export const browserSession = new BrowserSession();
