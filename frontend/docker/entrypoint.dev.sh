#!/bin/sh
set -e

# 匿名ボリュームの node_modules が package.json とズレるとビルドが失敗するため、起動時に同期する
if [ -f package.json ]; then
  npm install --legacy-peer-deps
fi

exec "$@"