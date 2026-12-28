#!/bin/sh
# Builds the site and publishes it to the gh-pages branch, which GitHub Pages serves.
set -e
cd "$(dirname "$0")/.."
npm run build
remote=$(git remote get-url origin)
name=$(git config user.name); email=$(git config user.email)
cd dist
touch .nojekyll
rm -rf .git
git init -q -b gh-pages
git add -A
git -c user.name="$name" -c user.email="$email" commit -q -m "Deploy $(date +%Y-%m-%d\ %H:%M)"
git push -q -f "$remote" gh-pages
rm -rf .git
echo "Published to gh-pages."
