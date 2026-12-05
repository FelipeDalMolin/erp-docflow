"""One offline heavy job at a time, enforced and measured by a user systemd unit."""
import argparse
from contextlib import contextmanager
from datetime import datetime, timezone
import fcntl
import hashlib
import json
import os
from pathlib import Path
import platform
import subprocess
import sys
import time
import uuid

from metrics import available_memory, read_metrics, verify_limits
from worker import write_json

UNIT = 'docflow-v48-resource-job.service'
HERE = Path(__file__).resolve().parent


@contextmanager
def exclusive_slot(runtime):
    lock = runtime / 'docflow-v48-resource.lock'
    fd = os.open(lock, os.O_RDWR | os.O_CREAT | os.O_NOFOLLOW, 0o600)
    try:
        try:
            fcntl.flock(fd, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except BlockingIOError:
            raise RuntimeError('GLOBAL_SLOT_BUSY') from None
        yield
    finally:
        os.close(fd)


def systemctl(*args, check=False):
    return subprocess.run(['systemctl', '--user', *args], capture_output=True,
                          text=True, check=check, timeout=15)


def property_argument(value):
    # systemd property command line quoting, not shell quoting.
    return '"' + str(value).replace('\\', '\\\\').replace('"', '\\"').replace('%', '%%') + '"'


def classify(workload, final, samples):
    snapshots = samples + [workload.get('cgroup', {}), final.get('final_cgroup', {})]
    oom = max((s.get('memory.events', {}).get('oom_kill', 0) for s in snapshots), default=0)
    if oom or final.get('service_result') == 'oom-kill':
        return 'OOM'
    if workload.get('timed_out') or final.get('service_result') == 'timeout':
        return 'TIMEOUT'
    if not workload or not final or final.get('measurement_error'):
        return 'INCONCLUSIVE'
    if final.get('service_result') != 'success':
        return 'FAILED'
    return 'SUCCESS' if workload['returncode'] == 0 else 'FAILED'


def execute(args):
    if sys.platform != 'linux':
        raise RuntimeError('LINUX_REQUIRED')
    runtime = Path(f'/run/user/{os.getuid()}')
    if not (runtime / 'bus').exists():
        raise RuntimeError('USER_SYSTEMD_REQUIRED')
    os.environ['XDG_RUNTIME_DIR'] = str(runtime)
    policy_bytes = (HERE / 'policy.json').read_bytes()
    policy = json.loads(policy_bytes)
    limits = policy['classes'][args.resource_class]
    if not args.command or not Path(args.command[0]).is_absolute():
        raise RuntimeError('ABSOLUTE_LOCAL_EXECUTABLE_REQUIRED')
    executable = Path(args.command[0]).resolve(strict=True)
    if not executable.is_file() or not os.access(executable, os.X_OK):
        raise RuntimeError('EXECUTABLE_REQUIRED')
    root = Path(args.output_root).resolve()
    # All logs and workload output can contain private data. Never put them in a Git worktree.
    for parent in (root, *root.parents):
        if (parent / '.git').exists():
            raise RuntimeError('PRIVATE_OUTPUT_OUTSIDE_GIT_REQUIRED')
    root.mkdir(parents=True, mode=0o700, exist_ok=True)
    if root.stat().st_uid != os.getuid() or root.stat().st_mode & 0o077:
        raise RuntimeError('PRIVATE_OUTPUT_PERMISSIONS_REQUIRED')
    with exclusive_slot(runtime):
        active = systemctl('show', UNIT, '-p', 'ActiveState', '--value').stdout.strip()
        if active in ('active', 'activating', 'deactivating', 'reloading'):
            raise RuntimeError('GLOBAL_UNIT_BUSY')
        systemctl('reset-failed', UNIT)
        available = available_memory()
        if available - limits['memory_max_bytes'] < policy['minimum_available_reserve_bytes']:
            raise RuntimeError('INSUFFICIENT_HOST_RESERVE')
        job_id = datetime.now(timezone.utc).strftime('%Y%m%dT%H%M%SZ') + '-' + uuid.uuid4().hex[:8]
        directory = root / job_id
        directory.mkdir(mode=0o700)
        job = {'id': job_id, 'resource_class': args.resource_class, 'limits': limits,
               'command': args.command, 'cwd': str(Path.cwd()),
               'policy_sha256': hashlib.sha256(policy_bytes).hexdigest(),
               'executable_sha256': hashlib.sha256(executable.read_bytes()).hexdigest(),
               'python_version': platform.python_version(), 'kernel': platform.release(),
               'mem_available_before_bytes': available,
               'created_at': datetime.now(timezone.utc).isoformat()}
        write_json(directory / 'job.json', job)
        stop_post = ' '.join(property_argument(x) for x in
                             (sys.executable, HERE / 'worker.py', 'finalize', directory))
        properties = {
            'MemoryAccounting': 'yes', 'CPUAccounting': 'yes',
            'MemoryMax': limits['memory_max_bytes'], 'MemoryHigh': limits['memory_high_bytes'],
            'MemorySwapMax': 0, 'CPUQuota': str(limits['cpu_cores'] * 100) + '%',
            'CPUQuotaPeriodSec': '100ms', 'TasksMax': 64, 'Nice': 10,
            'NoNewPrivileges': 'yes', 'RestrictAddressFamilies': 'AF_UNIX',
            'KillMode': 'control-group', 'OOMPolicy': 'kill', 'UMask': '0077',
            'TimeoutStopSec': '5s', 'RuntimeMaxSec': str(limits['timeout_seconds'] + 40),
            'StandardOutput': 'null', 'StandardError': 'null', 'ExecStopPost': stop_post,
        }
        command = ['systemd-run', '--user', '--quiet', '--unit=' + UNIT, '--service-type=exec']
        command += ['--property=' + key + '=' + str(value) for key, value in properties.items()]
        command += [sys.executable, str(HERE / 'worker.py'), 'work', str(directory)]
        samples, error, group, admitted = [], None, None, False
        started = time.monotonic()
        try:
            launched = subprocess.run(command, capture_output=True, text=True, timeout=15)
            if launched.returncode:
                (directory / 'launcher-error.txt').write_text(launched.stderr)
                raise RuntimeError('UNIT_START_FAILED')
            deadline = started + limits['timeout_seconds'] + 35
            while time.monotonic() < deadline:
                if group is None and (directory / 'ready.json').exists():
                    ready = json.loads((directory / 'ready.json').read_text())
                    group = Path(ready['group'])
                    expected = Path('/sys/fs/cgroup/user.slice') / f'user-{os.getuid()}.slice'
                    if not group.is_relative_to(expected) or group.name != UNIT:
                        raise RuntimeError('INVALID_MEASUREMENT_SCOPE')
                    initial = read_metrics(group)
                    verify_limits(initial, limits)
                    samples.append(initial)
                    (directory / 'go').touch(mode=0o600)
                    admitted = True
                if group is not None and group.exists():
                    samples.append(read_metrics(group))
                if (directory / 'workload.json').exists():
                    (directory / 'ack').touch(mode=0o600, exist_ok=True)
                if (directory / 'final.json').exists():
                    break
                time.sleep(policy['sample_interval_seconds'])
            else:
                error = 'CONTROLLER_DEADLINE'
        except (RuntimeError, OSError, subprocess.SubprocessError, KeyboardInterrupt) as exception:
            error = str(exception) if isinstance(exception, RuntimeError) else type(exception).__name__
        finally:
            # The slot is held until the whole unit is stopped, including orphan descendants.
            systemctl('stop', UNIT)
            systemctl('reset-failed', UNIT)
        workload = json.loads((directory / 'workload.json').read_text()) if (directory / 'workload.json').exists() else {}
        final = json.loads((directory / 'final.json').read_text()) if (directory / 'final.json').exists() else {}
        status = classify(workload, final, samples)
        final_metrics = final.get('final_cgroup', {})
        measured_completely = bool(
            samples and isinstance(final_metrics.get('memory.peak'), int)
            and final_metrics.get('group_inode') == samples[0].get('group_inode')
            and final_metrics.get('cpu.stat') and final_metrics.get('memory.events'))
        if not measured_completely and status == 'SUCCESS':
            status = 'INCONCLUSIVE'
        if error or not admitted:
            status = 'INCONCLUSIVE'
        all_metrics = samples + [workload.get('cgroup', {}), final.get('final_cgroup', {})]
        def peak(field):
            return max((s.get(field) or 0 for s in all_metrics), default=0)
        observed_pids = sorted({pid for s in samples for pid in s.get('pids', [])})
        result = {'schema_version': 'v48-resource-result/1', 'job_id': job_id,
                  'status': status, 'error': error, 'resource_class': args.resource_class,
                  'limits_verified_before_workload': admitted, 'policy_sha256': job['policy_sha256'],
                  'final_measurement_complete': measured_completely,
                  'elapsed_seconds': time.monotonic() - started,
                  'workload_elapsed_seconds': workload.get('elapsed_seconds'),
                  'memory_peak_bytes': peak('memory.peak'),
                  'sampled_memory_peak_bytes': peak('memory.current'),
                  'rss_sum_peak_bytes': peak('rss_sum_bytes'), 'pss_sum_peak_bytes': peak('pss_sum_bytes'),
                  'swap_peak_bytes': peak('memory.swap.current'),
                  'observed_pid_count': len(observed_pids),
                  'samples': len(samples), 'workload': workload, 'final': final,
                  'measurement_scope': 'unit worker, local executable and descendants; outside controller excluded',
                  'network_policy': 'AF_UNIX only; no external inference service permitted',
                  'slot_scope': 'this executor, this Unix user, this host; fixed unit plus flock',
                  'provider_promoted': False}
        write_json(directory / 'samples.json', samples)
        write_json(directory / 'result.json', result)
        print(json.dumps({key: result[key] for key in ('job_id', 'status', 'error',
                         'limits_verified_before_workload', 'memory_peak_bytes',
                         'workload_elapsed_seconds', 'observed_pid_count')}))
        print(json.dumps({'private_result': str(directory / 'result.json')}))
        return 0 if status == 'SUCCESS' else 2


def main():
    os.umask(0o077)
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--class', dest='resource_class', choices=('probe', 'probe_oom', 'native_ocr', 'local_vlm_small'), required=True)
    parser.add_argument('--output-root', required=True)
    parser.add_argument('command', nargs=argparse.REMAINDER)
    args = parser.parse_args()
    if args.command[:1] == ['--']:
        args.command = args.command[1:]
    try:
        return execute(args)
    except (RuntimeError, OSError) as error:
        print(json.dumps({'status': 'REJECTED', 'reason': str(error)}))
        return 3


if __name__ == '__main__':
    raise SystemExit(main())
