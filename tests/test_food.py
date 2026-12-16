import json
import os
import sys
import unittest
from types import SimpleNamespace
from unittest.mock import patch

import llm_dedupe as llm


class WeeklyFoodTest(unittest.TestCase):
    @patch.dict(os.environ, {"ANTHROPIC_API_KEY": "local-test"})
    @patch.dict(sys.modules, {"anthropic": SimpleNamespace(Anthropic=object)})
    @patch.object(llm, "SKIP", set())
    @patch.object(llm, "create")
    def test_generation(self, create):
        rows = [
            dict(i=0, heading="공차 브리또", comment="세 가지래요", priority=3, aside="펄 추가는?"),
            dict(i=1, heading="공장", comment="확인 필요", priority=5, aside="두\n줄"),
            dict(i=2, heading="행사", comment="", priority=0, aside=""),
        ]
        reply = SimpleNamespace(type="text", text=json.dumps({"items": rows}))
        create.return_value = SimpleNamespace(stop_reason="end_turn", content=[reply])
        products = [{"title": r["heading"], "summary": r["comment"]} for r in rows]
        result = llm.write_comments("신상", "block", products)
        self.assertEqual(create.call_count, 1)
        self.assertEqual(result[2]["food"]["priority"], 0)
        self.assertEqual(result[0]["food"], {"priority": 3, "aside": "펄 추가는?"})
        self.assertEqual(result[1]["food"], {"priority": 0, "aside": ""})
        args = create.call_args.kwargs
        self.assertIn("priority", args["messages"][0]["content"])
        self.assertEqual(args["output_config"]["format"]["schema"], llm.food_schema())
        other = llm.write_comments("신작 애니", "block", products)
        self.assertNotIn("food", other[0])
        self.assertNotIn("aside", llm.WRITE_SCHEMA["properties"]["items"]["items"]["required"])

    @patch.dict(os.environ, {"ANTHROPIC_API_KEY": ""})
    def test_no_key(self):
        self.assertEqual(llm.write_comments("신상", "block", [{"title": "공차"}]), {})

    def test_goods_location_is_not_menu_exclusivity(self):
        source = {"title": "징거", "summary": "신메뉴 출시!\n콜라보 굿즈는 건대입구역점에서 구매 가능합니다."}
        row = dict(heading="징거", comment="새로운 버거가 나왔다요\n건대입구역점 한정이래요", priority=3, aside="")
        result = llm.food_result(row, source)
        self.assertEqual(result["comment"], "새로운 버거가 나왔다요")
        self.assertEqual(result["food"]["priority"], 3)
        row["heading"] = "건대입구역점 한정 버거"
        self.assertEqual(llm.food_result(row, source)["food"]["priority"], 0)

    def test_source_checks(self):
        item = {"title": "편의점 간식 3종", "summary": "딸기맛 4,000원. 겨울 한정."}
        self.assertTrue(llm.supported_food_line("겨울 한정에 4000원이래요", item))
        self.assertFalse(llm.supported_food_line("묶음으로 판대요", item))
        self.assertFalse(llm.supported_food_line("400원이래요", item))
        self.assertFalse(llm.supported_food_line("강남점에서만 판대요", item))

    def test_mismatched_article(self):
        it = {"source": "뉴스 · 매체", "title": "블루샥, 설향 딸기 4종 출시", "summary": "[뉴스] 이마트24가 딸기 간식 5종을 낸다"}
        row = dict(heading="이마트24 딸기 간식", comment="딸기 간식이 나왔다요", priority=3, aside="")
        self.assertEqual(llm.food_result(row, it)["food"]["priority"], 0)
        it["title"] = "이마트24, 겨울 간식 출시"
        self.assertEqual(llm.food_result(row, it)["food"]["priority"], 3)
        it["summary"] = "이번 신제품은 딸기로 만들었다"
        self.assertFalse(llm.food_article_conflict(it))

    def test_product_text_keeps_a_standalone_event(self):
        item = dict(source="인스타", summary="제품 소개 " * 15 + "\n#EVENT 경품 증정")
        self.assertNotIn("경품", llm.food_source_text(item))
        item["summary"] = "#EVENT 경품 증정"
        self.assertIn("경품", llm.food_source_text(item))
