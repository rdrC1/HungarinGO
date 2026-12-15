#!/usr/bin/env python3
"""Download the official érettségi papers (feladatlap + javítási útmutató) from oktatas.hu.

Crawls the Oktatási Hivatal archive pages, keeps the four subjects HungarinGO covers
(magyar nyelv és irodalom, matematika, történelem, angol nyelv), both levels, for the
last N years, and stores the PDFs plus a manifest.

    python3 pipeline/fetch.py --out data/raw --years 10
"""
from __future__ import annotations

import argparse
import json
import re
import sys
import time
from datetime import date
from pathlib import Path
from urllib.parse import urljoin, urlparse

import warnings

import requests
from bs4 import BeautifulSoup

# certifi ships a few legacy roots with non-RFC serial numbers; harmless here
warnings.filterwarnings("ignore", message="Parsed a serial number")

START = "https://www.oktatas.hu/kozneveles/erettsegi/feladatsorok"
UA = {"User-Agent": "Mozilla/5.0 (HungarinGO data pipeline)"}

# Filename subject codes used by the Oktatási Hivatal -> our subject ids
SUBJECT_CODES = {
    "magyir": "magyar",
    "magy": "magyar",
    "mat": "mat",
    "tort": "tort",
    "ang": "angol",
    "angol": "angol",
}
# e.g. k_mat_23maj_fl.pdf, e_magyir_19okt_ut.pdf, k_ang_22maj_fl1.pdf, k_ang_24maj_fl.mp3/zip
FILE_RE = re.compile(
    r"^(?P<lvl>[ke])_(?P<subj>[a-z]+?)_(?P<yy>\d{2})(?P<sess>maj|okt|feb)_(?P<kind>[a-z]+)(?P<num>\d*)\.(?P<ext>pdf|zip|mp3)$",
    re.I,
)


def complete_chain(s: requests.Session, host: str) -> None:
    """Some servers (www.oktatas.hu) don't send their intermediate certificate. Browsers then
    download it from the "CA Issuers" URL inside the server certificate (AIA); do the same and
    verify normally against the standard roots plus the fetched intermediates."""
    import socket
    import ssl
    import tempfile

    import certifi
    from cryptography import x509
    from cryptography.hazmat.primitives.serialization import Encoding
    from cryptography.x509.oid import AuthorityInformationAccessOID, ExtensionOID

    # read (not trust) the server's certificate, only to learn where its issuer lives
    ctx = ssl.create_default_context()
    ctx.check_hostname = False
    ctx.verify_mode = ssl.CERT_NONE
    with socket.create_connection((host, 443), timeout=30) as sock, ctx.wrap_socket(sock, server_hostname=host) as tls:
        cert = x509.load_der_x509_certificate(tls.getpeercert(binary_form=True))
    leaf = cert
    extra = []
    for _ in range(3):  # follow at most a few intermediates up the chain
        try:
            aia = cert.extensions.get_extension_for_oid(ExtensionOID.AUTHORITY_INFORMATION_ACCESS).value
        except x509.ExtensionNotFound:
            break
        urls = [d.access_location.value for d in aia if d.access_method == AuthorityInformationAccessOID.CA_ISSUERS]
        if not urls:
            break
        data = requests.get(urls[0], timeout=30, headers=UA).content  # plain http is fine: verified below against the roots
        try:
            cert = x509.load_der_x509_certificate(data)
        except ValueError:
            cert = x509.load_pem_x509_certificate(data)
        if cert.issuer == cert.subject:  # reached a root: only roots from the trust store count
            break
        extra.append(cert.public_bytes(Encoding.PEM).decode())
    if not extra:
        raise RuntimeError(f"{host}: TLS verification failed and no intermediate certificate could be found")

    # The fetched intermediates came over plain http from a URL the (still untrusted) server chose.
    # Only use them if leaf + intermediates form a complete chain to a trusted root, for this host name.
    # (Python 3.13 would otherwise accept any certificate in the bundle as a trust anchor.)
    from cryptography.x509.verification import PolicyBuilder, Store, VerificationError

    roots = x509.load_pem_x509_certificates(Path(certifi.where()).read_bytes()) if Path(certifi.where()).stat().st_size else []
    if not roots:
        raise RuntimeError("no trusted root certificates available")
    inters = [x509.load_pem_x509_certificate(p.encode()) for p in extra]
    try:
        PolicyBuilder().store(Store(roots)).build_server_verifier(x509.DNSName(host)).verify(leaf, inters)
    except VerificationError as e:
        raise RuntimeError(f"{host}: certificate chain does not lead to a trusted root ({e}); refusing") from None
    bundle = tempfile.NamedTemporaryFile("w", suffix=".pem", delete=False)
    bundle.write(Path(certifi.where()).read_text() + "\n" + "\n".join(extra))
    bundle.close()
    s.verify = bundle.name
    print(f"  {host}: added {len(extra)} missing intermediate certificate(s)", file=sys.stderr)


def session_get(s: requests.Session, url: str, **kw) -> requests.Response:
    for attempt in range(5):
        try:
            try:
                # verify passed explicitly: otherwise REQUESTS_CA_BUNDLE silently overrides s.verify
                r = s.get(url, timeout=60, verify=s.verify, **kw)
            except requests.exceptions.SSLError:
                if s.verify is not True:
                    raise
                complete_chain(s, urlparse(url).hostname)
                r = s.get(url, timeout=60, verify=s.verify, **kw)
            if r.status_code < 500:
                return r
        except requests.RequestException as e:  # pragma: no cover - network
            err = e
        time.sleep(2 * (attempt + 1))
    raise RuntimeError(f"failed: {url} ({locals().get('err')})")


def crawl(s: requests.Session, min_year: int) -> set[str]:
    """Breadth-first crawl of the archive pages; returns links to downloadable files."""
    seen: set[str] = set()
    files: set[str] = set()
    queue = [START]
    while queue:
        url = queue.pop(0)
        if url in seen:
            continue
        seen.add(url)
        r = session_get(s, url, headers=UA)
        if r.status_code != 200 or "html" not in r.headers.get("content-type", ""):
            continue
        soup = BeautifulSoup(r.text, "html.parser")
        for a in soup.find_all("a", href=True):
            href = urljoin(url, a["href"].strip())
            p = urlparse(href)
            name = p.path.rsplit("/", 1)[-1]
            # files live under www.oktatas.hu/bin/content/dload/… (older pages: dload-oktatas.educatio.hu)
            is_file_host = p.netloc.endswith("educatio.hu") or (p.netloc == "www.oktatas.hu" and "/dload/" in p.path)
            if is_file_host and FILE_RE.match(name):
                files.add(href.split("#")[0])
            elif p.netloc == "www.oktatas.hu" and p.path.startswith("/kozneveles/erettsegi/feladatsorok"):
                # only follow session pages from the years we want
                m = re.search(r"(20\d{2})", p.path)
                if m and int(m.group(1)) < min_year:
                    continue
                queue.append(href.split("#")[0].split("?")[0])
        print(f"  crawled {url} -> {len(files)} files", file=sys.stderr)
    return files


def classify(url: str):
    name = urlparse(url).path.rsplit("/", 1)[-1]
    m = FILE_RE.match(name)
    if not m:
        return None
    subj = SUBJECT_CODES.get(m["subj"].lower())
    if not subj:
        return None
    return {
        "url": url,
        "name": name.lower(),
        "level": "kozep" if m["lvl"].lower() == "k" else "emelt",
        "subject": subj,
        "year": 2000 + int(m["yy"]),
        "session": m["sess"].lower(),
        "kind": m["kind"].lower(),
        "num": m["num"] or "",
        "ext": m["ext"].lower(),
    }


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", default="data/raw")
    ap.add_argument("--years", type=int, default=10)
    ap.add_argument("--no-download", action="store_true")
    ap.add_argument("--no-audio", action="store_true", help="skip English listening audio (mp3/zip)")
    args = ap.parse_args()

    out = Path(args.out)
    out.mkdir(parents=True, exist_ok=True)
    min_year = date.today().year - args.years + 1
    s = requests.Session()

    print(f"Crawling {START} (years >= {min_year}) …", file=sys.stderr)
    links = crawl(s, min_year)
    items = [c for c in map(classify, sorted(links)) if c and c["year"] >= min_year]
    print(f"{len(items)} relevant files", file=sys.stderr)

    for it in items:
        if it["ext"] != "pdf" and args.no_audio:
            continue  # audio stays available as a live stream from the official URL
        dest = out / f"{it['year']}{it['session']}" / it["name"]
        it["file"] = str(dest.relative_to(out))
        if args.no_download or (dest.exists() and dest.stat().st_size > 0):
            continue
        dest.parent.mkdir(parents=True, exist_ok=True)
        r = session_get(s, it["url"], headers=UA)
        magic = {"pdf": (b"%PDF",), "zip": (b"PK",), "mp3": (b"ID3", b"\xff\xfb", b"\xff\xf3", b"\xff\xf2")}[it["ext"]]
        if r.status_code == 200 and r.content.startswith(magic):
            dest.write_bytes(r.content)
            print(f"  ↓ {it['file']} ({len(r.content) // 1024} KB)", file=sys.stderr)
        else:
            print(f"  ! {it['url']}: HTTP {r.status_code}", file=sys.stderr)
            it.pop("file")

    (out / "manifest.json").write_text(json.dumps(items, ensure_ascii=False, indent=1))
    print(f"manifest: {out / 'manifest.json'}", file=sys.stderr)


if __name__ == "__main__":
    main()
