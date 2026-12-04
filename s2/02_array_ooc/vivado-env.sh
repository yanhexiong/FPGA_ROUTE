#!/bin/sh
# 仅对 Vivado 子进程应用原生 libc 预加载与 UTF-8 locale，避免影响系统其他工具。
set -eu

vivado=$(command -v "$1")
shift

if [ "${VIVADO_LIBC+x}" = x ]; then
    libc=$VIVADO_LIBC
else
    libc=$(env -u LD_PRELOAD -u LD_LIBRARY_PATH LC_ALL=C ldd /bin/sh 2>/dev/null |
        awk '$1 == "libc.so.6" && $2 == "=>" && substr($3,1,1) == "/" {print $3; exit}')
fi

preload=${LD_PRELOAD-}
if [ -n "$libc" ]; then
    if [ ! -r "$libc" ]; then
        printf 'Vivado: cannot read native libc at %s\n' "$libc" >&2
        exit 2
    fi
    preload="$libc${preload:+:$preload}"
fi

locale_path=${VIVADO_LOCPATH-}
if [ -z "$locale_path" ]; then
    candidate="$(dirname "$(readlink -f "$vivado")")/../../../.locale"
    if [ -r "$candidate/en_US.UTF-8/LC_CTYPE" ]; then
        locale_path="$(cd "$candidate" && pwd -P)"
    fi
fi
if [ -n "$locale_path" ]; then
    export LOCPATH="$locale_path${LOCPATH:+:$LOCPATH}"
fi

export LC_ALL=en_US.UTF-8 LANG=en_US.UTF-8
if ! locale charmap 2>/dev/null | grep -qx UTF-8; then
    export LC_ALL=C.UTF-8 LANG=C.UTF-8
fi
if ! locale charmap 2>/dev/null | grep -qx UTF-8; then
    printf 'Vivado: provide en_US.UTF-8 (or C.UTF-8) or set VIVADO_LOCPATH\n' >&2
    exit 2
fi

exec env LD_PRELOAD="$preload" "$vivado" "$@"
