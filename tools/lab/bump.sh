#!/bin/sh
# يرفع رقم النسخة في قسمي الكيمياء والأحياء معًا: sh tools/lab/bump.sh 3
cd "$(dirname "$0")/../.." && sed -i -E "s#(["' ](\./|\.\./lab/|lab/|chemistry/|biology/)[a-z]+\.(js|css)\?v=)[0-9]+#\1$1#g; s/( v: )[0-9]+(, title)/\1$1\2/" lab/*.js chemistry/*.js chemistry/index.html $(ls biology/*.js biology/index.html 2>/dev/null)
