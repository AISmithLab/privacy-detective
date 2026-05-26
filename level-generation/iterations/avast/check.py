#!/usr/bin/env python3
"""Mechanical constraint checker for a case JSON against 01-search-space.md.
Covers the objectively checkable parts of C3,C4,C6,C8,C9,C10,C10a,C17,C19,C20,C21,C11-collision.
Usage: python3 check.py vN.json"""
import json, sys, re
from collections import deque

VIOLATION_FIELDS = {
    "VIOLATION_MISREPRESENTATION_OF_PRACTICES": ["claim", "actual_practice"],
    "VIOLATION_FAILURE_TO_DISCLOSE_PRACTICES": ["deficient_disclosure", "undisclosed_practice"],
}

def words(s): return len(re.findall(r"\S+", s))

def main(path):
    d = json.load(open(path))
    nodes = d["nodes"]; ev = d["evidence"]; problems = []; notes = []
    start = d["startNode"]

    # C6 single start present
    if start not in nodes: problems.append(f"C6: startNode '{start}' not in nodes")
    # C6/C24 root id is "1" and Dewey numbering is canonical (child = parent.<n> in option order)
    if start != "1": problems.append(f"C6/C24: startNode '{start}' must be Dewey root \"1\"")
    canon = {}
    def assign(oid, nid):
        canon[oid] = nid
        node = nodes.get(oid)
        if not node: return
        for i, o in enumerate(node.get("options", []), 1):
            t = o.get("leadsTo")
            if t in nodes and t not in canon:
                assign(t, f"{nid}.{i}")
    if start in nodes:
        assign(start, "1")
        for oid, nid in canon.items():
            if oid != nid:
                problems.append(f"C24: node '{oid}' should be Dewey id '{nid}' (option-order path from root)")

    # C4 reachability (BFS) + C3 acyclic (DFS)
    reach = set([start]); q = deque([start])
    while q:
        n = q.popleft()
        for o in nodes[n].get("options", []):
            t = o.get("leadsTo")
            if t and t not in reach:
                reach.add(t); q.append(t)
    orphans = set(nodes) - reach
    if orphans: problems.append(f"C4: unreachable nodes: {sorted(orphans)}")
    # acyclic check
    WHITE, GREY, BLACK = 0, 1, 2
    color = {n: WHITE for n in nodes}
    def dfs(n):
        color[n] = GREY
        for o in nodes[n].get("options", []):
            t = o.get("leadsTo")
            if t not in nodes: continue
            if color[t] == GREY: problems.append(f"C3: cycle via {n}->{t}"); return
            if color[t] == WHITE: dfs(t)
        color[n] = BLACK
    dfs(start)

    # C20 branching, C10 evidence-per-node, C10a leaves carry evidence
    ev_nodes = []
    for nid, node in nodes.items():
        opts = node.get("options", [])
        k = len(opts)
        is_split = k > 0
        has_ev = "evidence" in node
        if has_ev: ev_nodes.append(nid)
        if k == 1: problems.append(f"C20: node '{nid}' has exactly 1 option")
        if k > 4: problems.append(f"C20: node '{nid}' has {k} options (>4)")
        if has_ev and is_split:
            notes.append(f"C10a-ok: non-leaf '{nid}' carries evidence (allowed)")
        if k == 0 and not has_ev and node.get("type") != "policy":
            problems.append(f"C10a: leaf '{nid}' carries no evidence")
        # split nodes carry none (C10)
        if is_split and has_ev:
            pass
        # leadsTo valid
        for o in opts:
            if o.get("leadsTo") not in nodes:
                problems.append(f"option {o.get('id')} in '{nid}' bad leadsTo {o.get('leadsTo')}")
            if o.get("id") and not o["id"].startswith("q-"):
                problems.append(f"C21: option id '{o.get('id')}' not q-prefixed")

    # C9 evidence integrity: every node-evidence exists; every evidence attached
    referenced = set()
    for nid, node in nodes.items():
        e = node.get("evidence")
        if e:
            if e not in ev: problems.append(f"C9: node '{nid}' refs missing evidence {e}")
            referenced.add(e)
    dangling = set(ev) - referenced
    if dangling: problems.append(f"C9: evidence defined but unattached: {sorted(dangling)}")

    # C8 evidence length
    for eid, e in ev.items():
        w = words(e["title"])
        if w > 20: problems.append(f"C8: evidence '{eid}' title {w} words (>20 hard cap)")
        elif w > 17: notes.append(f"C8-watch: '{eid}' title {w} words (target ~15)")
        # C21 key format
        if not re.match(r"^[A-Z]+-\d+$", e.get("key","")):
            problems.append(f"C21: evidence '{eid}' key '{e.get('key')}' not PREFIX-N")
        if not re.match(r"^[A-Z0-9_]+$", eid):
            problems.append(f"C21: evidence id '{eid}' not SCREAMING_SNAKE_CASE")

    # C17 evidence cap
    if len(ev) > 15: problems.append(f"C17: {len(ev)} evidence (>15 cap)")

    # C19 node/evidence ratio
    n_nodes = len(nodes); n_ev = len(ev); splits = n_nodes - len(ev_nodes)
    notes.append(f"C19: {n_nodes} nodes, {n_ev} evidence, {splits} split/context nodes")

    # C11 collision: no two acceptable instances share (violationId, ordered evidence array)
    instances = []
    for v in d["violations"]:
        vid = v["violationId"]
        fields = VIOLATION_FIELDS.get(vid)
        if not fields: problems.append(f"unknown violation {vid} (add to checker)"); continue
        for i, s in enumerate(v["acceptableFieldEvidenceSets"]):
            arr = tuple(s.get(f) for f in fields)
            for f in fields:
                if s.get(f) not in ev: problems.append(f"{vid}[{i}] field {f} -> missing evidence {s.get(f)}")
            key = (vid,) + arr
            if key in [k for k, _ in instances]:
                problems.append(f"C11: duplicate acceptable instance {key}")
            instances.append((key, s.get("topic")))
            if not s.get("correctReportFeedback"): problems.append(f"{vid}[{i}] missing correctReportFeedback")
            if not s.get("topic"): problems.append(f"{vid}[{i}] missing topic")
    print(f"=== {path}: {len(instances)} violation instances ===")

    # report
    print(f"PROBLEMS ({len(problems)}):")
    for p in problems: print("  ✗", p)
    print(f"NOTES ({len(notes)}):")
    for n in notes: print("  -", n)
    return len(problems)

if __name__ == "__main__":
    sys.exit(1 if main(sys.argv[1]) else 0)
