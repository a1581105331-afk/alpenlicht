"""检查站点资源和实时同步。两个临时访客会出现在第三镇，不入住、不改动存档。"""

import gzip
import json
import re
import sys
from contextlib import ExitStack
from http.client import HTTPConnection, HTTPSConnection
from http.cookies import SimpleCookie
from time import monotonic
from urllib.parse import urlsplit

site = urlsplit(sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8787")
if (
    site.scheme not in ("http", "https")
    or not site.hostname
    or site.username
    or site.path not in ("", "/")
    or site.query
    or site.fragment
):
    sys.exit("usage: python3 test/check-online.py http(s)://HOST[:PORT]")
origin = site.scheme + "://" + site.netloc


def check(ok, msg):
    if not ok:
        raise RuntimeError(msg)


def request(stack, path, post=None, headers=None, expect=200):
    """模拟同源请求。连接由调用方的 ExitStack 持有，便于同时观察两条事件流。"""
    c = (HTTPSConnection if site.scheme == "https" else HTTPConnection)(
        site.hostname, site.port, timeout=9
    )
    stack.callback(c.close)
    h = {"Origin": origin, **(headers or {})}
    if post is not None:
        h["Content-Type"] = "application/json"
    c.request(
        "POST" if post is not None else "GET",
        path,
        json.dumps(post).encode() if post is not None else None,
        h,
    )
    r = c.getresponse()
    stack.callback(r.close)
    check(r.status == expect, "%s HTTP %d" % (path, r.status))
    return r


def event(r, wanted, test=lambda j: True):
    """从 SSE 流中等到符合条件的事件，跳过保活与其他访客的消息。"""
    until = monotonic() + 9
    name = "message"
    data = []
    while monotonic() < until:
        raw = r.readline(262144)
        check(raw, "SSE disconnected before " + wanted)
        line = raw.decode().rstrip("\r\n")
        if line.startswith("event:"):
            name = line[6:].strip()
        elif line.startswith("data:"):
            data.append(line[5:].strip())
        elif not line:
            if name == wanted and data:
                payload = json.loads("\n".join(data))
                if test(payload):
                    return payload
            name = "message"
            data = []
    raise RuntimeError("timed out waiting for " + wanted)


def join(stack):
    """订阅第三镇并等待身份分配及首批位置，返回事件流和本次访客凭据。"""
    s = request(stack, "/api/people?town=2", headers={"Accept": "text/event-stream"})
    check("text/event-stream" in s.getheader("Content-Type", ""), "unexpected SSE content type")
    snap = event(s, "message")
    check(len(snap["towns"]) == 3, "expected three towns")
    me = event(s, "hello")
    check(me.get("id") and me.get("token"), "incomplete SSE hello")
    event(s, "people")
    return s, me


def move(me, observer, x, z):
    """提交一次移动，再从另一位旅人的连接核对位置是否到达。"""
    with ExitStack() as s:
        request(
            s,
            "/api/people",
            post={"token": me["token"], "x": x, "z": z, "yaw": 0, "action": "walk"},
            expect=204,
        ).read()
    event(observer, "people", lambda p: any(v[:5] == [me["id"], x, z, 0, "walk"] for v in p["up"]))


def main():
    with ExitStack() as s:
        secure = site.scheme == "https"
        name = "__Host-alpen" if secure else "alpen"
        response = request(s, "/api/state?brief=1")
        response.read()
        cookies = SimpleCookie()
        cookies.load(response.getheader("Set-Cookie", ""))
        check(name in cookies, "missing anonymous cookie")
        session = cookies[name]
        check(
            session["path"] == "/"
            and not session["domain"]
            and session["httponly"]
            and session["samesite"].lower() == "strict"
            and bool(session["secure"]) == secure,
            "incorrect anonymous cookie settings",
        )
        again = request(s, "/api/state?brief=1", headers={"Cookie": session.OutputString(attrs=[])})
        again.read()
        renewed = SimpleCookie()
        renewed.load(again.getheader("Set-Cookie", ""))
        check(name in renewed and renewed[name].value == session.value, "session not retained")
        request(
            s, "/api/state?brief=1", headers={"Origin": "https://other.invalid"}, expect=403
        ).read()
        print("OK anonymous cookie", name, "retained, cross-origin request denied", flush=True)
    with ExitStack() as s:
        html = request(s, "/").read().decode()
        check("Alpenlicht" in html, "wrong index page")
        js = re.search(r'src="(/assets/main-[A-Za-z0-9_-]+[.]js)"', html)
        check(js, "expected main script")
        asset = js.group(1)
        f = request(s, asset, headers={"Accept-Encoding": "gzip"})
        check(f.getheader("Content-Encoding") == "gzip", "expected compressed JS")
        packed = f.read()
        raw = gzip.decompress(packed)
        check(
            len(raw) > 1000 and "immutable" in f.getheader("Cache-Control", ""),
            "invalid JS or cache policy",
        )
        request(
            s,
            asset,
            headers={"Accept-Encoding": "gzip", "If-None-Match": f.getheader("ETag")},
            expect=304,
        ).read()
        print(
            "OK index,",
            asset,
            "gzip",
            len(packed),
            "bytes, decoded",
            len(raw),
            "bytes, cache revalidation 304",
            flush=True,
        )
    with ExitStack() as sa, ExitStack() as sb:
        a, u = join(sa)
        b, v = join(sb)
        check(u["id"] != v["id"] and u["token"] != v["token"], "visitors not independent")
        print("OK 3 towns, 2 independent anonymous SSE streams", flush=True)
        move(u, b, -2, 8)
        move(v, a, 2, 8)
        move(u, b, -2, 7.5)
        move(v, a, 2, 7.5)
        print("OK both clients received each other at two different positions", flush=True)
        sa.close()
        event(b, "people", lambda p: u["id"] in p["gone"])
    print("OK departure observed by peer, both streams closed")


try:
    main()
except RuntimeError as err:
    sys.exit(str(err))
except Exception as err:
    sys.exit("check failed: " + type(err).__name__)
