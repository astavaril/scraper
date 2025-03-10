import playwrightScraper from '../../playwrightScraper';

(async () => {
    // Open the browser and load the page
    const scraper = await playwrightScraper.open();

    // Ensure the new arrivals section is loaded before saving
    await scraper.page.waitForSelector('.section.section--newArrival')

    // Save the page and close the browser
    await scraper.save();
    await scraper.close();
})();