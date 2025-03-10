set -e

tmp_file=$(mktemp)
cat $1 |
    pup 'body div json{}' |
    jq '.[].children | { title: .[0].text, content: .[1].text }' >$tmp_file

echo "Title: $(cat $tmp_file | jq -r '.title')"
echo "Content: $(cat $tmp_file | jq -r '.content')"
rm $tmp_file
