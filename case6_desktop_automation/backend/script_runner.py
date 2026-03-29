"""ScriptRunner：依序執行 AutomationStep 清單，透過 callback 回傳每步結果"""
import asyncio
import time
from collections.abc import Callable, Awaitable

from models import AutomationStep, StepResult, StepStatus, StepType
import automation as auto
import window_manager as wm


StepCallback = Callable[[StepResult], Awaitable[None]]

_running = False


def is_running() -> bool:
    return _running


async def run_steps(
    steps: list[AutomationStep],
    on_result: StepCallback,
    stop_event: asyncio.Event,
) -> None:
    global _running
    _running = True

    loop = asyncio.get_event_loop()

    for step in steps:
        if stop_event.is_set():
            await on_result(StepResult(
                step_id=step.id, status=StepStatus.SKIPPED, message="使用者中止"
            ))
            continue

        # 通知前端此步驟開始執行
        await on_result(StepResult(step_id=step.id, status=StepStatus.RUNNING))

        t0 = time.perf_counter()
        try:
            result = await loop.run_in_executor(None, _execute_step, step)
        except Exception as exc:
            result = StepResult(
                step_id=step.id,
                status=StepStatus.FAILED,
                message=str(exc),
                elapsed_ms=int((time.perf_counter() - t0) * 1000),
            )

        result.elapsed_ms = int((time.perf_counter() - t0) * 1000)
        await on_result(result)

        # 失敗時停止後續步驟
        if result.status == StepStatus.FAILED:
            for remaining in steps[steps.index(step) + 1:]:
                await on_result(StepResult(
                    step_id=remaining.id, status=StepStatus.SKIPPED, message="前置步驟失敗"
                ))
            break

    _running = False


def _execute_step(step: AutomationStep) -> StepResult:
    p = step.params

    # ── 開啟應用程式 ───────────────────────────────────────────────────────
    if step.type == StepType.LAUNCH_APP:
        app = p.get("app_name", "")
        ok = wm.launch_app(app)
        if ok:
            time.sleep(p.get("wait_after", 1.5))
        screen = auto.capture_screen()
        return StepResult(
            step_id=step.id,
            status=StepStatus.SUCCESS if ok else StepStatus.FAILED,
            message=f"開啟 {app}" if ok else f"無法開啟 {app}",
            screenshot=auto.to_jpeg_b64(screen),
        )

    # ── 啟動視窗 ───────────────────────────────────────────────────────────
    elif step.type == StepType.ACTIVATE_WIN:
        app = p.get("app_name", "")
        ok = wm.activate_app(app)
        time.sleep(0.3)
        screen = auto.capture_screen()
        return StepResult(
            step_id=step.id,
            status=StepStatus.SUCCESS if ok else StepStatus.FAILED,
            message=f"切換到 {app}" if ok else f"找不到視窗 {app}",
            screenshot=auto.to_jpeg_b64(screen),
        )

    # ── 等待模板出現 ───────────────────────────────────────────────────────
    elif step.type == StepType.WAIT_TEMPLATE:
        template   = p.get("template_name", "")
        threshold  = float(p.get("threshold", 0.8))
        timeout    = float(p.get("timeout", 10))
        interval   = float(p.get("interval", 0.5))
        deadline   = time.time() + timeout

        while time.time() < deadline:
            screen = auto.capture_screen()
            match  = auto.find_template(screen, template, threshold)
            if match:
                annotated = auto.draw_result(screen, match)
                return StepResult(
                    step_id=step.id, status=StepStatus.SUCCESS,
                    message=f"找到 '{template}'（{match[4]:.2f}）",
                    screenshot=auto.to_jpeg_b64(annotated),
                )
            time.sleep(interval)

        screen = auto.capture_screen()
        return StepResult(
            step_id=step.id, status=StepStatus.FAILED,
            message=f"逾時 {timeout}s 未找到 '{template}'",
            screenshot=auto.to_jpeg_b64(screen),
        )

    # ── 點擊模板 ───────────────────────────────────────────────────────────
    elif step.type == StepType.CLICK_TEMPLATE:
        template  = p.get("template_name", "")
        threshold = float(p.get("threshold", 0.8))
        button    = p.get("button", "left")
        clicks    = int(p.get("clicks", 1))

        screen = auto.capture_screen()
        match  = auto.find_template(screen, template, threshold)
        if not match:
            return StepResult(
                step_id=step.id, status=StepStatus.FAILED,
                message=f"未找到模板 '{template}'",
                screenshot=auto.to_jpeg_b64(screen),
            )
        cx, cy, _, _, conf = match
        auto.click_at(cx, cy, button=button, clicks=clicks)
        time.sleep(0.2)
        screen2 = auto.capture_screen()
        annotated = auto.draw_result(screen2, match)
        return StepResult(
            step_id=step.id, status=StepStatus.SUCCESS,
            message=f"點擊 '{template}' ({cx},{cy})，信心 {conf:.2f}",
            screenshot=auto.to_jpeg_b64(annotated),
        )

    # ── 點擊座標 ───────────────────────────────────────────────────────────
    elif step.type == StepType.CLICK_XY:
        x      = int(p.get("x", 0))
        y      = int(p.get("y", 0))
        button = p.get("button", "left")
        clicks = int(p.get("clicks", 1))
        auto.click_at(x, y, button=button, clicks=clicks)
        time.sleep(0.15)
        screen = auto.capture_screen()
        # 在截圖上標示點擊位置
        import cv2
        annotated = screen.copy()
        cv2.circle(annotated, (x, y), 12, (0, 220, 130), 2)
        cv2.circle(annotated, (x, y), 3,  (0, 220, 130), -1)
        return StepResult(
            step_id=step.id, status=StepStatus.SUCCESS,
            message=f"點擊座標 ({x}, {y})",
            screenshot=auto.to_jpeg_b64(annotated),
        )

    # ── 輸入文字 ───────────────────────────────────────────────────────────
    elif step.type == StepType.TYPE_TEXT:
        text     = p.get("text", "")
        interval = float(p.get("interval", 0.05))
        auto.type_text(text, interval=interval)
        time.sleep(0.1)
        screen = auto.capture_screen()
        return StepResult(
            step_id=step.id, status=StepStatus.SUCCESS,
            message=f"輸入：{text[:30]}{'…' if len(text)>30 else ''}",
            screenshot=auto.to_jpeg_b64(screen),
        )

    # ── 按鍵 ───────────────────────────────────────────────────────────────
    elif step.type == StepType.PRESS_KEY:
        key = p.get("key", "")
        auto.press_key(key)
        time.sleep(0.15)
        screen = auto.capture_screen()
        return StepResult(
            step_id=step.id, status=StepStatus.SUCCESS,
            message=f"按鍵：{key}",
            screenshot=auto.to_jpeg_b64(screen),
        )

    # ── 等待 ───────────────────────────────────────────────────────────────
    elif step.type == StepType.WAIT_SECONDS:
        secs = float(p.get("seconds", 1))
        time.sleep(secs)
        screen = auto.capture_screen()
        return StepResult(
            step_id=step.id, status=StepStatus.SUCCESS,
            message=f"等待 {secs}s",
            screenshot=auto.to_jpeg_b64(screen),
        )

    # ── 截圖存證 ───────────────────────────────────────────────────────────
    elif step.type == StepType.SCREENSHOT:
        screen = auto.capture_screen()
        return StepResult(
            step_id=step.id, status=StepStatus.SUCCESS,
            message="截圖完成",
            screenshot=auto.to_jpeg_b64(screen),
        )

    else:
        return StepResult(
            step_id=step.id, status=StepStatus.FAILED,
            message=f"未知步驟類型：{step.type}",
        )
