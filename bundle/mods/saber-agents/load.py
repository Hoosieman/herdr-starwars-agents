"""One reading of this PC's CPU and memory, and of the process tree under each pid given, as JSON (Windows only).

  python3 -I -S load.py [root pid ...]

Prints { sys: { idle, total }, ram: { used, total }, trees: { pid: { ram, procs: { "pid:created": cpu time } } } }.
Times are cumulative 100 ns ticks (load.js turns two readings into percentages), ram is bytes. One kernel call reads
every process, so a run costs little more than starting Python. A tree's ram is its private working set, as Task
Manager shows it.
"""
import ctypes, json, struct, sys
from ctypes import byref, c_uint64, wintypes

STOP = {"herdr-app.exe", "herdr-core.exe", "hc.exe"}  # the app hosting every agent is no agent's own load


def processes():
    """{ pid: (parent, created, cpu ticks, private bytes, name) }"""
    query = ctypes.WinDLL("ntdll").NtQuerySystemInformation
    size = 1 << 20
    while True:
        buf, need = ctypes.create_string_buffer(size), wintypes.ULONG()
        status = query(5, buf, size, byref(need)) & 0xFFFFFFFF  # SystemProcessInformation
        if status != 0xC0000004:  # STATUS_INFO_LENGTH_MISMATCH
            break
        size = max(size * 2, need.value + 65536)
    if status:
        raise OSError(f"NtQuerySystemInformation 0x{status:08x}")
    out, at = {}, 0
    while True:
        step, = struct.unpack_from("<I", buf, at)
        ram, = struct.unpack_from("<q", buf, at + 8)
        created, user, kernel = struct.unpack_from("<qqq", buf, at + 32)
        length, = struct.unpack_from("<H", buf, at + 56)
        name, = struct.unpack_from("<Q", buf, at + 64)
        pid, parent = struct.unpack_from("<QQ", buf, at + 80)
        text = ctypes.wstring_at(name, length // 2) if name else ""
        out[pid] = (parent, created, user + kernel, ram, text.lower())
        if not step:
            return out
        at += step


def main():
    if sys.platform != "win32":
        print("null")
        return
    k32 = ctypes.WinDLL("kernel32")
    idle, kernel, user = c_uint64(), c_uint64(), c_uint64()
    k32.GetSystemTimes(byref(idle), byref(kernel), byref(user))  # kernel includes idle
    mem = ctypes.create_string_buffer(64)  # MEMORYSTATUSEX
    struct.pack_into("<I", mem, 0, 64)
    k32.GlobalMemoryStatusEx(mem)
    total, avail = struct.unpack_from("<QQ", mem, 8)

    procs, kids = processes(), {}
    for pid, (parent, created, *_) in procs.items():
        # A parent younger than its child is a reused pid, not the parent.
        if parent in procs and parent != pid and procs[parent][1] <= created:
            kids.setdefault(parent, []).append(pid)
    roots = {int(a) for a in sys.argv[1:]}
    trees = {}
    for root in roots & procs.keys():
        todo, seen, ram, times = [root], set(), 0, {}
        while todo:
            pid = todo.pop()
            _, created, ticks, private, name = procs[pid]
            if pid in seen or (pid != root and (pid in roots or name in STOP)):
                continue
            seen.add(pid)
            ram += private
            times[f"{pid}:{created}"] = ticks
            todo += kids.get(pid, [])
        trees[root] = {"ram": ram, "procs": times}
    print(json.dumps({"sys": {"idle": idle.value, "total": kernel.value + user.value},
                      "ram": {"used": total - avail, "total": total}, "trees": trees}))


main()
