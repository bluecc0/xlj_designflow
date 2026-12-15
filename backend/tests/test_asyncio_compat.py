import asyncio.selector_events as selector_events
import collections
import socket
import unittest

from backend import asyncio_compat


class _FakeLoop:
    def __init__(self):
        self.removed_writers = []

    def _remove_writer(self, fd):
        self.removed_writers.append(fd)


class _FakeWaiter:
    def __init__(self):
        self.result = None
        self.result_set = False
        self.exc = None

    def set_result(self, val):
        self.result = val
        self.result_set = True

    def set_exception(self, exc):
        self.exc = exc


class _FakeSock:
    def __init__(self, behaviors):
        self._behaviors = collections.deque(behaviors)
        self.sent = []
        self.shutdown_args = []

    def send(self, data):
        action = self._behaviors.popleft()
        if isinstance(action, BaseException):
            raise action
        chunk = bytes(data[:action])
        self.sent.append(chunk)
        return len(chunk)

    def shutdown(self, how):
        self.shutdown_args.append(how)


class _FakeTransport:
    def __init__(self, chunks, sock_behaviors, *, closing=False, eof=False, waiter=None):
        self._buffer = collections.deque(chunks)
        self._conn_lost = 0
        self._sock = _FakeSock(sock_behaviors)
        self._sock_fd = 42
        self._loop = _FakeLoop()
        self._closing = closing
        self._eof = eof
        self._empty_waiter = waiter
        self.resumed = 0
        self.fatal_errors = []
        self.connection_lost_calls = []

    def _maybe_resume_protocol(self):
        self.resumed += 1

    def _fatal_error(self, exc, message):
        self.fatal_errors.append((exc, message))

    def _call_connection_lost(self, exc):
        self.connection_lost_calls.append(exc)


class TestAsyncioCompat(unittest.TestCase):
    def test_safe_write_send_preserves_buffer_on_blocking_io(self):
        waiter = _FakeWaiter()
        tr = _FakeTransport(
            [b"hello world"],
            [BlockingIOError(), 5, 6],
            waiter=waiter,
        )
        # First call hits BlockingIOError: buffer must NOT be popped or lost.
        asyncio_compat._safe_write_send(tr)
        self.assertEqual(list(tr._buffer), [b"hello world"])
        self.assertEqual(tr._loop.removed_writers, [])
        self.assertFalse(waiter.result_set)

        # Second call sends partial 5 bytes.
        asyncio_compat._safe_write_send(tr)
        self.assertEqual(list(tr._buffer), [b" world"])
        self.assertEqual(tr._sock.sent, [b"hello"])
        self.assertEqual(tr._loop.removed_writers, [])

        # Third call drains remaining 6 bytes.
        asyncio_compat._safe_write_send(tr)
        self.assertEqual(list(tr._buffer), [])
        self.assertEqual(tr._sock.sent, [b"hello", b" world"])
        self.assertEqual(tr._loop.removed_writers, [42])
        self.assertTrue(waiter.result_set)

    def test_safe_write_send_handles_eof_and_closing(self):
        tr_eof = _FakeTransport([b"abc"], [3], eof=True)
        asyncio_compat._safe_write_send(tr_eof)
        self.assertEqual(tr_eof._sock.shutdown_args, [socket.SHUT_WR])
        self.assertEqual(tr_eof._loop.removed_writers, [42])

        tr_close = _FakeTransport([b"abc"], [3], closing=True)
        asyncio_compat._safe_write_send(tr_close)
        self.assertEqual(tr_close.connection_lost_calls, [None])
        self.assertEqual(tr_close._loop.removed_writers, [42])

    def test_safe_write_send_handles_fatal_error(self):
        waiter = _FakeWaiter()
        boom = ConnectionResetError("reset")
        tr = _FakeTransport([b"abc"], [boom], waiter=waiter)
        asyncio_compat._safe_write_send(tr)
        self.assertEqual(list(tr._buffer), [])
        self.assertEqual(tr._loop.removed_writers, [42])
        self.assertEqual(len(tr.fatal_errors), 1)
        self.assertIs(waiter.exc, boom)

    def test_patch_selector_write_send_is_idempotent(self):
        orig = selector_events._SelectorSocketTransport._write_send
        try:
            first = asyncio_compat.patch_selector_write_send()
            second = asyncio_compat.patch_selector_write_send()
            self.assertFalse(second)
            if first:
                self.assertIs(
                    selector_events._SelectorSocketTransport._write_send,
                    asyncio_compat._safe_write_send,
                )
        finally:
            selector_events._SelectorSocketTransport._write_send = orig


if __name__ == "__main__":
    unittest.main()
