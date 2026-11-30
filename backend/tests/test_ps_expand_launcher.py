import asyncio
from contextlib import contextmanager
from pathlib import Path
import tempfile
import socket
import sys
import unittest
from unittest.mock import MagicMock, patch

from backend.ps_expand_launcher import ExpandServerLauncher, maintain_expand_server


@contextmanager
def available_lock(*args):
    yield True


class ExpandServerLauncherTests(unittest.TestCase):
    def setUp(self):
        self.directory = tempfile.TemporaryDirectory()
        self.addCleanup(self.directory.cleanup)
        self.script = Path(self.directory.name) / "server.py"
        self.script.touch()
        self.launcher = ExpandServerLauncher(str(self.script))
        self.lock = patch("backend.ps_expand_launcher.execution_lock", available_lock)
        self.lock.start()
        self.addCleanup(self.lock.stop)

    @patch("backend.ps_expand_launcher.subprocess.Popen")
    @patch("backend.ps_expand_launcher.socket.create_connection")
    def test_reuses_existing_listener_without_launching(self, connect, popen):
        self.launcher.ensure_running()
        popen.assert_not_called()

    @patch("backend.ps_expand_launcher.subprocess.Popen")
    @patch("backend.ps_expand_launcher.socket.create_connection")
    def test_launches_once_and_preserves_live_child_during_slow_start(self, connect, popen):
        connect.side_effect = [ConnectionRefusedError(), MagicMock()]
        popen.return_value.poll.return_value = None
        self.launcher.ensure_running()
        self.launcher.ensure_running()
        popen.assert_called_once()
        args, kwargs = popen.call_args
        self.assertEqual(args[0][1], str(self.script))
        self.assertEqual(kwargs["cwd"], self.directory.name)
        self.assertIsNotNone(kwargs["stdin"])
        self.assertNotIn("shell", kwargs)

    @patch("backend.ps_expand_launcher.subprocess.Popen")
    @patch("backend.ps_expand_launcher.socket.create_connection")
    def test_restarts_exited_child_if_port_is_closed(self, connect, popen):
        previous = MagicMock()
        previous.poll.return_value = 1
        self.launcher.process = previous
        connect.side_effect = [ConnectionRefusedError(), MagicMock()]
        popen.return_value.poll.return_value = None
        self.launcher.ensure_running()
        popen.assert_called_once()
        previous.terminate.assert_not_called()

    @patch("backend.ps_expand_launcher.subprocess.Popen")
    @patch("backend.ps_expand_launcher.socket.create_connection", side_effect=ConnectionRefusedError())
    def test_missing_script_reports_error_without_launching(self, connect, popen):
        self.script.unlink()
        with self.assertRaises(FileNotFoundError):
            self.launcher.ensure_running()
        popen.assert_not_called()

    @patch("backend.ps_expand_launcher.subprocess.Popen")
    @patch("backend.ps_expand_launcher.socket.create_connection", side_effect=ConnectionRefusedError())
    def test_failed_child_is_reported_and_can_be_retried(self, connect, popen):
        popen.return_value.poll.return_value = 1
        popen.return_value.returncode = 1
        with self.assertRaisesRegex(RuntimeError, "exited with code 1"):
            self.launcher.ensure_running()
        with self.assertRaises(RuntimeError):
            self.launcher.ensure_running()
        self.assertEqual(popen.call_count, 2)

    @patch("backend.ps_expand_launcher.subprocess.Popen")
    def test_busy_startup_lock_does_not_launch(self, popen):
        @contextmanager
        def busy_lock(*args):
            yield False
        with patch("backend.ps_expand_launcher.execution_lock", busy_lock):
            self.launcher.ensure_running()
        popen.assert_not_called()

    def test_real_server_start_reuse_and_recovery(self):
        with socket.socket() as reserved:
            reserved.bind(("127.0.0.1", 0))
            port = reserved.getsockname()[1]
        self.script.write_text(
            "import socket\n"
            "s = socket.socket()\n"
            f"s.bind(('127.0.0.1', {port}))\n"
            "s.listen()\n"
            "while True:\n"
            "    connection, _ = s.accept()\n"
            "    connection.close()\n",
            encoding="ascii",
        )
        launcher = ExpandServerLauncher(str(self.script), port)
        # Use the base interpreter to avoid Windows venv redirector children in
        # this disposable server fixture. Production uses its own interpreter.
        with patch("backend.ps_expand_launcher.sys.executable", sys._base_executable):
            try:
                launcher.ensure_running()
                first = launcher.process
                self.assertIsNone(first.poll())
                launcher.ensure_running()
                self.assertIs(launcher.process, first)
                first.terminate()
                first.wait(timeout=5)
                launcher.ensure_running()
                self.assertNotEqual(launcher.process.pid, first.pid)
                self.assertIsNone(launcher.process.poll())
            finally:
                if launcher.process is not None and launcher.process.poll() is None:
                    launcher.process.terminate()
                    launcher.process.wait(timeout=5)


class ExpandServerMonitorTests(unittest.IsolatedAsyncioTestCase):
    async def test_shutdown_releases_startup_wait_without_terminating_child(self):
        launcher = MagicMock()
        checked = asyncio.Event()
        loop = asyncio.get_running_loop()
        launcher.ensure_running.side_effect = lambda: loop.call_soon_threadsafe(checked.set)
        with patch("backend.ps_expand_launcher.ExpandServerLauncher", return_value=launcher):
            task = asyncio.create_task(maintain_expand_server("server.py"))
            await asyncio.wait_for(checked.wait(), 5)
            task.cancel()
            with self.assertRaises(asyncio.CancelledError):
                await task
        launcher.stopping.set.assert_called_once()
        launcher.process.terminate.assert_not_called()
        launcher.process.kill.assert_not_called()


if __name__ == "__main__":
    unittest.main()
