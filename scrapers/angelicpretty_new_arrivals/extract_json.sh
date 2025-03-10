#!/bin/bash

# Extracts new arrival products from the HTML content of the Angelic Pretty homepage
# and transforms it into a JSON array of objects image and name properties.
#
# Example usage:
# ./scrapers/angelicpretty_new_products/transform.sh tmp/angelicpretty_new_products/source.html
# [ { "image": "path/to/image.jpg", "name": "Product Name" }, ... ]

set -e

cat $1 | pup 'section.section--newArrival li.productList__card json{}' |
  jq '[.[] | {
  image: (.. | objects | select(.tag? == "img") | .src // "N/A" | gsub("\\s+"; "")), 
  name: (.. | objects | select(.tag? == "h3") | .text // "N/A" | gsub("\\s+"; ""))
}]'
