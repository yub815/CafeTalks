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
        ]
        reply = SimpleNamespace(type="text", text=json.dumps({"items": rows}))
        create.return_value = SimpleNamespace(stop_reason="end_turn", content=[reply])
        products = [{"title": r["heading"], "summary": r["comment"]} for r in rows]
        result = llm.write_comments("신상", "block", products)
        self.assertEqual(create.call_count, 1)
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
