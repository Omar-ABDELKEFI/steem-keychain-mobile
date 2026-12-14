#!/usr/bin/env python3
"""
Verify 16 KB ELF page alignment (p_align >= 16384) for arm64-v8a / x86_64
native shared libraries packaged inside an Android .apk or .aab archive.
"""

import os
import struct
import sys
import zipfile

MIN_PAGE_ALIGN = 16384  # 16 KB
TARGET_ABIS = ('arm64-v8a/', 'x86_64/')


def check_elf_alignment(data: bytes) -> list[tuple[int, int]]:
    """Return list of (segment_index, p_align) for PT_LOAD segments < 16 KB."""
    if len(data) < 64 or data[:4] != b'\x7fELF':
        return []
    ei_class = data[4]
    ei_data = data[5]
    if ei_class != 2 or ei_data != 1:  # Only 64-bit little-endian ELF needs 16KB check
        return []

    e_phoff = struct.unpack_from('<Q', data, 32)[0]
    e_phentsize = struct.unpack_from('<H', data, 54)[0]
    e_phnum = struct.unpack_from('<H', data, 56)[0]

    bad_segments: list[tuple[int, int]] = []
    for idx in range(e_phnum):
        off = e_phoff + idx * e_phentsize
        if off + 56 > len(data):
            break
        p_type = struct.unpack_from('<I', data, off)[0]
        if p_type == 1:  # PT_LOAD
            p_align = struct.unpack_from('<Q', data, off + 48)[0]
            if p_align < MIN_PAGE_ALIGN:
                bad_segments.append((idx, p_align))
    return bad_segments


def main() -> int:
    if len(sys.argv) < 2:
        print('Usage: check-16kb-alignment.py <path-to-apk-or-aab> [...]')
        return 1

    overall_failed = False
    for archive_path in sys.argv[1:]:
        if not os.path.exists(archive_path):
            print(f'ERROR: Archive not found: {archive_path}')
            overall_failed = True
            continue

        checked = 0
        misaligned: list[str] = []
        with zipfile.ZipFile(archive_path, 'r') as zf:
            for name in zf.namelist():
                if not name.endswith('.so'):
                    continue
                if not any(abi in name for abi in TARGET_ABIS):
                    continue
                checked += 1
                bad = check_elf_alignment(zf.read(name))
                if bad:
                    aligns = ', '.join(f'seg{i}={a}' for i, a in bad)
                    misaligned.append(f'{name} ({aligns})')

        if misaligned:
            print(f'FAIL: {archive_path} has {len(misaligned)} non-16KB-aligned libraries:')
            for item in misaligned:
                print(f'  - {item}')
            overall_failed = True
        else:
            print(f'PASS: {archive_path} ({checked} 64-bit .so libs verified >= 16 KB aligned)')

    return 1 if overall_failed else 0


if __name__ == '__main__':
    sys.exit(main())
