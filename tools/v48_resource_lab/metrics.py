"""Linux cgroup-v2 measurements. Does not substitute RSS for cgroup capacity."""
from pathlib import Path
import time


def key_values(text):
    return {key: int(value) for key, value in (line.split() for line in text.splitlines())}


def own_group():
    for line in Path('/proc/self/cgroup').read_text().splitlines():
        if line.startswith('0::/'):
            return Path('/sys/fs/cgroup') / line[4:]
    raise RuntimeError('CGROUP_V2_REQUIRED')


def read_metrics(group):
    result = {'monotonic': time.monotonic(), 'group': str(group),
              'group_inode': group.stat().st_ino}
    for name in ('memory.current', 'memory.peak', 'memory.swap.current',
                 'memory.max', 'memory.high', 'memory.swap.max', 'cpu.max',
                 'memory.pressure', 'cpu.pressure'):
        try:
            value = (group / name).read_text().strip()
            result[name] = int(value) if value.isdigit() else value
        except FileNotFoundError:
            result[name] = None
    for name in ('memory.events', 'cpu.stat'):
        try:
            result[name] = key_values((group / name).read_text())
        except FileNotFoundError:
            result[name] = {}
    pids = set()
    for path in group.rglob('cgroup.procs'):
        try:
            pids.update(int(x) for x in path.read_text().split())
        except FileNotFoundError:
            pass
    rss, pss, observed = 0, 0, 0
    for pid in pids:
        try:
            fields = {}
            for line in Path(f'/proc/{pid}/smaps_rollup').read_text().splitlines():
                if ':' in line:
                    key, value = line.split(':', 1)
                    fields[key] = value.split()[0]
            rss += int(fields.get('Rss', 0)) * 1024
            pss += int(fields.get('Pss', 0)) * 1024
            observed += 1
        except (FileNotFoundError, ProcessLookupError, PermissionError):
            pass
    result.update(pids=sorted(pids), rss_sum_bytes=rss, pss_sum_bytes=pss,
                  process_measurements_complete=(observed == len(pids)))
    return result


def verify_limits(snapshot, limits):
    for key in ('memory_max_bytes', 'memory_high_bytes'):
        field = 'memory.max' if key == 'memory_max_bytes' else 'memory.high'
        if snapshot.get(field) != limits[key]:
            raise RuntimeError('LIMIT_NOT_EFFECTIVE:' + field)
    if snapshot.get('memory.swap.max') != 0:
        raise RuntimeError('LIMIT_NOT_EFFECTIVE:swap')
    parts = str(snapshot.get('cpu.max')).split()
    if len(parts) != 2 or parts[0] == 'max':
        raise RuntimeError('LIMIT_NOT_EFFECTIVE:cpu')
    if int(parts[0]) != limits['cpu_cores'] * int(parts[1]):
        raise RuntimeError('LIMIT_NOT_EFFECTIVE:cpu')


def available_memory():
    fields = dict(line.split(':', 1) for line in Path('/proc/meminfo').read_text().splitlines())
    return int(fields['MemAvailable'].split()[0]) * 1024
