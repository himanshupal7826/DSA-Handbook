#!/usr/bin/env python3
"""build_portal.py — generate the zariya.in homepage (index.html) and its topic
search index (assets/js/portal-index.js) from each handbook's data.js.

Runs at the end of build_handbooks.py, or alone when only the homepage changed:
    python3 tools/build_portal.py

To add a handbook, add it to a group in GROUPS below."""
import glob, html, json, os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

# (group id, title, description, [(handbook id, card title, card text), ...])
# Cards appear in the order listed: foundations first within each group.
GROUPS = [
    ("interview", "Interview Core", "Problem solving and architecture rounds, whatever your stack.", [
        ("dsa", "DSA Patterns", "Algorithm and data-structure patterns with LeetCode sets"),
        ("system-design", "System Design", "Scaling, storage, consistency, reliability and case studies"),
    ]),
    ("backend", "Backend Technologies", "Languages, frameworks, APIs and messaging.", [
        ("go", "Go", "Fundamentals, concurrency, memory, production services"),
        ("django", "Django", "Models and ORM, DRF, auth, async, testing, deployment"),
        ("rest-api", "REST API", "Resource design, security, versioning, OpenAPI, gateways"),
        ("grpc-golang", "gRPC with Go", "Protobuf, streaming, interceptors, mTLS, load balancing"),
        ("messaging", "Kafka & RabbitMQ", "Queues, exchanges, partitions, delivery guarantees, streams"),
    ]),
    ("databases", "Databases & Caching", "Query, model, scale and cache your data.", [
        ("sql", "SQL", "Queries, joins, window functions, indexes, transactions"),
        ("postgresql", "PostgreSQL", "Setup, JSONB, extensions, tuning, vacuum, backups, replication"),
        ("database-design", "Database Design", "MVCC, replication, sharding, recovery, real-world designs"),
        ("cassandra", "Apache Cassandra", "CQL, query-first modeling, consistency, compaction, operations"),
        ("redis-caching", "Redis Caching", "Cache patterns, invalidation, stampedes, Sentinel, Cluster"),
    ]),
    ("devops", "DevOps & Containers", "Package, ship and run applications.", [
        ("docker", "Docker", "Images, multi-stage builds, networking, volumes, Compose"),
        ("kubernetes", "Kubernetes", "Pods, deployments, ingress, storage, autoscaling, RBAC"),
    ]),
    ("ai-data", "AI & Data", "From data analysis to production AI agents.", [
        ("numpy-pandas", "NumPy & Pandas", "Arrays, broadcasting, DataFrames, groupby, time series"),
        ("ai-engineering", "AI Engineering", "ML, deep learning, LLMs, RAG, agents, fine-tuning, MLOps"),
        ("ai-automation", "AI Automation", "n8n, LangChain, LangGraph, MCP, bots, deployment with Python"),
    ]),
]

# The DSA handbook lives at the root with its own engine and manifest
# (assets/js/patterns-data.js), which the homepage loads directly for search.
DSA = {"id": "dsa", "icon": "🧠", "count": 100, "href": "dsa.html"}
DSA_TOOLS = [("daily-practice.html", "Daily practice"), ("pattern-selector.html", "Pattern selector"),
             ("journey.html", "30-day journey"), ("interview.html", "Interview mode"),
             ("night-revision.html", "Night revision")]


def load_manifest(path):
    with open(path, encoding="utf-8") as f:
        src = f.read()
    return json.JSONDecoder().raw_decode(src, src.index("{", src.index("window.HANDBOOK")))[0]


def card_html(b):
    e = html.escape
    return ('<li><a class="hb-card" href="{href}" data-id="{id}">'
            '<span class="hb-icon" aria-hidden="true">{icon}</span>'
            '<span class="hb-body"><span class="hb-name">{name}</span>'
            '<span class="hb-text">{text}</span>'
            '<span class="hb-meta">{count} topics</span></span></a></li>').format(
                href=e(b["href"]), id=e(b["id"]), icon=b["icon"], name=e(b["title"]),
                text=e(b["text"]), count=b["count"])


def build(root=ROOT):
    books, index = {"dsa": dict(DSA)}, {}
    for path in sorted(glob.glob(os.path.join(root, "*", "data.js"))):
        m = load_manifest(path)
        books[m["id"]] = {"id": m["id"], "icon": m["icon"], "count": len(m["items"]),
                          "href": m["id"] + "/index.html", "name": m["name"], "tagline": m["tagline"]}
        index[m["id"]] = [[it["slug"], it["name"], it["category"], " ".join(it.get("keywords", []))]
                          for it in m["items"]]

    groups = list(GROUPS)
    placed = {hid for g in groups for hid, _, _ in g[3]}
    unplaced = [b for hid, b in books.items() if hid not in placed]
    if unplaced:  # never drop a handbook from the homepage because it was not grouped
        print("WARNING: not in build_portal.GROUPS:", ", ".join(b["id"] for b in unplaced))
        groups.append(("more", "More Handbooks", "Recently added.",
                       [(b["id"], b["name"], b["tagline"][:70].rsplit(" ", 1)[0] + "…") for b in unplaced]))

    nav, sections, cards = [], [], []
    for gid, title, desc, entries in groups:
        group_books = []
        for hid, name, text in entries:
            group_books.append(dict(books[hid], title=name, text=text))
        cards += [{k: b[k] for k in ("id", "icon", "title", "text", "count", "href")} for b in group_books]
        nav.append('<li><a href="#%s">%s <span class="n">%d</span></a></li>'
                   % (gid, html.escape(title), len(group_books)))
        tools = ""
        if gid == "interview":
            tools = ('<p class="tools"><span>DSA practice:</span> %s</p>'
                     % " ".join('<a href="%s">%s</a>' % t for t in DSA_TOOLS))
        sections.append(
            '<section class="group" id="{0}" aria-labelledby="{0}-h">\n<h2 id="{0}-h">{1}</h2>\n'
            '<p class="group-desc">{2}</p>\n<ul class="hb-grid">\n{3}\n</ul>\n{4}</section>'.format(
                gid, html.escape(title), html.escape(desc),
                "\n".join(card_html(b) for b in group_books), tools))

    total = sum(b["count"] for b in cards)
    with open(os.path.join(root, "tools", "portal_template.html"), encoding="utf-8") as f:
        page = f.read()
    as_js = lambda v: json.dumps(v, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")
    for key, value in (("__NAV__", "\n".join(nav)), ("__SECTIONS__", "\n\n".join(sections)),
                       ("__CARDS__", as_js(cards)), ("__TOTAL__", str(total)),
                       ("__NHB__", str(len(cards)))):
        page = page.replace(key, value)
    with open(os.path.join(root, "index.html"), "w", encoding="utf-8") as f:
        f.write(page)
    with open(os.path.join(root, "assets", "js", "portal-index.js"), "w", encoding="utf-8") as f:
        f.write("/* AUTO-GENERATED by tools/build_portal.py: homepage topic search index.\n"
                " * { handbookId: [[slug, name, category, keywords], ...] } */\n"
                "window.PORTAL_INDEX = " + as_js(index) + ";\n")
    print("portal written: index.html, assets/js/portal-index.js")
    print("total handbooks:", len(cards), "| total topics:", total)


if __name__ == "__main__":
    build()
