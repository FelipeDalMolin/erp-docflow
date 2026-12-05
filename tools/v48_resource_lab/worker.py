"""Trusted local executable supervisor; all descendants stay in the unit cgroup."""
import json
import os
from pathlib import Path
import signal
import subprocess
import sys
import time

from metrics import own_group, read_metrics


def write_json(path, value):
    temporary = path.with_suffix('.tmp')
    temporary.write_text(json.dumps(value, indent=2) + '\n')
    temporary.chmod(0o600)
    temporary.replace(path)


def finalize(directory):
    result = {'service_result': os.environ.get('SERVICE_RESULT'),
              'exit_code': os.environ.get('EXIT_CODE'),
              'exit_status': os.environ.get('EXIT_STATUS')}
    try:
        result['final_cgroup'] = read_metrics(own_group())
    except (OSError, RuntimeError) as error:
        result['measurement_error'] = type(error).__name__
    write_json(directory / 'final.json', result)


def work(directory):
    job = json.loads((directory / 'job.json').read_text())
    group = own_group()
    if group.name != 'docflow-v48-resource-job.service':
        raise RuntimeError('UNEXPECTED_CGROUP')
    write_json(directory / 'ready.json', {'group': str(group), 'pid': os.getpid()})
    deadline = time.monotonic() + 20
    while not (directory / 'go').exists():
        if time.monotonic() > deadline:
            raise RuntimeError('ADMISSION_NOT_CONFIRMED')
        time.sleep(0.02)
    env = os.environ.copy()
    env.update(OMP_NUM_THREADS=str(job['limits']['cpu_cores']),
               OPENBLAS_NUM_THREADS=str(job['limits']['cpu_cores']),
               TOKENIZERS_PARALLELISM='false')
    started = time.monotonic()
    with (directory / 'stdout.txt').open('wb') as stdout, (directory / 'stderr.txt').open('wb') as stderr:
        process = subprocess.Popen(job['command'], stdout=stdout, stderr=stderr,
                                   env=env, start_new_session=True, cwd=job['cwd'])
        timed_out = False
        try:
            returncode = process.wait(timeout=job['limits']['timeout_seconds'])
        except subprocess.TimeoutExpired:
            timed_out = True
            os.killpg(process.pid, signal.SIGTERM)
            try:
                process.wait(timeout=2)
            except subprocess.TimeoutExpired:
                os.killpg(process.pid, signal.SIGKILL)
                process.wait()
            returncode = process.returncode
        finally:
            # A successful parent may have left descendants; terminate that process group too.
            try:
                os.killpg(process.pid, signal.SIGKILL)
            except ProcessLookupError:
                pass
    write_json(directory / 'workload.json', {
        'returncode': returncode, 'timed_out': timed_out,
        'elapsed_seconds': time.monotonic() - started,
        'cgroup': read_metrics(group),
    })
    # Keep the cgroup alive for the outside sampler to collect its kernel peak.
    deadline = time.monotonic() + 10
    while not (directory / 'ack').exists() and time.monotonic() < deadline:
        time.sleep(0.02)


if __name__ == '__main__':
    os.umask(0o077)
    directory = Path(sys.argv[2]).resolve()
    if sys.argv[1] == 'finalize':
        finalize(directory)
    else:
        work(directory)
