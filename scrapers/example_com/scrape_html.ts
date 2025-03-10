import playwrightScraper from '../../playwrightScraper';

(async () => {
    // Opens the browser and loads the page
    const scraper = await playwrightScraper.open();

    // Normal playwright code (scraper.page is a playwright Page)
    await scraper.page.waitForSelector('h1');

    // Saves the page and processes HTML after saving
    await scraper.save();

    // Save a related page in a subdirectory
    await scraper.page.click('body > div:nth-child(1) > p:nth-child(3) > a:nth-child(1)');
    await scraper.page.waitForURL('https://www.iana.org/help/example-domains');

    // Save the related page
    await scraper.save('related');

    // Closes the browser (the script won't exit until you do this)
    await scraper.close();
})();