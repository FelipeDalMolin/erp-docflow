"""Contract tests; host-level proofs are run explicitly in the isolated lab."""
from pathlib import Path
import tempfile
import unittest

from metrics import verify_limits
from run import classify, exclusive_slot, property_argument


class ResourceContractTests(unittest.TestCase):
    def test_unenforced_limit_rejects_before_workload(self):
        limits = {'memory_max_bytes': 64, 'memory_high_bytes': 48, 'cpu_cores': 2}
        good = {'memory.max': 64, 'memory.high': 48, 'memory.swap.max': 0, 'cpu.max': '200000 100000'}
        verify_limits(good, limits)
        for field, bad in [('memory.max', 'max'), ('memory.high', 64),
                           ('memory.swap.max', 'max'), ('cpu.max', 'max 100000')]:
            with self.subTest(field=field), self.assertRaises(RuntimeError):
                verify_limits({**good, field: bad}, limits)

    def test_kernel_oom_beats_missing_child_result(self):
        sample = {'memory.events': {'oom_kill': 1}}
        self.assertEqual(classify({}, {}, [sample]), 'OOM')
        self.assertEqual(classify({}, {}, []), 'INCONCLUSIVE')

    def test_timeout_not_success(self):
        self.assertEqual(classify({'returncode': 0, 'timed_out': True}, {'service_result': 'success'}, []), 'TIMEOUT')

    def test_missing_final_measurement_not_success(self):
        self.assertEqual(classify({'returncode': 0}, {}, []), 'INCONCLUSIVE')

    def test_failed_supervisor_cannot_report_successful_child(self):
        self.assertEqual(classify({'returncode': 0}, {'service_result': 'exit-code'}, []), 'FAILED')

    def test_single_slot_blocks_concurrent_owner(self):
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            with exclusive_slot(root):
                with self.assertRaisesRegex(RuntimeError, 'GLOBAL_SLOT_BUSY'):
                    with exclusive_slot(root):
                        self.fail('second slot acquired')
            with exclusive_slot(root):
                pass

    def test_systemd_specifier_and_spaces_are_literal(self):
        self.assertEqual(property_argument('/tmp/100% lab'), '"/tmp/100%% lab"')


if __name__ == '__main__':
    unittest.main()
