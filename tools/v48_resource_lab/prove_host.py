"""Explicit small synthetic proofs. Outputs contain no business data."""
import argparse
import json
from pathlib import Path
import subprocess
import sys
import time

HERE = Path(__file__).resolve().parent


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output-root', required=True)
    args = parser.parse_args()
    base = [sys.executable, str(HERE / 'run.py'), '--class', 'probe',
            '--output-root', args.output_root, '--', sys.executable, '-c']
    proofs = []

    def run(name, program, expected, resource_class='probe'):
        command = base.copy()
        command[command.index('--class') + 1] = resource_class
        p = subprocess.run(command + [program], capture_output=True, text=True, timeout=55)
        messages = [json.loads(line) for line in p.stdout.splitlines() if line.startswith('{')]
        if not messages:
            raise AssertionError(name + ': no structured result')
        first = messages[0]
        assert first.get('status') == expected, (name, first, p.stderr)
        if expected not in ('REJECTED',):
            private = Path(messages[-1]['private_result'])
            result = json.loads(private.read_text())
            assert result['limits_verified_before_workload'], name
            assert result['final_measurement_complete'], name
            first.update(final_measurement_complete=True, private_result=str(private))
        proofs.append({'name': name, **first})
        return messages

    run('subprocess-memory', "import subprocess,sys; subprocess.run([sys.executable,'-c','import time; b=bytearray(20*1024*1024); time.sleep(0.3)'],check=True)", 'SUCCESS')
    first_result = json.loads(Path(proofs[-1]['private_result']).read_text())
    assert first_result['observed_pid_count'] >= 3
    assert first_result['memory_peak_bytes'] > 20 * 1024 * 1024
    run('cpu-throttling', "import subprocess,sys; code='import time; end=time.monotonic()+1.5\\nwhile time.monotonic()<end: pass'; ps=[subprocess.Popen([sys.executable,'-c',code]) for _ in range(3)]; [p.wait() for p in ps]", 'SUCCESS')
    cpu_result = json.loads(Path(proofs[-1]['private_result']).read_text())
    assert cpu_result['final']['final_cgroup']['cpu.stat'].get('nr_throttled', 0) > 0
    run('ip-network-denied', "import socket\ntry:\n socket.socket(socket.AF_INET,socket.SOCK_STREAM)\nexcept OSError:\n print('blocked')\nelse:\n raise RuntimeError('IP_NETWORK_WAS_AVAILABLE')", 'SUCCESS')
    run('nonzero-exit', 'raise SystemExit(7)', 'FAILED')
    run('timeout', 'import time; time.sleep(30)', 'TIMEOUT')
    run('bounded-oom', 'b=bytearray(256*1024*1024)', 'OOM', 'probe_oom')
    existing = {p.name for p in Path(args.output_root).iterdir()}
    owner = subprocess.Popen(base + ['import time; time.sleep(3)'], stdout=subprocess.PIPE,
                             stderr=subprocess.PIPE, text=True)
    deadline = time.monotonic() + 5
    while time.monotonic() < deadline:
        started = [p for p in Path(args.output_root).iterdir()
                   if p.name not in existing and (p / 'go').exists()]
        if started:
            break
        time.sleep(0.03)
    else:
        owner.terminate()
        owner.wait()
        raise AssertionError('concurrency owner did not start')
    rejected = run('concurrent-slot', 'print(1)', 'REJECTED')
    assert rejected[0]['reason'] == 'GLOBAL_SLOT_BUSY'
    stdout, stderr = owner.communicate(timeout=20)
    assert owner.returncode == 0, (stdout, stderr)
    state = subprocess.run(['systemctl', '--user', 'show', 'docflow-v48-resource-job.service',
                            '-p', 'ActiveState', '--value'], capture_output=True, text=True)
    assert state.stdout.strip() not in ('active', 'activating', 'deactivating')
    output = Path(args.output_root) / 'host-proof.json'
    output.write_text(json.dumps({'status': 'PASS', 'proofs': proofs}, indent=2) + '\n')
    output.chmod(0o600)
    print(json.dumps({'status': 'PASS', 'proof_count': len(proofs), 'private_report': str(output)}))


if __name__ == '__main__':
    main()
