"""Compile the two user-country range CSVs into a local, coarse language index.

Usage: python3 tools/build-language-map.py <folder with CSVs and .sha256 files>
Data source and license: https://github.com/sapics/ip-location-db (PDDL 1.0).
This is an offline build tool. No network access or Python installation is needed at runtime.
"""
import csv
import gzip
import hashlib
import ipaddress
import struct
import sys
from pathlib import Path

# Codes match server/language.mjs. Keep multiple options for multilingual regions.
GROUPS = [
    "CN HK MO TW",
    "US GB IE AU NZ GG JE IM GI IN PH ZA NG GH KE UG ZW ZM BW NA JM TT BS BZ BB MT",
    "DE AT LI",
    "FR MC BF BJ CD CG CI GA GN ML NE SN TG TD RE GF GP MQ YT NC PF PM WF",
    "IT VA SM",
    "CH",
    "BE LU",
    "CA",
    "SG",
]
CODES = {country: i for i, group in enumerate(GROUPS, 1) for country in group.split()}


def compile_ranges(folder, version):
    path = folder / f"user-country-ipv{version}.csv"
    digest = hashlib.sha256(path.read_bytes()).hexdigest()
    if digest != Path(str(path)+".sha256").read_text().split()[0]:
        raise ValueError(f"Checksum mismatch for {path.name}")
    size = 4 if version == 4 else 16
    records = bytearray()
    previous_end, previous = -1, 0
    with path.open() as source:
        for first, last, country in csv.reader(source):
            code = CODES.get(country)
            if not code:
                continue
            lo, hi = int(ipaddress.ip_address(first)), int(ipaddress.ip_address(last))
            if lo <= previous_end or hi < lo:
                raise ValueError(f"Invalid ordering at {first}")
            if previous == code and lo == previous_end + 1:
                del records[-(size+1):]
            else:
                records.extend(lo.to_bytes(size, 'big'))
            records.extend(hi.to_bytes(size, 'big'))
            records.append(code)
            previous, previous_end = code, hi
    print(path.name, digest, len(records) // (2*size+1), 'ranges')
    return records


if __name__ == '__main__':
    folder = Path(sys.argv[1])
    v4, v6 = [compile_ranges(folder, version) for version in (4, 6)]
    raw = struct.pack('>I', len(v4)) + v4 + v6
    output = Path(__file__).resolve().parents[1] / 'server' / 'languages.dat'
    output.write_bytes(gzip.compress(raw, compresslevel=9, mtime=0))
    print(len(raw), 'bytes in memory,', output.stat().st_size, 'on disk')
