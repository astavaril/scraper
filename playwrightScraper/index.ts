import { chromium, Page, Browser, Response } from "playwright";
import fs from "fs";
import path from "path";
import url from "url";

// Parses CLI arguments
function cli(): { url: string; outputDirectory: string; sessionFile: string; timeout: number } {
    const args = process.argv.slice(2);
    const parsedArgs: Record<string, string> = {};

    for (let i = 0; i < args.length; i += 2) {
        if (args[i].startsWith("--") && args[i + 1]) {
            parsedArgs[args[i].replace("--", "")] = args[i + 1];
        }
    }

    const url = parsedArgs["url"];
    const outputDirectory = parsedArgs["output-directory"];
    const sessionFile = parsedArgs["session-file"] ? parsedArgs["session-file"] : `${outputDirectory}/session.json`;
    const timeout = parsedArgs["timeout"] ? parseInt(parsedArgs["timeout"], 10) : 30000;

    if (!url || !outputDirectory) {
        console.error("Usage: npx ts-node <script> --url <url> --output-directory <outputDirectory> [--session-file <sessionFile>] [--timeout <timeout>]");
        process.exit(1);
    }

    return { url, outputDirectory, sessionFile, timeout };
}


// Sets up the browser with session persistence
async function setupBrowser(sessionFile?: string, headless: boolean = true): Promise<{ browser: Browser; page: Page }> {
    const browser = await chromium.launch({ headless });

    const context = await browser.newContext(
        sessionFile && fs.existsSync(sessionFile) ? { storageState: sessionFile } : {}
    );

    const page = await context.newPage();
    return { browser, page };
}

// Saves the session state
async function saveStorageState(page: Page, sessionFile: string) {
    await page.context().storageState({ path: sessionFile });
}

// Loads a page, intercepts assets, and applies session state
async function loadPage(url: string, outputDirectory: string, sessionFile?: string, timeout: number = 30000): Promise<{ browser: Browser; page: Page }> {
    const { browser, page } = await setupBrowser(sessionFile);

    console.log(`🌐 Navigating to: ${url} (Timeout: ${timeout}ms) | Session: ${sessionFile ?? "default"}`);

    // Intercept network requests and save assets
    page.on("response", async (response) => {
        await saveAsset(response, outputDirectory);
    });

    await page.goto(url, { waitUntil: "domcontentloaded", timeout });

    if (sessionFile) {
        await saveStorageState(page, sessionFile);
    }

    return { browser, page };
}

// Saves the page content and assets
async function savePage(page: Page, outputDirectory: string, browser: Browser, originalUrl: string) {
    fs.mkdirSync(outputDirectory, { recursive: true });

    const html = await page.content();
    fs.writeFileSync(path.join(outputDirectory, "source.html"), html);
    await page.screenshot({ path: path.join(outputDirectory, "screenshot.png"), fullPage: true });

    console.log(`✅ Saved snapshot in: ${outputDirectory}`);
}

// Saves assets from intercepted requests
async function saveAsset(response: Response, outputDirectory: string) {
    const request = response.request();
    const responseBody = await response.body().catch(() => null);
    if (!responseBody) return;

    const requestUrl = request.url();
    const parsedUrl = url.parse(requestUrl);
    let filePath = path.join(outputDirectory, "assets", parsedUrl.hostname || "", parsedUrl.pathname || "");

    if (filePath.endsWith("/")) {
        const contentType = response.headers()["content-type"] || "";
        if (contentType.includes("text/html")) filePath += "index.html";
        else if (contentType.includes("text/css")) filePath += "style.css";
        else if (contentType.includes("application/javascript")) filePath += "script.js";
        else if (contentType.includes("image/")) filePath += "image";
        else filePath += "file";
    }

    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    fs.writeFileSync(filePath, responseBody);
    console.log(`📦 Saved asset: ${filePath}`);
}

// Processes HTML to rewrite asset paths
function processHtml(outputDirectory: string, originalUrl: string) {
    const htmlFile = path.join(outputDirectory, "source.html");
    if (!fs.existsSync(htmlFile)) {
        console.error("❌ Error: source.html not found in", outputDirectory);
        return;
    }

    let html = fs.readFileSync(htmlFile, "utf-8");

    // Get the root domain from the passed URL
    const rootDomain = new URL(originalUrl).hostname;

    // Function to rewrite asset paths correctly
    function rewritePath(match: string, attr: string, href: string) {
        try {
            if (href.startsWith("http")) {
                const urlObj = new URL(href);
                return `${attr}="assets/${urlObj.hostname}${urlObj.pathname}"`;
            }
            if (href.startsWith("/")) {
                return `${attr}="assets/${rootDomain}${href}"`;
            }
            if (href.startsWith("file://")) {
                const parsedPath = path.normalize(href.replace("file://", ""));
                return `${attr}="assets/local${parsedPath}"`;
            }
            return match;
        } catch (err) {
            console.error(`⚠️ Error processing path: ${href}`, err);
            return match;
        }
    }

    html = html.replace(/(src|href)="([^"]+)"/g, rewritePath);
    fs.writeFileSync(htmlFile, html);
    console.log(`🔄 Updated asset paths in: ${htmlFile}`);
}

// Encapsulates Playwright logic in a class
class Scraper {
    browser: Browser;
    page: Page;
    url: string;
    outputDirectory: string;
    sessionFile: string;
    timeout: number;

    private constructor(browser: Browser, page: Page, url: string, outputDirectory: string, sessionFile: string, timeout: number) {
        this.browser = browser;
        this.page = page;
        this.url = url;
        this.outputDirectory = outputDirectory;
        this.sessionFile = sessionFile;
        this.timeout = timeout;
    }

    // Opens a new scraper instance using CLI arguments
    static async open(): Promise<Scraper> {
        const args = cli();
        const { browser, page } = await loadPage(args.url, args.outputDirectory, args.sessionFile, args.timeout);
        return new Scraper(browser, page, args.url, args.outputDirectory, args.sessionFile, args.timeout);
    }

    // Saves the current page state with an optional suffix in outputDirectory
    async save(suffix: string = ""): Promise<void> {
        const modifiedOutputDir = suffix ? `${this.outputDirectory}_${suffix}` : this.outputDirectory;
        await savePage(this.page, modifiedOutputDir, this.browser, this.url);
        processHtml(modifiedOutputDir, this.url); // Process HTML after saving
    }

    // Closes the browser instance
    async close(): Promise<void> {
        await this.browser.close();
    }
}

// Export Scraper class
export default Scraper;
