"""Keep the separately deployed Photoshop API available alongside the main API."""
from __future__ import annotations

import asyncio
import logging
import os
from pathlib import Path
import socket
import subprocess
import sys
import threading

from .task_checkpoint import execution_lock

logger = logging.getLogger(__name__)


class ExpandServerLauncher:
    def __init__(self, script: str, port: int = 8035):
        self.script = Path(script).resolve()
        self.port = port
        self.process: subprocess.Popen | None = None
        self.stopping = threading.Event()

    def ensure_running(self) -> None:
        # Hold the OS lock through startup so simultaneous API workers cannot
        # launch two coordinators against the expansion database.
        with execution_lock(f"ps-expand-server:{self.port}") as acquired:
            if not acquired or self.stopping.is_set():
                return
            if self.process is not None and self.process.poll() is None:
                return
            try:
                with socket.create_connection(("127.0.0.1", self.port), timeout=1):
                    return
            except OSError:
                pass
            if not self.script.is_file():
                raise FileNotFoundError(f"Photoshop API launcher missing: {self.script}")
            log_dir = self.script.parent / ".local-ps-expand"
            log_dir.mkdir(parents=True, exist_ok=True)
            options = {}
            if os.name == "nt":
                options["creationflags"] = (
                    subprocess.DETACHED_PROCESS | subprocess.CREATE_NEW_PROCESS_GROUP
                    | subprocess.CREATE_NO_WINDOW
                )
            else:
                options["start_new_session"] = True
            with (log_dir / "managed-server.log").open("ab") as output:
                self.process = subprocess.Popen(
                    [sys.executable, str(self.script)],
                    cwd=str(self.script.parent),
                    stdin=subprocess.DEVNULL,
                    stdout=output,
                    stderr=subprocess.STDOUT,
                    **options,
                )
            logger.info("[ps-expand] started API on port %s, pid=%s", self.port, self.process.pid)
            # Retain the cross-process lock until the port opens or the child
            # exits. A slow start must not invite a second coordinator.
            while not self.stopping.is_set() and self.process.poll() is None:
                try:
                    with socket.create_connection(("127.0.0.1", self.port), timeout=1):
                        return
                except OSError:
                    self.stopping.wait(0.5)
            if self.stopping.is_set():
                return
            raise RuntimeError(f"Photoshop API exited with code {self.process.returncode}")


async def maintain_expand_server(script: str, port: int = 8035) -> None:
    launcher = ExpandServerLauncher(script, port)
    logger.info("[ps-expand] monitoring standalone API on port %s", port)
    try:
        while True:
            try:
                await asyncio.to_thread(launcher.ensure_running)
            except Exception:
                logger.exception("[ps-expand] API unavailable; retrying in 15 seconds")
            await asyncio.sleep(15)
    finally:
        launcher.stopping.set()

