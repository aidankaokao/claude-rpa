"""視窗管理 — macOS 使用 osascript，Windows 使用 pygetwindow"""
import platform
import subprocess


def list_apps() -> list[str]:
    """列出目前正在執行的應用程式名稱（前景可見）"""
    if platform.system() == "Darwin":
        script = (
            'tell application "System Events" to get name of every application process '
            'whose background only is false'
        )
        result = subprocess.run(
            ["osascript", "-e", script],
            capture_output=True, text=True, timeout=5,
        )
        if result.returncode == 0:
            raw = result.stdout.strip()
            return [n.strip() for n in raw.split(",") if n.strip()]
        return []

    elif platform.system() == "Windows":
        try:
            import pygetwindow as gw
            wins = gw.getAllTitles()
            return [w for w in wins if w.strip()]
        except ImportError:
            return []

    else:  # Linux
        result = subprocess.run(
            ["wmctrl", "-l"], capture_output=True, text=True, timeout=5
        )
        if result.returncode == 0:
            names = []
            for line in result.stdout.splitlines():
                parts = line.split(None, 3)
                if len(parts) >= 4:
                    names.append(parts[3])
            return names
        return []


def activate_app(app_name: str) -> bool:
    """將指定應用程式帶到最前景"""
    if platform.system() == "Darwin":
        script = f'tell application "{app_name}" to activate'
        result = subprocess.run(
            ["osascript", "-e", script],
            capture_output=True, text=True, timeout=5,
        )
        return result.returncode == 0

    elif platform.system() == "Windows":
        try:
            import pygetwindow as gw
            wins = gw.getWindowsWithTitle(app_name)
            if wins:
                wins[0].activate()
                return True
        except Exception:
            pass
        return False

    else:
        result = subprocess.run(
            ["wmctrl", "-a", app_name],
            capture_output=True, text=True, timeout=5,
        )
        return result.returncode == 0


def launch_app(app_name: str) -> bool:
    """開啟應用程式"""
    if platform.system() == "Darwin":
        result = subprocess.run(
            ["open", "-a", app_name],
            capture_output=True, text=True, timeout=10,
        )
        return result.returncode == 0

    elif platform.system() == "Windows":
        try:
            subprocess.Popen(["start", app_name], shell=True)
            return True
        except Exception:
            return False

    else:
        try:
            subprocess.Popen([app_name])
            return True
        except Exception:
            return False
