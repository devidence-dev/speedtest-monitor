#!/bin/sh
# Fail when files under resources/ (other than resources/css/tokens.css) hold values that ADR 0009
# keeps in the token file. Every file: raw colors (#hex, rgb(), rgba(), hsl(), oklch()) and Tailwind
# arbitrary values (p-[13px]). CSS: numeric font-size and border-radius, outer shadows with a
# numeric offset (inset shadows and 0 0 0 Npx rings are allowed), z-index of 2 or more, and named
# colors in color properties. TSX: z-<2 or more> utilities (-1, 0 and 1 are allowed).
set -eu

cd "$(dirname "$0")/.."

ALL=$(find resources -type f ! -path 'resources/css/tokens.css' | sort)
CSS=$(printf '%s\n' "$ALL" | grep '\.css$' || true)
TSX=$(printf '%s\n' "$ALL" | grep '\.tsx$' || true)

FAILED=""

# check <rule> <files> <pattern>: records the rule when the pattern matches a line of any file.
check() {
    rule=$1
    files=$2
    pattern=$3
    [ -n "$files" ] || return 0
    status=0
    # shellcheck disable=SC2086
    OUTPUT=$(grep -nEH -- "$pattern" $files) || status=$?
    case $status in
        0)
            echo "FAIL [$rule]:" >&2
            echo "$OUTPUT" >&2
            FAILED="$FAILED $rule"
            ;;
        1) ;;
        *)
            echo "check-tokens: grep failed for rule $rule" >&2
            exit 2
            ;;
    esac
}

check raw-value "$ALL" '#[0-9a-fA-F]{3,8}\b|\b(rgba?|hsla?|oklch)\(|[a-z0-9]-\[[^][:space:]]+\]'

check font-size "$CSS" 'font-size[[:space:]]*:[[:space:]]*-?[0-9.]'
check border-radius "$CSS" 'border(-[a-z]+)*-radius[[:space:]]*:[[:space:]]*[0-9.]'
check outer-shadow "$CSS" '^[[:space:]]*(box-shadow:[[:space:]]*)?0 -?[1-9][0-9.]*px'
check z-index-css "$CSS" 'z-index[[:space:]]*:[[:space:]]*([2-9]|[1-9][0-9])'
check named-color "$CSS" '^[[:space:]]*(color|background|background-color|border(-[a-z]+)*|outline(-color)?|fill|stroke|caret-color|accent-color)[[:space:]]*:.*(^|[^-[:alnum:]_])(white|black|red|green|blue|yellow|orange|purple|gray|grey|silver|navy|teal|maroon|lime|aqua|fuchsia|olive|pink|brown|cyan|magenta)([^-[:alnum:]_]|$)'

check z-index-tsx "$TSX" '(^|[^[:alnum:]_-])z-([2-9]|[1-9][0-9]+)([^[:alnum:]_-]|$)'

if [ -n "$FAILED" ]; then
    echo "check-tokens: failed rules:$FAILED" >&2
    exit 1
fi
