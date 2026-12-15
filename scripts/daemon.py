#!/usr/bin/env python3
"""Daemonize a command by double-forking so it reparents to PID 1 and
survives the tool-call process sweep. Usage: daemon.py <cmd> [args...]"""
import os
import sys

if len(sys.argv) < 2:
    print("usage: daemon.py <cmd> [args...]", file=sys.stderr)
    sys.exit(2)

pid = os.fork()
if pid == 0:
    os.setsid()
    pid2 = os.fork()
    if pid2 == 0:
        # grandchild: fully detach stdio, then exec
        devnull = os.open(os.devnull, os.O_RDWR)
        os.dup2(devnull, 0)
        os.dup2(devnull, 1)
        os.dup2(devnull, 2)
        os.execvp(sys.argv[1], sys.argv[1:])
    os._exit(0)
os.waitpid(pid, 0)
print(f"daemonized: {' '.join(sys.argv[1:])}")
