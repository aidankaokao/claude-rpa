"""LLM 客戶端：使用 langchain-openai（相容 Ollama / OpenAI / Gemini 等）

連線設定由前端傳入，不使用環境變數。
"""
import json
import re
from typing import Generator

from langchain_openai import ChatOpenAI
from langchain_core.messages import HumanMessage, SystemMessage


def _vision_llm(base_url: str, api_key: str, model: str) -> ChatOpenAI:
    return ChatOpenAI(model=model, temperature=0.1, api_key=api_key, base_url=base_url)


def _text_llm(base_url: str, api_key: str, model: str, streaming: bool = False) -> ChatOpenAI:
    return ChatOpenAI(model=model, temperature=0.3, streaming=streaming,
                      api_key=api_key, base_url=base_url)


def analyze_screenshot(
    image_b64: str,
    base_url: str,
    api_key: str,
    vision_model: str,
) -> dict:
    """分析截圖，回傳 UI 元素清單"""
    prompt = """Analyze this screenshot and identify the visible UI elements.
Return a JSON object with this structure:
{
  "elements": [
    {"type": "button|input|text|image|menu|other", "text": "visible text or label", "description": "brief description"}
  ],
  "page_description": "one sentence describing what this screen shows"
}
Only return the JSON, no other text."""

    message = HumanMessage(content=[
        {"type": "text", "text": prompt},
        {"type": "image_url", "image_url": {"url": f"data:image/jpeg;base64,{image_b64}"}},
    ])
    response = _vision_llm(base_url, api_key, vision_model).invoke([message])
    text = response.content or ""

    match = re.search(r'\{[\s\S]*\}', text)
    if match:
        try:
            return json.loads(match.group())
        except Exception:
            pass
    return {"elements": [], "page_description": text}


WORKFLOW_SYSTEM_PROMPT = """You are an RPA workflow designer. Given a task description, generate a workflow JSON.

Available actions:
- log: {message: "text"} — print a message
- wait: {seconds: 1} — pause execution
- set_variable: {key: value, ...} — set variables
- http_get: {url: "...", output: "varname"} — HTTP GET request
- string_format: {template: "{{var}} text", output: "varname"} — format string with variables
- calculate: {expression: "{{a}} + {{b}}", output: "result"} — math expression

WorkflowDef JSON format:
{
  "id": "wf_generated",
  "name": "workflow name",
  "variables": {},
  "nodes": [
    {"id": "n1", "action": "log", "label": "Step label", "params": {"message": "..."}}
  ],
  "edges": [
    {"from_node": "n1", "to_node": "n2", "condition": null}
  ]
}

Rules:
- Each node needs a unique id (n1, n2, n3...)
- Edges connect nodes in sequence
- condition is null for sequential flow, or "{{var}} > value" for branching
- Return ONLY the JSON, no explanation"""


def generate_workflow_stream(
    task_description: str,
    base_url: str,
    api_key: str,
    text_model: str,
) -> Generator[str, None, None]:
    """把自然語言任務描述轉成 WorkflowDef JSON（串流）"""
    messages = [
        SystemMessage(content=WORKFLOW_SYSTEM_PROMPT),
        HumanMessage(content=f"Task: {task_description}"),
    ]
    for chunk in _text_llm(base_url, api_key, text_model, streaming=True).stream(messages):
        delta = chunk.content or ""
        if delta:
            yield delta
