import threading
import time

import numpy as np
import sounddevice as sd


class AudioMonitor:
    """Minimal microphone monitor for the Phase 1 smoke test."""

    def __init__(self, device=None, sample_rate=16000, block_size=2048):
        self.device = device
        self.sample_rate = sample_rate
        self.block_size = block_size
        self.level = 0.0
        self.running = False
        self.stream = None
        self.last_error = None
        self._lock = threading.Lock()
        self._last_print = 0.0

    def start(self):
        if self.running:
            return True

        try:
            self.stream = sd.InputStream(
                device=self.device,
                channels=1,
                samplerate=self.sample_rate,
                blocksize=self.block_size,
                callback=self._callback,
            )
            self.stream.start()
            self.running = True
            self.last_error = None
            return True
        except Exception as exc:  # pragma: no cover - environment dependent
            self.last_error = f"Audio stream unavailable: {exc}"
            self.running = False
            return False

    def stop(self):
        if self.stream is not None:
            try:
                self.stream.stop()
            except Exception:  # pragma: no cover - environment dependent
                pass
            try:
                self.stream.close()
            except Exception:  # pragma: no cover - environment dependent
                pass
            self.stream = None
        self.running = False

    def _callback(self, indata, frames, time_info, status):
        if status:
            self.last_error = str(status)
        data = np.frombuffer(indata, dtype=np.float32)
        if data.size == 0:
            return
        rms = float(np.sqrt(np.mean(np.square(data))))
        with self._lock:
            self.level = rms

    def snapshot(self):
        with self._lock:
            return self.level

    def maybe_log(self, now):
        if now - self._last_print >= 0.5:
            self._last_print = now
            if self.last_error:
                print(f"[audio] {self.last_error}")
            else:
                print(f"[audio] level={self.snapshot():.4f}")


__all__ = ["AudioMonitor"]
