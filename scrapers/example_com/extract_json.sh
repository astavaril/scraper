#!/bin/bash

# Extracts the JSON content from the HTML content of the example.com homepage
#
# Example usage: ./extract-json.sh source.html
# => { "title": "Example Domain", "content": "This domain is ..." }

set -e

cat $1 |
    pup 'body div json{}' |
    jq '.[].children | { title: (.[0].text | gsub("\\s+"; " ")), content: (.[1].text | gsub("\\s+"; " ")) }'
