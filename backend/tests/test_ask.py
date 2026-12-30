from app.ask import answer_question
from app.schemas import AskRequest


def test_ask_fallback_matches_official_pdf_route():
    res = answer_question(
        AskRequest(question="Which bus goes to Waluj?"),
        gemini_fn=lambda **_: None,
    )
    assert res.source == "fallback"
    assert "8" in res.matchedRoutes
    assert "Route 8" in res.answer


def test_ask_uses_gemini_and_filters_unknown_route_numbers():
    res = answer_question(
        AskRequest(question="मला विमानतळाला जाण्यासाठी कोणती बस आहे?"),
        gemini_fn=lambda **_: {
            "answer": "विमानतळासाठी Route 43 उपलब्ध आहे.",
            "matchedRoutes": ["43", "999"],
        },
    )
    assert res.source == "gemini"
    assert res.matchedRoutes == ["43"]
    assert "Route 43" in res.answer
