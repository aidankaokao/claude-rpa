"""Case 10: SchedulerManager — asyncio-based workflow scheduler."""

from __future__ import annotations
import asyncio
from datetime import datetime, timedelta
from typing import Callable, Awaitable


def _seconds_until_daily(time_str: str) -> float:
    """Return seconds until next HH:MM execution (today or tomorrow)."""
    try:
        h, m = map(int, time_str.strip().split(':'))
    except Exception:
        return 86400.0
    now = datetime.now()
    target = now.replace(hour=h, minute=m, second=0, microsecond=0)
    if now >= target:
        target += timedelta(days=1)
    return max((target - now).total_seconds(), 1.0)


class SchedulerManager:
    def __init__(self) -> None:
        self._tasks: dict[str, asyncio.Task] = {}

    def start(
        self,
        schedule_id: str,
        schedule_type: str,
        interval_seconds: int,
        scheduled_time: str | None,
        workflow_dict: dict,
        execute_fn: Callable[[dict], Awaitable[None]],
    ) -> None:
        self.stop(schedule_id)
        if schedule_type == 'daily':
            task = asyncio.create_task(
                self._daily_loop(
                    schedule_id,
                    scheduled_time or '08:00',
                    workflow_dict,
                    execute_fn,
                )
            )
        else:
            task = asyncio.create_task(
                self._interval_loop(
                    schedule_id,
                    interval_seconds,
                    workflow_dict,
                    execute_fn,
                )
            )
        self._tasks[schedule_id] = task

    def stop(self, schedule_id: str) -> None:
        task = self._tasks.pop(schedule_id, None)
        if task and not task.done():
            task.cancel()

    def stop_all(self) -> None:
        for sid in list(self._tasks.keys()):
            self.stop(sid)

    def is_running(self, schedule_id: str) -> bool:
        task = self._tasks.get(schedule_id)
        return task is not None and not task.done()

    def running_ids(self) -> list[str]:
        return [sid for sid, t in self._tasks.items() if not t.done()]

    async def _interval_loop(
        self,
        schedule_id: str,
        interval_seconds: int,
        workflow_dict: dict,
        execute_fn: Callable[[dict], Awaitable[None]],
    ) -> None:
        await asyncio.sleep(interval_seconds)
        while True:
            try:
                await execute_fn(workflow_dict)
            except Exception as exc:
                print(f"[Scheduler] interval error {schedule_id}: {exc}")
            await asyncio.sleep(interval_seconds)

    async def _daily_loop(
        self,
        schedule_id: str,
        scheduled_time: str,
        workflow_dict: dict,
        execute_fn: Callable[[dict], Awaitable[None]],
    ) -> None:
        while True:
            wait = _seconds_until_daily(scheduled_time)
            await asyncio.sleep(wait)
            try:
                await execute_fn(workflow_dict)
            except Exception as exc:
                print(f"[Scheduler] daily error {schedule_id}: {exc}")
            # Sleep 70s to avoid double-fire within the same minute
            await asyncio.sleep(70)


# Global singleton
scheduler = SchedulerManager()
