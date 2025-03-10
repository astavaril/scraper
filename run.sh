#!/bin/bash

set -e

SCRIPT_DIRECTORY="$(cd "$(dirname "${BASH_SOURCE[0]}")" &>/dev/null && pwd)"

URL=""
SCRAPER=""
PIPELINE=""
OUTPUT_DIRECTORY=""
DEBUG=false

usage() {
    cat <<EOF
Usage: $0 [OPTIONS]

Either --url or --scraper must be specified.

Options:
  --url <URL>               Specify the URL to scrape
  --scraper <SCRAPER>       Specify the scraper to use
  --pipeline <PIPELINE>     Specify the pipeline to use
  --output-directory <DIR>  Specify the output directory
  --debug                   Enable debug mode (flag)

EOF
    exit 1
}

error() {
    echo -e "\033[31mERROR: $1\033[0m"
    exit 1
}

while [[ $# -gt 0 ]]; do
    case "$1" in
    --url)
        URL="$2"
        shift 2
        ;;
    --scraper)
        SCRAPER="$2"
        shift 2
        ;;
    --pipeline)
        PIPELINE="$2"
        shift 2
        ;;
    --output-directory)
        OUTPUT_DIRECTORY="$2"
        shift 2
        ;;
    --debug)
        DEBUG=true
        shift
        ;;
    *)
        echo "Unknown option: $1"
        usage
        exit 1
        ;;
    esac
done

load_scraper_config() {
    config_files=$(find scrapers -name scraper_config.yml)
    for config_file in $config_files; do
        [ "$DEBUG" = true ] && echo "Config file found: $config_file"

        name=$(basename $(dirname $config_file))
        description=$(yq '.description' $config_file)
        default_url=$(yq '.default-url' $config_file)
        default_pipeline=$(yq '.default-pipeline' $config_file)
        # yq returns "null" as a string if the key doesn't exist, so we need to
        # convert it to an empty string
        [ "$default_pipeline" = "null" ] && default_pipeline=""
        pipelines=$(yq '.pipelines | keys | join(", ")' $config_file)

        # debug
        if [ "$DEBUG" = true ]; then
            echo "  Name: $name"
            echo "  Description: $description"
            echo "  Default URL: $default_url"
            echo "  Default pipeline: $default_pipeline"
            echo "  Pipelines: $pipelines"
        fi

        # For when the user only passed SCRAPER and not URL
        if [ -z "$URL" ] && [ "$name" = "$SCRAPER" ]; then
            URL=$default_url
        fi

        # For when the user only passed URL and not SCRAPER
        if [ -z "$SCRAPER" ] && [[ "$URL" == "${default_url%/}" || "$URL" == "${default_url%/}/" ]]; then
            SCRAPER=$name
        fi

        # Go to the next config file if the SCRAPER doesn't match $name, because
        # it means this config file is not what the user is looking for
        [ "$name" != "$SCRAPER" ] && continue
        FOUND_SCRAPER=true
        CONFIG_FILE=$config_file
        SCRAPER_DIRECTORY=$(dirname $config_file)

        # For when the user did not pass a pipeline
        if [ -n "$SCRAPER" ] && [ -z "$PIPELINE" ]; then
            PIPELINE=$default_pipeline
        fi

        if [ -n "$PIPELINE" ] && ! yq -e ".pipelines[\"$PIPELINE\"]" $config_file; then
            error "Pipeline $PIPELINE does not exist for scraper $SCRAPER"
        fi
    done
}

load_scraper_config

if [ "$DEBUG" = true ]; then
    echo "Configuration:"
    echo "  CONFIG_FILE: $CONFIG_FILE"
    echo "  URL: $URL"
    echo "  SCRAPER: $SCRAPER"
    echo "  SCRAPER_DIRECTORY: $SCRAPER_DIRECTORY"
    echo "  PIPELINE: $PIPELINE"
    echo "  OUTPUT_DIRECTORY: $OUTPUT_DIRECTORY"
    echo "  COMMANDS:"
    for command in "${COMMANDS[@]}"; do
        echo "    $command"
    done
    echo "  DEBUG: $DEBUG"
fi

# URL is set but SCRAPER is not
if [ -n "$URL" ] && [ -z "$SCRAPER" ]; then
    error "No scraper found for URL $URL"
fi

# SCRAPER is set but URL is not
if [ -n "$SCRAPER" ] && [ -z "$URL" ]; then
    error "No default URL found for scraper $SCRAPER"
fi

# SCRAPER and URL are not set
if [ -z "$URL" ] && [ -z "$SCRAPER" ]; then
    usage
    error "Either --url or --scraper must be specified"
fi

if [ -z "$OUTPUT_DIRECTORY" ]; then
    OUTPUT_DIRECTORY="$SCRAPER_DIRECTORY/snapshots/$(date -u +"%Y-%m-%dT%H-%M-%SZ")"
fi

exec_commands() {
    # Execute the commands in the pipeline
    yq ".pipelines[\"$PIPELINE\"].commands | .[]" $CONFIG_FILE | while read -r command; do
        # Replace $URL and $OUTPUT_DIRECTORY with the actual values
        [ "$DEBUG" = true ] && echo "Executing command: $command"
        export CONFIG_FILE
        export URL
        export SCRAPER
        export SCRAPER_DIRECTORY
        export SCRIPT_DIRECTORY
        export PIPELINE
        export OUTPUT_DIRECTORY

        # Execute the command
        eval $command
    done
}

exec_commands
