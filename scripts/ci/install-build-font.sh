#!/usr/bin/env bash
set -Eeuo pipefail
font_dir="$HOME/.local/share/fonts/lingxifield"
install -d "$font_dir"
base=https://raw.githubusercontent.com/notofonts/noto-cjk/Sans2.004
curl -fLsS --retry 1 --connect-timeout 10 --max-time 60 "$base/Sans/OTF/SimplifiedChinese/NotoSansCJKsc-Regular.otf" -o "$font_dir/NotoSansCJKsc-Regular.otf"
curl -fLsS --retry 1 --connect-timeout 10 --max-time 30 "$base/LICENSE" -o "$font_dir/LICENSE"
printf '%s  %s\n' 2c76254f6fc379fddfce0a7e84fb5385bb135d3e399294f6eeb6680d0365b74b "$font_dir/NotoSansCJKsc-Regular.otf" | sha256sum -c -
printf '%s  %s\n' 6a73f9541c2de74158c0e7cf6b0a58ef774f5a780bf191f2d7ec9cc53efe2bf2 "$font_dir/LICENSE" | sha256sum -c -
timeout 1m fc-cache -f "$font_dir"
fc-match 'Noto Sans CJK SC' | grep -q 'NotoSansCJKsc-Regular.otf'
echo VERIFIED_CJK_BUILD_FONT_READY
