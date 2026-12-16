#!/usr/bin/env python3
"""build_handbooks.py — generate all handbook subfolders + the zariya.in portal.
Run from the project root: python3 tools/build_handbooks.py"""
import os, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))  # project root
sys.path.insert(0, os.path.join(ROOT, "tools"))
sys.path.insert(0, os.path.join(ROOT, "tools", "src"))
import hb_lib
import build_portal

import sql_hb, go_hb, django_hb, docker_hb, k8s_hb, numpy_pandas_hb, system_design_hb
import ai_engineering_hb, cassandra_hb, rest_api_hb
import grpc_golang_hb, redis_caching_hb, messaging_hb
import database_design_hb
import ai_automation_hb
import postgresql_hb
SPECS = [django_hb.SPEC, go_hb.SPEC, system_design_hb.SPEC, docker_hb.SPEC,
         k8s_hb.SPEC, numpy_pandas_hb.SPEC, sql_hb.SPEC, ai_engineering_hb.SPEC,
         cassandra_hb.SPEC, rest_api_hb.SPEC, grpc_golang_hb.SPEC, redis_caching_hb.SPEC,
         messaging_hb.SPEC, database_design_hb.SPEC,
         ai_automation_hb.SPEC, postgresql_hb.SPEC]

for spec in SPECS:
    summary = hb_lib.build(spec, ROOT)
    print("built:", spec["id"], "(%d topics)" % summary["count"])

print()
build_portal.build(ROOT)
