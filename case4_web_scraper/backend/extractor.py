"""資料提取器：在一個頁面上依規則批量提取結構化資料

提取邏輯：
  每個 ExtractRule 對應一個欄位，用 selector 找到所有匹配元素後取值。
  把所有欄位的值按索引 zip，形成資料列（row）。
  若各欄位匹配數量不一致，以最小值為準。
"""

from playwright.async_api import Page
from models import ExtractRule


class DataExtractor:
    @staticmethod
    async def extract_rows(page: Page, rules: list[ExtractRule]) -> list[dict]:
        if not rules:
            return []

        columns: dict[str, list[str]] = {}
        for rule in rules:
            elements = await page.query_selector_all(rule.selector)
            values: list[str] = []
            for el in elements:
                if rule.attribute:
                    val = await el.get_attribute(rule.attribute) or ""
                else:
                    val = await el.text_content() or ""
                values.append(val.strip())
            columns[rule.field] = values

        counts = [len(v) for v in columns.values()]
        if not counts:
            return []

        min_count = min(counts)
        return [
            {field: values[i] for field, values in columns.items()}
            for i in range(min_count)
        ]
