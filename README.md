# Scraper

## Installation

Install asdf and the required plugins:
```sh
brew install asdf
asdf plugin-add nodejs
```

Install the required nodejs version:
```sh
asdf install
```

Install scraper dependencies:
```sh
brew install yq jq pup
```

Install playwright:
```sh
npm install
npx playwright install
```

## Usage

Scrapers can be executed via the `run.sh` script by either passing the URL matching the `default-url` in the `scraper_config.yml` or by passing a scraper and pipeline name. The scraper and pipeline names are defined in the `scrapers` directory.

Run via `--url`:
```sh
./run.sh --url https://example.com
```

Run via `--scraper` (which is the name of the directory in `scrapers/` containing the `scraper_config.yml` file):
```sh
./run.sh --scraper example_com
```

Execute a scraper against a URL other than the default:
```sh
./run.sh --scraper example_com --url https://example.com
```

Use a pipeline other than the default:
```sh
./run.sh --scraper example_com --pipeline html-to-text
```

Set a custom output directory:
```sh
# WARNING: This will overwrite any existing files in the output directory!
./run.sh --scraper example_com --output-dir ~/Desktop/snapshot-123
```

## Development

To add a new scraper, create a new directory in the `scrapers` directory and add a `scraper_config.yml` file to it with the following structure:
```yaml
title: Some Descriptive Title
description: Information about the scraper and what it does
default-url: https://some-domain.com/some-path?some-query=param
default-pipeline: some-pipeline
pipelines:
  some-pipeline:
    commands:
      - echo "Hello, World!"
  some-other-pipeline:
    commands:
      - echo "Goodbye, World!"
```

The `pipelines` section should contain a list of pipelines that can be executed for the scraper. Each pipeline should have a `commands` section that contains a list of commands to execute. The commands are executed
in the order they are defined.

Commands are simply shell commands that are executed in the context of the current directory. When referencing files, use absolute paths or relative paths from the current directory.

The following environment variables are available to the commands:
- `CONFIG_FILE`: The absolute path to the `scraper_config.yml` file
- `URL`: The URL being scraped
- `SCRAPER`: The name of the scraper directory
- `SCRAPER_DIRECTORY`: The absolute path to the scraper directory
- `PIPELINE`: The name of the pipeline being executed
- `OUTPUT_DIRECTORY`: The absolute path to the output directory