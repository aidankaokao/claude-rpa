"""Case 10: LLM client — screenshot capture + OpenAI-compatible LLM integration."""

from __future__ import annotations
import base64
import io
import json
from typing import Generator, Any

from actions import AVAILABLE_ACTIONS


def capture_screenshot() -> str:
    """Capture screen and return base64 JPEG string."""
    try:
        import mss
        from PIL import Image
    except ImportError:
        raise RuntimeError("Packages mss/Pillow not installed. Run: pip install mss Pillow")

    with mss.mss() as sct:
        shot = sct.grab(sct.monitors[1])
        img = Image.frombytes("RGB", shot.size, shot.bgra, "raw", "BGRX")
        buf = io.BytesIO()
        img.save(buf, format="JPEG", quality=60)
        return base64.b64encode(buf.getvalue()).decode()


def analyze_screenshot(image_b64: str, base_url: str, api_key: str, vision_model: str) -> dict:
    """Send screenshot to vision model and return structured analysis."""
    try:
        from langchain_openai import ChatOpenAI
        from langchain_core.messages import HumanMessage
    except ImportError:
        raise RuntimeError("Package langchain-openai not installed. Run: pip install langchain-openai")

    llm = ChatOpenAI(
        model=vision_model,
        openai_api_key=api_key,
        openai_api_base=base_url,
        max_tokens=1024,
    )
    message = HumanMessage(content=[
        {
            "type": "text",
            "text": (
                "Analyze this screenshot and identify UI elements. "
                "Return ONLY valid JSON with this exact structure:\n"
                '{"elements": [{"type": "button|input|text|link|image|other", '
                '"text": "visible text or label", "description": "brief description"}], '
                '"page_description": "one sentence describing what this page is"}'
            ),
        },
        {
            "type": "image_url",
            "image_url": {"url": f"data:image/jpeg;base64,{image_b64}"},
        },
    ])
    response = llm.invoke([message])
    content = response.content
    try:
        # Strip markdown code fences if present
        if "```" in content:
            content = content.split("```")[1]
            if content.startswith("json"):
                content = content[4:]
        return json.loads(content.strip())
    except Exception:
        return {"elements": [], "page_description": str(content)}


_WORKFLOW_SYSTEM_PROMPT = """You are an RPA workflow generator. Given a task description, generate a WorkflowDef JSON.

AVAILABLE ACTIONS:
- log: {"message": "text to log"}
- wait: {"seconds": 2}
- http_get: {"url": "https://...", "save_as": "variable_name"}
- keyboard_type: {"text": "text to type", "interval": 0.05}
- mouse_click: {"x": 100, "y": 200, "button": "left"}
- screenshot: {"save_as": "screen_b64"}
- browser_open: {"url": "https://...", "headless": false}
- browser_click: {"selector": "#css-selector"}
- browser_type: {"selector": "#input", "text": "value"}
- browser_get_text: {"selector": "h1", "save_as": "variable_name"}
- browser_close: {}

WORKFLOWDEF SCHEMA:
{
  "name": "Workflow Name",
  "nodes": [
    {"id": "n1", "action": "action_name", "params": {...}, "label": "Optional label"}
  ],
  "edges": [
    {"from": "n1", "to": "n2", "condition": ""}
  ]
}

RULES:
- Return ONLY the JSON, no explanation, no markdown code fences
- Node IDs must be unique strings like "n1", "n2", etc.
- Edges connect nodes in execution order
- Use {{variable_name}} in params to reference saved variables
- For browser workflows: always start with browser_open and end with browser_close
- Keep workflows practical and focused on the described task

EXAMPLE:
{
  "name": "Check Weather",
  "nodes": [
    {"id": "n1", "action": "log", "params": {"message": "Starting weather check"}, "label": "Start"},
    {"id": "n2", "action": "http_get", "params": {"url": "https://wttr.in/?format=3", "save_as": "weather"}, "label": "Fetch Weather"},
    {"id": "n3", "action": "log", "params": {"message": "Weather: {{weather}}"}, "label": "Log Result"}
  ],
  "edges": [
    {"from": "n1", "to": "n2", "condition": ""},
    {"from": "n2", "to": "n3", "condition": ""}
  ]
}
"""


def generate_workflow_stream(
    task_description: str,
    base_url: str,
    api_key: str,
    text_model: str,
) -> Generator[str, None, None]:
    """Stream WorkflowDef JSON tokens as SSE events.

    Yields strings formatted as SSE lines:
      data: {"type": "chunk", "content": "..."}
      data: {"type": "done", "workflow": {...}}
      data: {"type": "error", "message": "..."}
    """
    try:
        from langchain_openai import ChatOpenAI
        from langchain_core.messages import SystemMessage, HumanMessage
    except ImportError:
        yield f'data: {json.dumps({"type": "error", "message": "langchain-openai not installed. Run: pip install langchain-openai"})}\n\n'
        return

    llm = ChatOpenAI(
        model=text_model,
        openai_api_key=api_key,
        openai_api_base=base_url,
        max_tokens=2048,
        streaming=True,
    )

    messages = [
        SystemMessage(content=_WORKFLOW_SYSTEM_PROMPT),
        HumanMessage(content=f"Create a workflow for: {task_description}"),
    ]

    full_text = ""
    try:
        for chunk in llm.stream(messages):
            token = chunk.content
            if token:
                full_text += token
                yield f'data: {json.dumps({"type": "chunk", "content": token})}\n\n'

        # Parse final JSON
        text = full_text.strip()
        if "```" in text:
            text = text.split("```")[1]
            if text.startswith("json"):
                text = text[4:]
        workflow_dict = json.loads(text.strip())
        yield f'data: {json.dumps({"type": "done", "workflow": workflow_dict})}\n\n'
    except json.JSONDecodeError as exc:
        yield f'data: {json.dumps({"type": "error", "message": f"Failed to parse JSON: {exc}. Raw: {full_text[:200]}"})}\n\n'
    except Exception as exc:
        yield f'data: {json.dumps({"type": "error", "message": str(exc)})}\n\n'
