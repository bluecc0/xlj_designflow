"""Compatibility guard for CPython 3.13.1 Windows SelectorEventLoop bug.

In CPython 3.13.1 (gh-128179, fixed in 3.13.2),
``asyncio.selector_events._SelectorSocketTransport._write_send`` pops the next
chunk from ``self._buffer`` before calling ``self._sock.send(buffer)`` and then
ignores ``BlockingIOError``/``InterruptedError`` without restoring the chunk or
removing the writer callback. Once ``self._buffer`` becomes empty, every
subsequent selector wake-up raises ``AssertionError: Data should not be empty``
in a tight loop, which can culminate in ``OSError: [WinError 10038]`` inside
``select.select()`` and crash the entire asyncio event loop.
"""

from __future__ import annotations

import asyncio.selector_events as _selector_events
import inspect
import logging
import socket
import sys

logger = logging.getLogger(__name__)


def _needs_write_send_patch(fn) -> bool:
    if getattr(fn, "_designflow_patched", False):
        return False
    try:
        src = inspect.getsource(fn)
    except (OSError, TypeError):
        return sys.version_info[:3] == (3, 13, 1)
    if "self._buffer.popleft()" not in src:
        return False
    if "except (BlockingIOError, InterruptedError):" not in src:
        return False
    # Check whether the BlockingIOError branch just does `pass` without restoring buffer.
    after_except = src.split("except (BlockingIOError, InterruptedError):", 1)[1]
    next_except = after_except.split("except ", 1)[0]
    return "appendleft" not in next_except and "pass" in next_except


def _safe_write_send(self) -> None:
    assert self._buffer, "Data should not be empty"
    if self._conn_lost:
        return
    buffer = self._buffer[0]
    try:
        n = self._sock.send(buffer)
    except (BlockingIOError, InterruptedError):
        return
    except (SystemExit, KeyboardInterrupt):
        raise
    except BaseException as exc:
        self._loop._remove_writer(self._sock_fd)
        self._buffer.clear()
        self._fatal_error(exc, "Fatal write error on socket transport")
        if self._empty_waiter is not None:
            self._empty_waiter.set_exception(exc)
    else:
        if n == len(buffer):
            self._buffer.popleft()
        elif n > 0:
            self._buffer[0] = buffer[n:]
        self._maybe_resume_protocol()  # May append to buffer.
        if not self._buffer:
            self._loop._remove_writer(self._sock_fd)
            if self._empty_waiter is not None:
                self._empty_waiter.set_result(None)
            if self._closing:
                self._call_connection_lost(None)
            elif self._eof:
                self._sock.shutdown(socket.SHUT_WR)


_safe_write_send._designflow_patched = True  # type: ignore[attr-defined]


def patch_selector_write_send() -> bool:
    """Patch CPython 3.13.1 ``_SelectorSocketTransport._write_send`` if affected.

    Returns True if the patch was applied during this call, False otherwise.
    """
    transport_cls = getattr(_selector_events, "_SelectorSocketTransport", None)
    if transport_cls is None:
        return False
    orig = getattr(transport_cls, "_write_send", None)
    if orig is None or not _needs_write_send_patch(orig):
        return False
    transport_cls._write_send = _safe_write_send
    logger.warning(
        "Applied CPython 3.13.1 _SelectorSocketTransport._write_send BlockingIOError guard."
    )
    return True
